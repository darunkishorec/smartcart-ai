import uuid

from sqlalchemy import Float, ForeignKey, Index, Integer, String, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKey


class ScanEvent(UUIDPrimaryKey, TimestampMixin, Base):
    __tablename__ = "scan_events"
    __table_args__ = (
        Index("idx_scan_events_session", "shopping_session_id"),
        Index("idx_scan_events_barcode", "barcode"),
        Index("idx_scan_events_status", "status"),
    )

    event_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    shopping_session_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("shopping_sessions.id"), nullable=True
    )
    trolley_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("trolleys.id"), nullable=True)
    barcode: Mapped[str] = mapped_column(String(60), nullable=False)
    barcode_format: Mapped[str | None] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    product_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("products.id"), nullable=True)
    confidence: Mapped[float | None] = mapped_column(Float)
    frame_confirmations: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    payload: Mapped[dict | None] = mapped_column(JSONB)

    session: Mapped["ShoppingSession | None"] = relationship(back_populates="scan_events")
    product: Mapped["Product | None"] = relationship()
