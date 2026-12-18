import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.models.inventory import Inventory
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.shopping import CartItem, ShoppingCart, ShoppingSession
from app.models.store import Store, Trolley
from app.models.user import User
from app.repositories.product import ProductRepository
from app.repositories.shopping import ShoppingRepository
from app.schemas.common import Page
from app.schemas.order import OrderItemResponse, OrderResponse, money, minor
from app.schemas.shopping import (
    AddCartItemRequest,
    CartItemResponse,
    CartResponse,
    SessionResponse,
    StartSessionRequest,
    UpdateCartItemRequest,
)
from app.websocket.manager import ws_manager


def _effective_price(product: Product) -> Decimal:
    if product.discount_price is not None and product.discount_price < product.price:
        return product.discount_price
    return product.price


def _session_response(session: ShoppingSession) -> SessionResponse:
    return SessionResponse(
        id=str(session.id),
        trolley_id=str(session.trolley_id),
        trolley_code=session.trolley.trolley_code if session.trolley else None,
        store_id=str(session.store_id),
        store_name=session.store.store_name if session.store else None,
        customer_id=str(session.customer_id) if session.customer_id else None,
        status=session.status,
        started_at=session.started_at,
        ended_at=session.ended_at,
        created_at=session.created_at,
        updated_at=session.updated_at,
    )


def _cart_item_response(item: CartItem) -> CartItemResponse:
    product = item.product
    unit = _effective_price(product)
    line = unit * item.quantity
    return CartItemResponse(
        id=str(item.id),
        product_id=str(product.id),
        product_name=product.product_name,
        sku=product.sku,
        barcode=product.barcode,
        image_url=product.image_url,
        category_id=str(product.category_id),
        category_name=product.category.name if product.category else None,
        quantity=item.quantity,
        unit_price=money(unit),
        line_total=money(line),
        unit_price_minor=minor(unit),
        line_total_minor=minor(line),
    )


def _cart_response(cart: ShoppingCart) -> CartResponse:
    items = [_cart_item_response(item) for item in sorted(cart.items, key=lambda i: i.created_at)]
    subtotal = sum((Decimal(item.line_total) for item in items), Decimal("0"))
    return CartResponse(
        id=str(cart.id),
        session_id=str(cart.shopping_session_id),
        status=cart.status,
        items=items,
        item_count=sum(item.quantity for item in items),
        subtotal=money(subtotal),
        subtotal_minor=minor(subtotal),
        updated_at=cart.updated_at,
    )


def _order_item_response(item: OrderItem) -> OrderItemResponse:
    return OrderItemResponse(
        id=str(item.id),
        product_id=str(item.product_id) if item.product_id else None,
        product_name=item.product_name_snapshot,
        unit_price=money(item.unit_price_snapshot),
        quantity=item.quantity,
        line_total=money(item.line_total),
        unit_price_minor=minor(item.unit_price_snapshot),
        line_total_minor=minor(item.line_total),
    )


def _order_response(order: Order) -> OrderResponse:
    return OrderResponse(
        id=str(order.id),
        order_number=order.order_number,
        session_id=str(order.shopping_session_id) if order.shopping_session_id else None,
        customer_id=str(order.customer_id) if order.customer_id else None,
        store_id=str(order.store_id),
        store_name=order.store.store_name if order.store else None,
        subtotal=money(order.subtotal),
        discount=money(order.discount),
        tax=money(order.tax),
        total=money(order.total),
        total_minor=minor(order.total),
        status=order.status,
        items=[_order_item_response(item) for item in order.items],
        created_at=order.created_at,
    )


class ShoppingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.sessions = ShoppingRepository(db)
        self.products = ProductRepository(db)

    @staticmethod
    def _is_staff(user: User) -> bool:
        return any(role.name in {"ADMIN", "STAFF"} for role in user.roles)

    def _session_for_user(self, user: User, session_id: uuid.UUID) -> ShoppingSession:
        session = self.sessions.get_session(session_id)
        if session is None:
            raise APIException(status_code=404, code="SESSION_NOT_FOUND", message="Shopping session not found")
        if session.customer_id != user.id and not self._is_staff(user):
            raise APIException(status_code=403, code="FORBIDDEN", message="Session belongs to another customer")
        return session

    def _active_cart(self, session: ShoppingSession) -> ShoppingCart:
        if session.status != "ACTIVE":
            raise APIException(status_code=409, code="SESSION_NOT_ACTIVE", message="Shopping session is not active")
        cart = session.cart or self.sessions.get_cart(session.id)
        if cart is None or cart.status != "ACTIVE":
            raise APIException(status_code=409, code="CART_NOT_ACTIVE", message="Cart is not active")
        return cart

    def _inventory(self, store_id: uuid.UUID, product_id: uuid.UUID) -> Inventory | None:
        return self.db.scalar(
            select(Inventory).where(Inventory.store_id == store_id, Inventory.product_id == product_id)
        )

    def _ensure_purchasable(self, session: ShoppingSession, product: Product, quantity: int) -> None:
        if product.status != "ACTIVE":
            raise APIException(status_code=409, code="PRODUCT_UNAVAILABLE", message="Product is unavailable")
        inventory = self._inventory(session.store_id, product.id)
        if inventory is None or inventory.available_quantity < quantity:
            raise APIException(status_code=409, code="INSUFFICIENT_STOCK", message="Insufficient stock")

    def _touch_trolley(self, session: ShoppingSession) -> None:
        """Mark the trolley as recently seen (drives admin online detection)."""
        if session.trolley is not None:
            session.trolley.last_seen_at = datetime.now(timezone.utc)

    def _emit_session_event(self, session: ShoppingSession, event: str) -> None:
        ws_manager.emit_admin(
            event,
            {
                "sessionId": str(session.id),
                "trolleyId": str(session.trolley_id),
                "trolleyCode": session.trolley.trolley_code if session.trolley else None,
                "customerId": str(session.customer_id) if session.customer_id else None,
            },
        )

    def _emit_cart(self, session_id: uuid.UUID) -> None:
        cart = self.sessions.get_cart(session_id)
        if cart is not None:
            ws_manager.emit(str(session_id), "cart_updated", _cart_response(cart).model_dump(by_alias=True, mode="json"))
            ws_manager.emit(str(session_id), "bill_updated", _cart_response(cart).model_dump(by_alias=True, mode="json"))

    def start_session(self, user: User, req: StartSessionRequest) -> SessionResponse:
        store = self.db.get(Store, req.store_id)
        if store is None or store.status != "ACTIVE":
            raise APIException(status_code=404, code="STORE_NOT_FOUND", message="Store not found")
        trolley = self.sessions.get_trolley(req.trolley_id)
        if trolley is None:
            raise APIException(status_code=404, code="TROLLEY_NOT_FOUND", message="Trolley not found")
        if trolley.store_id != req.store_id:
            raise APIException(status_code=422, code="TROLLEY_STORE_MISMATCH", message="Trolley does not belong to store")

        existing = self.sessions.get_active_for_trolley(req.trolley_id)
        if existing is not None:
            return _session_response(existing)
        existing_customer = self.sessions.get_active_for_customer(user.id)
        if existing_customer is not None and existing_customer.trolley_id == req.trolley_id:
            return _session_response(existing_customer)

        session = ShoppingSession(trolley_id=req.trolley_id, store_id=req.store_id, customer_id=user.id, status="ACTIVE")
        cart = ShoppingCart(status="ACTIVE")
        self.sessions.create_session(session, cart)
        trolley.status = "IN_USE"
        trolley.last_seen_at = datetime.now(timezone.utc)
        self.db.commit()
        session = self.sessions.get_session(session.id)
        assert session is not None
        self._emit_session_event(session, "session_created")
        return _session_response(session)

    def active_session(self, user: User) -> SessionResponse:
        session = self.sessions.get_active_for_customer(user.id)
        if session is None:
            raise APIException(status_code=404, code="SESSION_NOT_FOUND", message="No active shopping session")
        return _session_response(session)

    def get_session(self, user: User, session_id: uuid.UUID) -> SessionResponse:
        return _session_response(self._session_for_user(user, session_id))

    def end_session(self, user: User, session_id: uuid.UUID) -> SessionResponse:
        session = self._session_for_user(user, session_id)
        if session.status == "ACTIVE":
            session.status = "COMPLETED"
            session.ended_at = datetime.now(timezone.utc)
            if session.cart is not None:
                session.cart.status = "COMPLETED"
            if session.trolley is not None:
                session.trolley.status = "AVAILABLE"
            self.db.commit()
            self._emit_session_event(session, "session_ended")
        session = self.sessions.get_session(session.id)
        assert session is not None
        return _session_response(session)

    def get_cart(self, user: User, session_id: uuid.UUID) -> CartResponse:
        session = self._session_for_user(user, session_id)
        cart = session.cart or self.sessions.get_cart(session.id)
        if cart is None:
            raise APIException(status_code=404, code="CART_NOT_FOUND", message="Cart not found")
        return _cart_response(cart)

    def add_item(self, user: User, session_id: uuid.UUID, req: AddCartItemRequest) -> CartResponse:
        session = self._session_for_user(user, session_id)
        cart = self._active_cart(session)
        product = self.products.get(req.product_id)
        if product is None:
            raise APIException(status_code=404, code="PRODUCT_NOT_FOUND", message="Product not found")
        existing = next((item for item in cart.items if item.product_id == req.product_id), None)
        new_quantity = (existing.quantity if existing else 0) + req.quantity
        self._ensure_purchasable(session, product, new_quantity)
        if existing is None:
            self.db.add(CartItem(cart_id=cart.id, product_id=req.product_id, quantity=req.quantity))
        else:
            existing.quantity = new_quantity
        self._touch_trolley(session)
        self.db.commit()
        cart = self.sessions.get_cart(session.id)
        assert cart is not None
        response = _cart_response(cart)
        ws_manager.emit(str(session.id), "product_added", {"productId": str(req.product_id), "quantity": req.quantity})
        ws_manager.emit_admin(
            "cart_item_added",
            {"sessionId": str(session.id), "trolleyId": str(session.trolley_id), "productId": str(req.product_id), "quantity": req.quantity},
        )
        self._emit_cart(session.id)
        return response

    def _item_context(self, user: User, item_id: uuid.UUID) -> tuple[ShoppingSession, ShoppingCart, CartItem]:
        item = self.sessions.get_cart_item(item_id)
        if item is None:
            raise APIException(status_code=404, code="CART_ITEM_NOT_FOUND", message="Cart item not found")
        cart = self.db.get(ShoppingCart, item.cart_id)
        if cart is None:
            raise APIException(status_code=404, code="CART_NOT_FOUND", message="Cart not found")
        session = self.sessions.get_session(cart.shopping_session_id)
        if session is None:
            raise APIException(status_code=404, code="SESSION_NOT_FOUND", message="Shopping session not found")
        self._session_for_user(user, session.id)
        return session, cart, item

    def update_item(self, user: User, item_id: uuid.UUID, req: UpdateCartItemRequest) -> CartResponse:
        session, cart, item = self._item_context(user, item_id)
        self._active_cart(session)
        product = self.products.get(item.product_id)
        if product is None:
            raise APIException(status_code=404, code="PRODUCT_NOT_FOUND", message="Product not found")
        self._ensure_purchasable(session, product, req.quantity)
        item.quantity = req.quantity
        self._touch_trolley(session)
        self.db.commit()
        cart = self.sessions.get_cart(session.id)
        assert cart is not None
        ws_manager.emit_admin(
            "cart_item_updated",
            {"sessionId": str(session.id), "trolleyId": str(session.trolley_id), "cartItemId": str(item.id), "productId": str(item.product_id), "quantity": req.quantity},
        )
        self._emit_cart(session.id)
        return _cart_response(cart)

    def remove_item(self, user: User, item_id: uuid.UUID) -> CartResponse:
        session, cart, item = self._item_context(user, item_id)
        self._active_cart(session)
        removed = {"sessionId": str(session.id), "trolleyId": str(session.trolley_id), "cartItemId": str(item.id), "productId": str(item.product_id), "quantity": item.quantity}
        self._touch_trolley(session)
        self.db.delete(item)
        self.db.commit()
        cart = self.sessions.get_cart(session.id)
        assert cart is not None
        ws_manager.emit_admin("cart_item_removed", removed)
        self._emit_cart(session.id)
        return _cart_response(cart)

    def checkout(self, user: User, session_id: uuid.UUID) -> OrderResponse:
        session = self._session_for_user(user, session_id)
        if session.status == "COMPLETED":
            order = self.sessions.get_order_by_session(session.id)
            if order is not None:
                return _order_response(order)
        cart = self._active_cart(session)
        if not cart.items:
            raise APIException(status_code=422, code="CART_EMPTY", message="Cart is empty")

        order = Order(
            order_number=f"ORD-{uuid.uuid4().hex[:12].upper()}",
            shopping_session_id=session.id,
            customer_id=user.id,
            store_id=session.store_id,
            subtotal=Decimal("0"),
            discount=Decimal("0"),
            tax=Decimal("0"),
            total=Decimal("0"),
            status="PAID",
        )
        subtotal = Decimal("0")
        for item in cart.items:
            product = self.products.get(item.product_id)
            if product is None or product.status != "ACTIVE":
                raise APIException(status_code=409, code="PRODUCT_UNAVAILABLE", message="Product is unavailable")
            self._ensure_purchasable(session, product, item.quantity)
            unit = _effective_price(product)
            line = unit * item.quantity
            subtotal += line
            self.db.add(
                OrderItem(
                    order=order,
                    product_id=product.id,
                    product_name_snapshot=product.product_name,
                    unit_price_snapshot=unit,
                    quantity=item.quantity,
                    line_total=line,
                )
            )
            inventory = self._inventory(session.store_id, product.id)
            if inventory is not None:
                inventory.available_quantity -= item.quantity
        order.subtotal = subtotal
        order.total = subtotal
        self._touch_trolley(session)
        self.db.add(order)
        session.status = "COMPLETED"
        session.ended_at = datetime.now(timezone.utc)
        cart.status = "CHECKED_OUT"
        if session.trolley is not None:
            session.trolley.status = "AVAILABLE"
        self.db.commit()

        order = self.db.scalar(
            select(Order).options(selectinload(Order.items), selectinload(Order.store)).where(Order.id == order.id)
        )
        assert order is not None
        response = _order_response(order)
        ws_manager.emit(str(session.id), "checkout_completed", response.model_dump(by_alias=True, mode="json"))
        ws_manager.emit(str(session.id), "bill_updated", {"orderId": str(order.id), "totalMinor": response.total_minor})
        self._emit_session_event(session, "session_ended")
        return response

    def list_orders(self, user: User, *, page: int = 1, size: int = 20) -> Page[OrderResponse]:
        items, total = self.sessions.list_orders_for_customer(user.id, page=page, size=size)
        return Page(
            content=[_order_response(order) for order in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def get_order(self, user: User, order_id: uuid.UUID) -> OrderResponse:
        order = self.db.scalar(
            select(Order)
            .options(selectinload(Order.items), selectinload(Order.store))
            .where(Order.id == order_id)
        )
        if order is None:
            raise APIException(status_code=404, code="ORDER_NOT_FOUND", message="Order not found")
        if order.customer_id != user.id and not self._is_staff(user):
            raise APIException(status_code=403, code="FORBIDDEN", message="Order belongs to another customer")
        return _order_response(order)
