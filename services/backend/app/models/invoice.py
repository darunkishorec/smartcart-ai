import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKey


class Invoice(UUIDPrimaryKey, TimestampMixin, Base):
    """Immutable GST invoice issued for a paid order.

    Generated once per order (unique order_id) from server-side snapshots —
    never trusts client totals. `bill_qr_payload` is the payload encoded in
    the bill QR shown on the receipt for verification.
    """

    __tablename__ = "invoices"
    __table_args__ = (UniqueConstraint("order_id", name="uq_invoices_order"),)

    invoice_number: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    order_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("orders.id"), nullable=False
    )
    payment_transaction_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("payment_transactions.id", ondelete="SET NULL")
    )
    payment_session_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("payment_sessions.id", ondelete="SET NULL")
    )
    store_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("stores.id"), nullable=False
    )
    customer_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"))

    snapshot: Mapped[dict] = mapped_column(JSONB, nullable=False)
    bill_qr_payload: Mapped[str] = mapped_column(String(300), nullable=False)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    order = relationship("Order")
    store = relationship("Store")
