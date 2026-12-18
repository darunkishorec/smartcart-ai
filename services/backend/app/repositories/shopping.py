import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.order import Order
from app.models.product import Product
from app.models.shopping import CartItem, ShoppingCart, ShoppingSession
from app.models.store import Trolley


class ShoppingRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_session(self, session_id: uuid.UUID) -> ShoppingSession | None:
        stmt = (
            select(ShoppingSession)
            .options(
                selectinload(ShoppingSession.trolley),
                selectinload(ShoppingSession.store),
                selectinload(ShoppingSession.cart).selectinload(ShoppingCart.items).selectinload(CartItem.product).selectinload(Product.category),
            )
            .where(ShoppingSession.id == session_id)
            .execution_options(populate_existing=True)
        )
        return self.db.scalar(stmt)

    def get_active_for_customer(self, customer_id: uuid.UUID) -> ShoppingSession | None:
        stmt = (
            select(ShoppingSession)
            .options(selectinload(ShoppingSession.trolley), selectinload(ShoppingSession.store), selectinload(ShoppingSession.cart))
            .where(ShoppingSession.customer_id == customer_id, ShoppingSession.status == "ACTIVE")
            .order_by(ShoppingSession.started_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def get_active_for_trolley(self, trolley_id: uuid.UUID) -> ShoppingSession | None:
        stmt = (
            select(ShoppingSession)
            .where(ShoppingSession.trolley_id == trolley_id, ShoppingSession.status == "ACTIVE")
            .order_by(ShoppingSession.started_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def get_cart(self, session_id: uuid.UUID) -> ShoppingCart | None:
        return self.db.scalar(
            select(ShoppingCart)
            .where(ShoppingCart.shopping_session_id == session_id)
            .execution_options(populate_existing=True)
        )

    def get_cart_item(self, item_id: uuid.UUID) -> CartItem | None:
        stmt = (
            select(CartItem)
            .options(selectinload(CartItem.product).selectinload(Product.category))
            .where(CartItem.id == item_id)
            .execution_options(populate_existing=True)
        )
        return self.db.scalar(stmt)

    def get_trolley(self, trolley_id: uuid.UUID) -> Trolley | None:
        return self.db.get(Trolley, trolley_id)

    def get_order_by_session(self, session_id: uuid.UUID) -> Order | None:
        return self.db.scalar(select(Order).where(Order.shopping_session_id == session_id).order_by(Order.created_at.desc()))

    def list_orders_for_customer(self, customer_id: uuid.UUID, *, page: int, size: int) -> tuple[list[Order], int]:
        from sqlalchemy import func

        filters = [Order.customer_id == customer_id]
        total = self.db.scalar(select(func.count()).select_from(Order).where(*filters)) or 0
        stmt = (
            select(Order)
            .options(selectinload(Order.items), selectinload(Order.store))
            .where(*filters)
            .order_by(Order.created_at.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt).all()), total

    def list_orders(self, *, page: int, size: int) -> tuple[list[Order], int]:
        """All orders across customers (admin view), newest first."""
        from sqlalchemy import func

        total = self.db.scalar(select(func.count()).select_from(Order)) or 0
        stmt = (
            select(Order)
            .options(
                selectinload(Order.items),
                selectinload(Order.store),
                selectinload(Order.customer),
                selectinload(Order.session).selectinload(ShoppingSession.trolley),
            )
            .order_by(Order.created_at.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt).all()), total

    def list_active_sessions(self) -> list[ShoppingSession]:
        stmt = (
            select(ShoppingSession)
            .options(
                selectinload(ShoppingSession.trolley),
                selectinload(ShoppingSession.store),
                selectinload(ShoppingSession.customer),
                selectinload(ShoppingSession.cart)
                .selectinload(ShoppingCart.items)
                .selectinload(CartItem.product),
            )
            .where(ShoppingSession.status == "ACTIVE")
            .order_by(ShoppingSession.started_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def create_session(self, session: ShoppingSession, cart: ShoppingCart) -> ShoppingSession:
        self.db.add(session)
        self.db.flush()
        cart.shopping_session_id = session.id
        self.db.add(cart)
        self.db.flush()
        return session
