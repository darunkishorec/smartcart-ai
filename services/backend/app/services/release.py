import re
import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.models.release import AdminAuditLog, DeviceUpdateDeployment, SoftwareRelease
from app.models.store import Store, Trolley
from app.models.user import User
from app.schemas.common import Page
from app.schemas.release import (
    DeploymentCreateRequest,
    DeploymentResponse,
    DeviceHeartbeatRequest,
    DeviceHeartbeatResponse,
    DeviceUpdateInfo,
    RollbackRequest,
    SoftwareReleaseRequest,
    SoftwareReleaseResponse,
    SoftwareReleaseUpdateRequest,
)
from app.websocket.manager import ws_manager

SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$")
SHA256_RE = re.compile(r"^[0-9a-fA-F]{64}$")
ALLOWED_ARTIFACT_PREFIXES = ("https://", "/")
BLOCKED_ARTIFACT_PREFIXES = ("javascript:", "data:", "file:", "vbscript:")

DEPLOY_ACTIVE = {"PENDING", "NOTIFIED", "DOWNLOADING"}
DEPLOY_TERMINAL = {"INSTALLED", "FAILED", "ROLLED_BACK"}


def _iso(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _validate_version(version: str) -> None:
    if not SEMVER_RE.match(version.strip()):
        raise APIException(
            status_code=422,
            code="INVALID_VERSION",
            message="Version must be semantic versioning (e.g. 1.4.2 or 1.4.2-beta.1)",
        )


def _validate_sha256(sha: str) -> None:
    if not SHA256_RE.match(sha.strip()):
        raise APIException(
            status_code=422,
            code="INVALID_SHA256",
            message="artifactSha256 must be a 64-character hex digest",
        )


def _validate_artifact_url(url: str) -> None:
    lowered = url.strip().lower()
    if lowered.startswith(BLOCKED_ARTIFACT_PREFIXES) or not lowered.startswith(ALLOWED_ARTIFACT_PREFIXES):
        raise APIException(
            status_code=422,
            code="INVALID_ARTIFACT_URL",
            message="artifactUrl must be an https:// URL or a server-relative path",
        )


def _release_response(release: SoftwareRelease, counts: tuple[int, int, int] | None = None) -> SoftwareReleaseResponse:
    total, installed, failed = counts or (0, 0, 0)
    return SoftwareReleaseResponse(
        id=str(release.id),
        version=release.version,
        channel=release.channel,
        release_notes=release.release_notes,
        artifact_url=release.artifact_url,
        artifact_sha256=release.artifact_sha256,
        artifact_signature=release.artifact_signature,
        min_app_version=release.min_app_version,
        status=release.status,
        created_by=str(release.created_by) if release.created_by else None,
        published_at=_iso(release.published_at),
        created_at=_iso(release.created_at),
        updated_at=_iso(release.updated_at),
        deployment_count=total,
        installed_count=installed,
        failed_count=failed,
    )


def _deployment_response(d: DeviceUpdateDeployment) -> DeploymentResponse:
    return DeploymentResponse(
        id=str(d.id),
        release_id=str(d.release_id),
        release_version=d.release.version if d.release else "",
        trolley_id=str(d.trolley_id),
        trolley_code=d.trolley.trolley_code if d.trolley else "",
        status=d.status,
        last_error=d.last_error,
        attempts=d.attempts,
        notified_at=_iso(d.notified_at),
        acknowledged_at=_iso(d.acknowledged_at),
        installed_at=_iso(d.installed_at),
        created_at=_iso(d.created_at),
    )


class ReleaseService:
    def __init__(self, db: Session) -> None:
        self.db = db

    # -- audit ---------------------------------------------------------------

    def _audit(self, actor: User | None, action: str, entity_type: str, entity_id: str | None, detail: dict | None = None) -> None:
        self.db.add(
            AdminAuditLog(
                actor_id=actor.id if actor else None,
                action=action,
                entity_type=entity_type,
                entity_id=entity_id,
                detail=detail,
            )
        )

    # -- releases ------------------------------------------------------------

    def _get_release(self, release_id: uuid.UUID) -> SoftwareRelease:
        release = self.db.scalar(
            select(SoftwareRelease)
            .options(selectinload(SoftwareRelease.deployments))
            .where(SoftwareRelease.id == release_id)
        )
        if release is None:
            raise APIException(status_code=404, code="RELEASE_NOT_FOUND", message="Release not found")
        return release

    def list_releases(self, *, page: int = 1, size: int = 50) -> Page[SoftwareReleaseResponse]:
        total = self.db.scalar(select(func.count()).select_from(SoftwareRelease)) or 0
        releases = list(
            self.db.scalars(
                select(SoftwareRelease).order_by(SoftwareRelease.created_at.desc()).offset((page - 1) * size).limit(size)
            ).all()
        )
        # Per-release deployment status counts.
        rows = self.db.execute(
            select(DeviceUpdateDeployment.release_id, DeviceUpdateDeployment.status, func.count())
            .group_by(DeviceUpdateDeployment.release_id, DeviceUpdateDeployment.status)
        ).all()
        counts: dict[uuid.UUID, dict[str, int]] = {}
        for rid, status, count in rows:
            counts.setdefault(rid, {})[status] = int(count)

        content = []
        for r in releases:
            c = counts.get(r.id, {})
            total_d = sum(c.values())
            content.append(_release_response(r, (total_d, c.get("INSTALLED", 0), c.get("FAILED", 0))))
        return Page(
            content=content,
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def create_release(self, req: SoftwareReleaseRequest, actor: User) -> SoftwareReleaseResponse:
        _validate_version(req.version)
        _validate_sha256(req.artifact_sha256)
        _validate_artifact_url(req.artifact_url)
        if req.min_app_version:
            _validate_version(req.min_app_version)
        if self.db.scalar(select(SoftwareRelease).where(SoftwareRelease.version == req.version.strip())):
            raise APIException(status_code=409, code="RELEASE_EXISTS", message="A release with this version already exists")
        release = SoftwareRelease(
            version=req.version.strip(),
            channel=req.channel or "stable",
            release_notes=req.release_notes,
            artifact_url=req.artifact_url.strip(),
            artifact_sha256=req.artifact_sha256.strip().lower(),
            artifact_signature=req.artifact_signature,
            min_app_version=req.min_app_version,
            status="DRAFT",
            created_by=actor.id,
        )
        self.db.add(release)
        self.db.flush()
        self._audit(actor, "release.create", "software_release", str(release.id), {"version": release.version})
        self.db.commit()
        return _release_response(release)

    def update_release(self, release_id: uuid.UUID, req: SoftwareReleaseUpdateRequest, actor: User) -> SoftwareReleaseResponse:
        release = self._get_release(release_id)
        if release.status != "DRAFT":
            raise APIException(status_code=409, code="RELEASE_LOCKED", message="Only draft releases can be edited")
        if req.artifact_url is not None:
            _validate_artifact_url(req.artifact_url)
            release.artifact_url = req.artifact_url.strip()
        if req.artifact_sha256 is not None:
            _validate_sha256(req.artifact_sha256)
            release.artifact_sha256 = req.artifact_sha256.strip().lower()
        if req.artifact_signature is not None:
            release.artifact_signature = req.artifact_signature
        if req.release_notes is not None:
            release.release_notes = req.release_notes
        if req.channel is not None:
            release.channel = req.channel
        self._audit(actor, "release.update", "software_release", str(release.id))
        self.db.commit()
        self.db.refresh(release)
        return _release_response(release)

    def publish_release(self, release_id: uuid.UUID, actor: User) -> SoftwareReleaseResponse:
        release = self._get_release(release_id)
        if release.status != "DRAFT":
            raise APIException(status_code=409, code="INVALID_STATE", message=f"Release is {release.status}, not DRAFT")
        # Signed-package enforcement: publish requires hash + signature.
        if not release.artifact_signature:
            raise APIException(
                status_code=422,
                code="UNSIGNED_ARTIFACT",
                message="Release cannot be published without an artifact signature",
            )
        release.status = "PUBLISHED"
        release.published_at = _now()
        self._audit(actor, "release.publish", "software_release", str(release.id), {"version": release.version})
        self.db.commit()
        self.db.refresh(release)
        return _release_response(release)

    def rollback_release(self, req: RollbackRequest, actor: User) -> dict:
        release = self._get_release(req.release_id)
        if release.status != "PUBLISHED":
            raise APIException(status_code=409, code="INVALID_STATE", message="Only published releases can be rolled back")

        # Find the newest other PUBLISHED release on the same channel.
        previous = self.db.scalar(
            select(SoftwareRelease)
            .where(
                SoftwareRelease.status == "PUBLISHED",
                SoftwareRelease.channel == release.channel,
                SoftwareRelease.id != release.id,
            )
            .order_by(SoftwareRelease.published_at.desc())
            .limit(1)
        )

        # Devices that received this release and are not yet INSTALLED.
        affected = list(
            self.db.scalars(
                select(DeviceUpdateDeployment).where(
                    DeviceUpdateDeployment.release_id == release.id,
                    DeviceUpdateDeployment.status.in_(DEPLOY_ACTIVE | {"INSTALLED"}),
                )
            ).all()
        )

        release.status = "ROLLED_BACK"
        self._audit(
            actor,
            "release.rollback",
            "software_release",
            str(release.id),
            {"version": release.version, "affectedDevices": len(affected), "rollbackTo": previous.version if previous else None},
        )
        self.db.commit()

        redeployed = 0
        if previous is not None:
            for d in affected:
                # Skip devices already on the rollback target version.
                trolley = self.db.get(Trolley, d.trolley_id)
                if trolley is not None and trolley.app_version == previous.version:
                    continue
                existing = self.db.scalar(
                    select(DeviceUpdateDeployment).where(
                        DeviceUpdateDeployment.release_id == previous.id,
                        DeviceUpdateDeployment.trolley_id == d.trolley_id,
                    )
                )
                if existing is None:
                    self.db.add(
                        DeviceUpdateDeployment(
                            release_id=previous.id,
                            trolley_id=d.trolley_id,
                            status="PENDING",
                            created_by=actor.id,
                        )
                    )
                    redeployed += 1
            self.db.commit()
            for d in affected:
                trolley = self.db.get(Trolley, d.trolley_id)
                if trolley is not None:
                    ws_manager.emit_admin(
                        "device.update_available",
                        {
                            "trolleyId": str(trolley.id),
                            "trolleyCode": trolley.trolley_code,
                            "releaseId": str(previous.id),
                            "version": previous.version,
                            "rollback": True,
                        },
                    )
        return {"rolledBack": release.version, "redeployedTo": previous.version if previous else None, "devices": redeployed}

    # -- deployments ----------------------------------------------------------

    def _resolve_targets(self, req: DeploymentCreateRequest) -> list[Trolley]:
        if req.trolley_ids:
            trolleys = list(self.db.scalars(select(Trolley).where(Trolley.id.in_(req.trolley_ids))).all())
            if len(trolleys) != len(set(req.trolley_ids)):
                raise APIException(status_code=404, code="TROLLEY_NOT_FOUND", message="One or more trolleys not found")
            return trolleys
        query = select(Trolley)
        if req.store_id is not None:
            store = self.db.get(Store, req.store_id)
            if store is None:
                raise APIException(status_code=404, code="STORE_NOT_FOUND", message="Store not found")
            query = query.where(Trolley.store_id == req.store_id)
        elif not req.all_trolleys:
            raise APIException(
                status_code=422,
                code="NO_TARGETS",
                message="Provide trolleyIds, storeId, or allTrolleys",
            )
        return list(self.db.scalars(query).all())

    def create_deployment(self, req: DeploymentCreateRequest, actor: User) -> list[DeploymentResponse]:
        release = self.db.get(SoftwareRelease, req.release_id)
        if release is None:
            raise APIException(status_code=404, code="RELEASE_NOT_FOUND", message="Release not found")
        if release.status != "PUBLISHED":
            raise APIException(status_code=409, code="RELEASE_NOT_PUBLISHED", message="Only published releases can be deployed")

        trolleys = self._resolve_targets(req)
        if not trolleys:
            raise APIException(status_code=422, code="NO_TARGETS", message="No trolleys matched the targeting criteria")

        created: list[DeviceUpdateDeployment] = []
        skipped = 0
        for trolley in trolleys:
            # Skip devices already running this exact version.
            if trolley.app_version == release.version:
                skipped += 1
                continue
            existing = self.db.scalar(
                select(DeviceUpdateDeployment).where(
                    DeviceUpdateDeployment.release_id == release.id,
                    DeviceUpdateDeployment.trolley_id == trolley.id,
                    DeviceUpdateDeployment.status.in_(DEPLOY_ACTIVE),
                )
            )
            if existing is not None:
                skipped += 1
                continue
            dep = DeviceUpdateDeployment(
                release_id=release.id,
                trolley_id=trolley.id,
                status="PENDING",
                created_by=actor.id,
            )
            self.db.add(dep)
            created.append(dep)

        self._audit(
            actor,
            "deployment.create",
            "software_release",
            str(release.id),
            {"version": release.version, "targets": len(created), "skipped": skipped},
        )
        self.db.commit()
        for dep in created:
            self.db.refresh(dep)
            trolley = self.db.get(Trolley, dep.trolley_id)
            ws_manager.emit_admin(
                "device.update_available",
                {
                    "trolleyId": str(dep.trolley_id),
                    "trolleyCode": trolley.trolley_code if trolley else None,
                    "deploymentId": str(dep.id),
                    "releaseId": str(release.id),
                    "version": release.version,
                },
            )
        return [_deployment_response(d) for d in created]

    def list_deployments(
        self, *, release_id: uuid.UUID | None = None, trolley_id: uuid.UUID | None = None, status: str | None = None,
        page: int = 1, size: int = 100,
    ) -> Page[DeploymentResponse]:
        query = select(DeviceUpdateDeployment).options(
            selectinload(DeviceUpdateDeployment.release),
            selectinload(DeviceUpdateDeployment.trolley),
        )
        count_q = select(func.count()).select_from(DeviceUpdateDeployment)
        if release_id is not None:
            query = query.where(DeviceUpdateDeployment.release_id == release_id)
            count_q = count_q.where(DeviceUpdateDeployment.release_id == release_id)
        if trolley_id is not None:
            query = query.where(DeviceUpdateDeployment.trolley_id == trolley_id)
            count_q = count_q.where(DeviceUpdateDeployment.trolley_id == trolley_id)
        if status is not None:
            query = query.where(DeviceUpdateDeployment.status == status)
            count_q = count_q.where(DeviceUpdateDeployment.status == status)
        total = self.db.scalar(count_q) or 0
        items = list(
            self.db.scalars(query.order_by(DeviceUpdateDeployment.created_at.desc()).offset((page - 1) * size).limit(size)).all()
        )
        return Page(
            content=[_deployment_response(d) for d in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    # -- device heartbeat -------------------------------------------------------

    def _resolve_trolley(self, req: DeviceHeartbeatRequest) -> Trolley:
        code = req.trolley_code.strip().upper()
        query = (
            select(Trolley)
            .join(Store, Trolley.store_id == Store.id)
            .where(func.upper(Trolley.trolley_code) == code, Store.status == "ACTIVE")
        )
        if req.store_code:
            query = query.where(func.upper(Store.store_code) == req.store_code.strip().upper())
        trolley = self.db.scalar(query.order_by(Trolley.created_at).limit(1))
        if trolley is None:
            raise APIException(status_code=404, code="TROLLEY_NOT_FOUND", message="Unknown trolley code")
        return trolley

    def heartbeat(self, req: DeviceHeartbeatRequest) -> DeviceHeartbeatResponse:
        trolley = self._resolve_trolley(req)
        trolley.app_version = req.app_version.strip()
        trolley.app_version_reported_at = _now()
        trolley.last_seen_at = _now()
        self.db.flush()

        update = DeviceUpdateInfo(available=False)

        # In-flight update status report.
        if req.deployment_id is not None and req.update_status is not None:
            dep = self.db.get(DeviceUpdateDeployment, req.deployment_id)
            if dep is not None and dep.trolley_id == trolley.id and dep.status in DEPLOY_ACTIVE | {"INSTALLED"}:
                dep.status = req.update_status
                dep.attempts += 1 if req.update_status == "FAILED" else 0
                if req.update_status == "DOWNLOADING":
                    dep.acknowledged_at = dep.acknowledged_at or _now()
                elif req.update_status == "INSTALLED":
                    dep.installed_at = _now()
                    target = self.db.get(SoftwareRelease, dep.release_id)
                    if target is not None:
                        trolley.app_version = target.version
                elif req.update_status == "FAILED":
                    dep.last_error = req.update_error
                self.db.flush()

        # Latest actionable deployment for this device (release must be PUBLISHED).
        dep = self.db.scalar(
            select(DeviceUpdateDeployment)
            .join(SoftwareRelease, DeviceUpdateDeployment.release_id == SoftwareRelease.id)
            .options(selectinload(DeviceUpdateDeployment.release))
            .where(
                DeviceUpdateDeployment.trolley_id == trolley.id,
                DeviceUpdateDeployment.status.in_(DEPLOY_ACTIVE),
                SoftwareRelease.status == "PUBLISHED",
            )
            .order_by(DeviceUpdateDeployment.created_at.desc())
            .limit(1)
        )

        if dep is not None and dep.release is not None:
            # If the device already reports the target version, auto-complete.
            if trolley.app_version == dep.release.version and dep.status != "INSTALLED":
                dep.status = "INSTALLED"
                dep.installed_at = _now()
            else:
                if dep.status == "PENDING":
                    dep.status = "NOTIFIED"
                    dep.notified_at = _now()
                update = DeviceUpdateInfo(
                    available=True,
                    deployment_id=str(dep.id),
                    version=dep.release.version,
                    release_notes=dep.release.release_notes,
                    artifact_url=dep.release.artifact_url,
                    artifact_sha256=dep.release.artifact_sha256,
                    artifact_signature=dep.release.artifact_signature,
                    mandatory=dep.release.channel == "mandatory",
                )

        self.db.commit()
        return DeviceHeartbeatResponse(
            trolley_id=str(trolley.id),
            trolley_code=trolley.trolley_code,
            server_time=_now().isoformat(),
            update=update,
        )
