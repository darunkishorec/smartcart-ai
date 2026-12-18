import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SoftwareReleaseRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    version: str = Field(min_length=5, max_length=40)
    channel: str = Field(default="stable", max_length=20)
    release_notes: str | None = Field(default=None, alias="releaseNotes")
    artifact_url: str = Field(alias="artifactUrl", min_length=1, max_length=500)
    artifact_sha256: str = Field(alias="artifactSha256", min_length=64, max_length=64)
    artifact_signature: str | None = Field(default=None, alias="artifactSignature", max_length=500)
    min_app_version: str | None = Field(default=None, alias="minAppVersion", max_length=40)


class SoftwareReleaseUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    release_notes: str | None = Field(default=None, alias="releaseNotes")
    artifact_url: str | None = Field(default=None, alias="artifactUrl", max_length=500)
    artifact_sha256: str | None = Field(default=None, alias="artifactSha256", min_length=64, max_length=64)
    artifact_signature: str | None = Field(default=None, alias="artifactSignature", max_length=500)
    channel: str | None = Field(default=None, max_length=20)


class SoftwareReleaseResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    version: str
    channel: str
    release_notes: str | None = Field(default=None, alias="releaseNotes")
    artifact_url: str = Field(alias="artifactUrl")
    artifact_sha256: str = Field(alias="artifactSha256")
    artifact_signature: str | None = Field(default=None, alias="artifactSignature")
    min_app_version: str | None = Field(default=None, alias="minAppVersion")
    status: str
    created_by: str | None = Field(default=None, alias="createdBy")
    published_at: str | None = Field(default=None, alias="publishedAt")
    created_at: str | None = Field(default=None, alias="createdAt")
    updated_at: str | None = Field(default=None, alias="updatedAt")
    deployment_count: int = Field(default=0, alias="deploymentCount")
    installed_count: int = Field(default=0, alias="installedCount")
    failed_count: int = Field(default=0, alias="failedCount")


class DeploymentCreateRequest(BaseModel):
    """Target devices: explicit trolley ids, a store group, or all trolleys."""

    model_config = ConfigDict(populate_by_name=True)

    release_id: uuid.UUID = Field(alias="releaseId")
    trolley_ids: list[uuid.UUID] | None = Field(default=None, alias="trolleyIds")
    store_id: uuid.UUID | None = Field(default=None, alias="storeId")
    all_trolleys: bool = Field(default=False, alias="allTrolleys")


class DeploymentResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    release_id: str = Field(alias="releaseId")
    release_version: str = Field(alias="releaseVersion")
    trolley_id: str = Field(alias="trolleyId")
    trolley_code: str = Field(alias="trolleyCode")
    status: str
    last_error: str | None = Field(default=None, alias="lastError")
    attempts: int
    notified_at: str | None = Field(default=None, alias="notifiedAt")
    acknowledged_at: str | None = Field(default=None, alias="acknowledgedAt")
    installed_at: str | None = Field(default=None, alias="installedAt")
    created_at: str | None = Field(default=None, alias="createdAt")


class RollbackRequest(BaseModel):
    """Roll back a release: mark it ROLLED_BACK and redeploy the previous
    published release to the same devices that received it."""

    model_config = ConfigDict(populate_by_name=True)

    release_id: uuid.UUID = Field(alias="releaseId")


class DeviceHeartbeatRequest(BaseModel):
    """Trolley app → backend liveness + version + update status report."""

    model_config = ConfigDict(populate_by_name=True)

    trolley_code: str = Field(alias="trolleyCode", min_length=1, max_length=40)
    app_version: str = Field(alias="appVersion", min_length=1, max_length=40)
    platform: str | None = Field(default=None, max_length=40)
    store_code: str | None = Field(default=None, alias="storeCode", max_length=40)
    # Optional in-flight update report.
    deployment_id: uuid.UUID | None = Field(default=None, alias="deploymentId")
    update_status: str | None = Field(
        default=None, alias="updateStatus", pattern="^(DOWNLOADING|INSTALLED|FAILED)$"
    )
    update_error: str | None = Field(default=None, alias="updateError", max_length=500)


class DeviceUpdateInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    available: bool
    deployment_id: str | None = Field(default=None, alias="deploymentId")
    version: str | None = None
    release_notes: str | None = Field(default=None, alias="releaseNotes")
    artifact_url: str | None = Field(default=None, alias="artifactUrl")
    artifact_sha256: str | None = Field(default=None, alias="artifactSha256")
    artifact_signature: str | None = Field(default=None, alias="artifactSignature")
    mandatory: bool = False


class DeviceHeartbeatResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    trolley_id: str = Field(alias="trolleyId")
    trolley_code: str = Field(alias="trolleyCode")
    server_time: str = Field(alias="serverTime")
    update: DeviceUpdateInfo
