import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKey


class ShoppingSession(UUIDPrimaryKey, TimestampMixin, Base):
    __tablename__ = "shopping_sessions"
    __table_args__ = (
        Index("idx_sessions_trolley_status", "trolley_id", "status"),
        Index("idx_sessions_customer", "customer_id"),
        Index("idx_sessions_store", "store_id"),
    )

    trolley_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("trolleys.id"), nullable=False)
    store_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("stores.id"), nullable=False)
    customer_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    trolley: Mapped["Trolley"] = relationship(back_populates="sessions")
    store: Mapped["Store"] = relationship(back_populates="sessions")
    customer: Mapped["User | None"] = relationship(back_populates="sessions")
    cart: Mapped["ShoppingCart | None"] = relationship(back_populates="session", uselist=False, cascade="all, delete-orphan")
    orders: Mapped[list["Order"]] = relationship(back_populates="session")
    scan_events: Mapped[list["ScanEvent"]] = relationship(back_populates="session")


class ShoppingCart(UUIDPrimaryKey, TimestampMixin, Base):
    __tablename__ = "shopping_carts"

    shopping_session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("shopping_sessions.id"), unique=True, nullable=False
    )
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)

    session: Mapped[ShoppingSession] = relationship(back_populates="cart")
    items: Mapped[list["CartItem"]] = relationship(back_populates="cart", cascade="all, delete-orphan")


class CartItem(UUIDPrimaryKey, TimestampMixin, Base):
    __tablename__ = "cart_items"
    __table_args__ = (
        UniqueConstraint("cart_id", "product_id", name="uq_cart_item_product"),
        CheckConstraint("quantity > 0", name="ck_cart_items_quantity_positive"),
        Index("idx_cart_items_cart", "cart_id"),
    )

    cart_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("shopping_carts.id", ondelete="CASCADE"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("products.id"), nullable=False)
    quantity: Mapped[int] = mapped_column(nullable=False)

    cart: Mapped[ShoppingCart] = relationship(back_populates="items")
    product: Mapped["Product"] = relationship(back_populates="cart_items")
