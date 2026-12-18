import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKey


class Store(UUIDPrimaryKey, TimestampMixin, Base):
    __tablename__ = "stores"

    store_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    store_name: Mapped[str] = mapped_column(String(160), nullable=False)
    address: Mapped[str | None] = mapped_column(String)
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)

    trolleys: Mapped[list["Trolley"]] = relationship(back_populates="store")
    sessions: Mapped[list["ShoppingSession"]] = relationship(back_populates="store")
    inventory: Mapped[list["Inventory"]] = relationship(back_populates="store")
    orders: Mapped[list["Order"]] = relationship(back_populates="store")


class Trolley(UUIDPrimaryKey, TimestampMixin, Base):
    __tablename__ = "trolleys"
    __table_args__ = (UniqueConstraint("store_id", "trolley_code", name="uq_trolleys_store_code"),)

    trolley_code: Mapped[str] = mapped_column(String(40), nullable=False)
    store_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("stores.id"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="AVAILABLE", nullable=False)
    hardware_identifier: Mapped[str | None] = mapped_column(String(120))
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    position_x: Mapped[float | None] = mapped_column(Float)
    position_y: Mapped[float | None] = mapped_column(Float)
    position_z: Mapped[float | None] = mapped_column(Float)
    heading: Mapped[float | None] = mapped_column(Float)
    movement_status: Mapped[str | None] = mapped_column(String(20))
    position_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Reported by the trolley app via /devices/heartbeat (Phase 05).
    app_version: Mapped[str | None] = mapped_column(String(40))
    app_version_reported_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    store: Mapped[Store] = relationship(back_populates="trolleys")
    sessions: Mapped[list["ShoppingSession"]] = relationship(back_populates="trolley")
