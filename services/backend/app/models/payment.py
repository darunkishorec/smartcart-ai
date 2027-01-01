import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKey


class PaymentSession(UUIDPrimaryKey, TimestampMixin, Base):
    """Short-lived QR checkout pairing session.

    The QR token itself is never stored — only its SHA-256 hash. The raw
    token is embedded in `qr_payload`, which is shown once to the customer
    and re-served to the owning customer for QR re-render.
    """

    __tablename__ = "payment_sessions"
    __table_args__ = (
        Index("idx_payment_sessions_order", "order_id"),
        Index("idx_payment_sessions_status_expiry", "status", "expires_at"),
    )

    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    viewer_token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    order_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("orders.id"), nullable=False
    )
    store_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("stores.id"), nullable=False
    )
    customer_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id")
    )
    status: Mapped[str] = mapped_column(String(20), default="PENDING", nullable=False)
    qr_payload: Mapped[str] = mapped_column(String(500), nullable=False)
    device_label: Mapped[str | None] = mapped_column(String(160))
    paired_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    order: Mapped["Order"] = relationship()
    store: Mapped["Store"] = relationship()
    customer: Mapped["User | None"] = relationship()
    transactions: Mapped[list["PaymentTransaction"]] = relationship(
        back_populates="payment_session", cascade="all, delete-orphan"
    )
