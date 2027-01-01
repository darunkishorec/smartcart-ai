import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKey


class PaymentTransaction(UUIDPrimaryKey, TimestampMixin, Base):
    """One simulated payment attempt against a payment session.

    Every Pay press creates a row — retries after FAILED produce new
    attempts, while a COMPLETED session can never be paid twice.
    """

    __tablename__ = "payment_transactions"

    payment_session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("payment_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    order_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("orders.id", ondelete="SET NULL")
    )

    txn_ref: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    upi_txn_id: Mapped[str] = mapped_column(String(32), nullable=False)
    method: Mapped[str] = mapped_column(String(30), nullable=False, default="UPI")
    status: Mapped[str] = mapped_column(String(20), nullable=False)  # SUCCESS | FAILED
    amount_minor: Mapped[int] = mapped_column(Integer, nullable=False)
    tax_minor: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    failure_reason: Mapped[str | None] = mapped_column(String(300))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    payment_session: Mapped["PaymentSession"] = relationship(back_populates="transactions")
    order = relationship("Order")
