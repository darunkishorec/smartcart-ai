import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKey


class SoftwareRelease(UUIDPrimaryKey, TimestampMixin, Base):
    """Approved trolley software release registry (Phase 05)."""

    __tablename__ = "software_releases"

    version: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    channel: Mapped[str] = mapped_column(String(20), default="stable", nullable=False)
    release_notes: Mapped[str | None] = mapped_column(Text)
    artifact_url: Mapped[str] = mapped_column(String(500), nullable=False)
    artifact_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    artifact_signature: Mapped[str | None] = mapped_column(String(500))
    min_app_version: Mapped[str | None] = mapped_column(String(40))
    # DRAFT → PUBLISHED → ROLLED_BACK (or DEPRECATED)
    status: Mapped[str] = mapped_column(String(20), default="DRAFT", nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    deployments: Mapped[list["DeviceUpdateDeployment"]] = relationship(back_populates="release")


class DeviceUpdateDeployment(UUIDPrimaryKey, TimestampMixin, Base):
    """Per-device update rollout row — tracks notify → install lifecycle."""

    __tablename__ = "device_update_deployments"
    __table_args__ = (
        Index("idx_deployments_trolley_status", "trolley_id", "status"),
        Index("idx_deployments_release", "release_id"),
    )

    release_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("software_releases.id"), nullable=False)
    trolley_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("trolleys.id"), nullable=False)
    # PENDING → NOTIFIED → DOWNLOADING → INSTALLED | FAILED | ROLLED_BACK
    status: Mapped[str] = mapped_column(String(20), default="PENDING", nullable=False)
    last_error: Mapped[str | None] = mapped_column(String(500))
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    notified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    installed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"))

    release: Mapped[SoftwareRelease] = relationship(back_populates="deployments")
    trolley: Mapped["Trolley"] = relationship()


class AdminAuditLog(UUIDPrimaryKey, Base):
    """Append-only audit trail for privileged admin operations."""

    __tablename__ = "admin_audit_log"

    actor_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(40), nullable=False)
    entity_id: Mapped[str | None] = mapped_column(String(64))
    detail: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now().astimezone(), nullable=False
    )
