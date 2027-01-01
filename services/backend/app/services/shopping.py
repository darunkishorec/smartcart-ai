import secrets
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.models.catalog import Product
from app.models.order import Order, OrderItem
from app.models.payment import PaymentSession
from app.models.shopping import CartItem, ShoppingCart, ShoppingSession
from app.models.store import Store, Trolley
from app.models.user import User
from app.schemas.common import Page
from app.schemas.shopping import (
    CartItemResponse,
    CartResponse,
    CheckoutResponse,
    OrderItemResponse,
    OrderResponse,
    PaymentSessionInfo,
    SessionResponse,
)

TAX_RATE = Decimal("0.05")
PAYMENT_TOKEN_TTL_MINUTES = 5
QR_PREFIX = "smartcart-pay://checkout?token="


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _minor(amount: Decimal) -> int:
    return int((amount * 100).quantize(Decimal("1")))


def _dec(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01")))


def _effective_price(product: Product) -> Decimal:
    if product.discount_price is not None:
        return product.discount_price
    return product.price


def hash_token(token: str) -> str:
    import hashlib

    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class ShoppingService:
    def __init__(self, db: Session) -> None:
        self.db = db

    # -- sessions ---------------------------------------------------------

    def _session_response(self, session: ShoppingSession) -> SessionResponse:
        return SessionResponse(
            id=session.id,
            trolley_id=session.trolley_id,
            trolley_code=session.trolley.trolley_code if session.trolley else None,
            store_id=session.store_id,
            store_name=session.store.store_name if session.store else None,
            customer_id=session.customer_id,
            status=session.status,
            started_at=session.started_at,
            ended_at=session.ended_at,
            created_at=session.created_at,
            updated_at=session.updated_at,
        )

    def _require_owned_session(self, session_id: uuid.UUID, user: User) -> ShoppingSession:
        session = self.db.scalar(
            select(ShoppingSession)
            .options(selectinload(ShoppingSession.trolley), selectinload(ShoppingSession.store))
            .where(ShoppingSession.id == session_id)
        )
        if session is None:
            raise APIException(404, "SESSION_NOT_FOUND", "Shopping session not found")
        if session.customer_id is not None and session.customer_id != user.id:
            raise APIException(403, "FORBIDDEN", "Session belongs to another customer")
        return session

    def start_session(self, user: User, trolley_id: uuid.UUID, store_id: uuid.UUID) -> SessionResponse:
        trolley = self.db.get(Trolley, trolley_id)
        if trolley is None or trolley.store_id != store_id:
            raise APIException(404, "TROLLEY_NOT_FOUND", "Trolley not found for this store")
        if trolley.status == "IN_USE":
            raise APIException(409, "TROLLEY_IN_USE", "Trolley is already in use")

        session = ShoppingSession(
            trolley_id=trolley_id,
            store_id=store_id,
            customer_id=user.id,
            status="ACTIVE",
        )
        self.db.add(session)
        self.db.flush()
        self.db.add(ShoppingCart(shopping_session_id=session.id, status="ACTIVE"))
        trolley.status = "IN_USE"
        self.db.commit()
        self.db.refresh(session)
        return self._session_response(session)

    def active_session(self, user: User) -> SessionResponse:
        session = self.db.scalar(
            select(ShoppingSession)
            .options(selectinload(ShoppingSession.trolley), selectinload(ShoppingSession.store))
            .where(
                ShoppingSession.customer_id == user.id,
                ShoppingSession.status == "ACTIVE",
            )
            .order_by(ShoppingSession.started_at.desc())
            .limit(1)
        )
        if session is None:
            raise APIException(404, "NO_ACTIVE_SESSION", "No active shopping session")
        return self._session_response(session)

    def get_session(self, session_id: uuid.UUID, user: User) -> SessionResponse:
        return self._session_response(self._require_owned_session(session_id, user))

    def end_session(self, session_id: uuid.UUID, user: User) -> SessionResponse:
        session = self._require_owned_session(session_id, user)
        if session.status in ("COMPLETED", "CANCELLED"):
            return self._session_response(session)
        session.status = "COMPLETED"
        session.ended_at = _now()
        cart = self.db.scalar(select(ShoppingCart).where(ShoppingCart.shopping_session_id == session.id))
        if cart is not None:
            cart.status = "COMPLETED"
        trolley = self.db.get(Trolley, session.trolley_id)
        if trolley is not None and trolley.status == "IN_USE":
            trolley.status = "AVAILABLE"
        self.db.commit()
        return self._session_response(session)

    # -- cart -------------------------------------------------------------

    def _cart_for_session(self, session: ShoppingSession) -> ShoppingCart:
        cart = self.db.scalar(
            select(ShoppingCart)
            .options(selectinload(ShoppingCart.items).selectinload(CartItem.product).selectinload(Product.category))
            .where(ShoppingCart.shopping_session_id == session.id)
        )
        if cart is None:
            raise APIException(404, "CART_NOT_FOUND", "Cart not found for session")
        return cart

    def _cart_response(self, cart: ShoppingCart) -> CartResponse:
        # Query items directly — the loaded `cart.items` collection can be
        # stale within a session that just mutated it (expire_on_commit=False).
        rows = self.db.scalars(
            select(CartItem)
            .options(selectinload(CartItem.product).selectinload(Product.category))
            .where(CartItem.cart_id == cart.id)
            .order_by(CartItem.created_at)
        ).all()
        items: list[CartItemResponse] = []
        subtotal = Decimal("0")
        for item in rows:
            product = item.product
            if product is None:
                continue
            price = _effective_price(product)
            line_total = price * item.quantity
            subtotal += line_total
            items.append(
                CartItemResponse(
                    id=item.id,
                    product_id=product.id,
                    product_name=product.product_name,
                    sku=product.sku,
                    barcode=product.barcode,
                    image_url=product.image_url,
                    category_id=product.category_id,
                    category_name=product.category.name if product.category else None,
                    quantity=item.quantity,
                    unit_price=_dec(price),
                    line_total=_dec(line_total),
                    unit_price_minor=_minor(price),
                    line_total_minor=_minor(line_total),
                )
            )
        return CartResponse(
            id=cart.id,
            session_id=cart.shopping_session_id,
            status=cart.status,
            items=items,
            item_count=sum(i.quantity for i in items),
            subtotal=_dec(subtotal),
            subtotal_minor=_minor(subtotal),
            currency="INR",
            updated_at=cart.updated_at,
        )

    def get_cart(self, session_id: uuid.UUID, user: User) -> CartResponse:
        session = self._require_owned_session(session_id, user)
        return self._cart_response(self._cart_for_session(session))

    def _check_stock(self, product: Product, session: ShoppingSession, requested: int) -> None:
        from app.models.inventory import Inventory

        inv = self.db.scalar(
            select(Inventory).where(
                Inventory.store_id == session.store_id,
                Inventory.product_id == product.id,
            )
        )
        if inv is not None and inv.available_quantity < requested:
            raise APIException(
                409,
                "INSUFFICIENT_STOCK",
                f"Only {inv.available_quantity} × {product.product_name} available",
            )

    def add_item(self, session_id: uuid.UUID, user: User, product_id: uuid.UUID, quantity: int) -> CartResponse:
        session = self._require_owned_session(session_id, user)
        if session.status != "ACTIVE":
            raise APIException(409, "SESSION_NOT_ACTIVE", "Session is not active")
        product = self.db.get(Product, product_id)
        if product is None or product.status != "ACTIVE":
            raise APIException(404, "PRODUCT_NOT_FOUND", "Product not found")
        cart = self._cart_for_session(session)
        item = self.db.scalar(
            select(CartItem).where(CartItem.cart_id == cart.id, CartItem.product_id == product_id)
        )
        new_qty = (item.quantity if item else 0) + quantity
        self._check_stock(product, session, new_qty)
        if item is None:
            self.db.add(CartItem(cart_id=cart.id, product_id=product_id, quantity=quantity))
        else:
            item.quantity = new_qty
        self.db.commit()
        return self._cart_response(self._cart_for_session(session))

    def _require_cart_item(self, item_id: uuid.UUID, user: User) -> CartItem:
        item = self.db.scalar(
            select(CartItem)
            .join(ShoppingCart, CartItem.cart_id == ShoppingCart.id)
            .join(ShoppingSession, ShoppingCart.shopping_session_id == ShoppingSession.id)
            .where(CartItem.id == item_id)
        )
        if item is None:
            raise APIException(404, "CART_ITEM_NOT_FOUND", "Cart item not found")
        session = self.db.get(ShoppingSession, item.cart.shopping_session_id)
        if session is not None and session.customer_id is not None and session.customer_id != user.id:
            raise APIException(403, "FORBIDDEN", "Cart item belongs to another customer")
        return item

    def update_item(self, item_id: uuid.UUID, user: User, quantity: int) -> CartResponse:
        item = self._require_cart_item(item_id, user)
        if quantity <= 0:
            return self.remove_item(item_id, user)
        session = self.db.get(ShoppingSession, item.cart.shopping_session_id)
        if session is not None and session.status != "ACTIVE":
            raise APIException(409, "SESSION_NOT_ACTIVE", "Session is not active")
        product = self.db.get(Product, item.product_id)
        if product is not None and session is not None:
            self._check_stock(product, session, quantity)
        session_id = item.cart.shopping_session_id
        item.quantity = quantity
        self.db.commit()
        return self._cart_response(self._cart_for_session_by_id(session_id))

    def _cart_for_session_by_id(self, session_id: uuid.UUID) -> ShoppingCart:
        return self.db.scalar(
            select(ShoppingCart)
            .options(selectinload(ShoppingCart.items).selectinload(CartItem.product).selectinload(Product.category))
            .where(ShoppingCart.shopping_session_id == session_id)
        )

    def remove_item(self, item_id: uuid.UUID, user: User) -> CartResponse:
        item = self._require_cart_item(item_id, user)
        session_id = item.cart.shopping_session_id
        self.db.delete(item)
        self.db.commit()
        return self._cart_response(self._cart_for_session_by_id(session_id))

    # -- checkout -----------------------------------------------------------

    def checkout(self, session_id: uuid.UUID, user: User) -> CheckoutResponse:
        session = self._require_owned_session(session_id, user)
        if session.status != "ACTIVE":
            raise APIException(409, "SESSION_NOT_ACTIVE", "Session is not active")
        cart = self._cart_for_session(session)
        if not cart.items:
            raise APIException(409, "CART_EMPTY", "Cannot checkout an empty cart")

        # Recompute everything server-side — never trust client amounts.
        order_items: list[OrderItem] = []
        subtotal = Decimal("0")
        for item in cart.items:
            product = self.db.get(Product, item.product_id)
            if product is None or product.status != "ACTIVE":
                raise APIException(409, "PRODUCT_UNAVAILABLE", f"Product {item.product_id} is unavailable")
            price = _effective_price(product)
            line_total = price * item.quantity
            subtotal += line_total
            order_items.append(
                OrderItem(
                    product_id=product.id,
                    product_name_snapshot=product.product_name,
                    unit_price_snapshot=price,
                    quantity=item.quantity,
                    line_total=line_total,
                )
            )

        tax = (subtotal * TAX_RATE).quantize(Decimal("0.01"))
        total = subtotal + tax
        order_number = f"ORD-{_now():%y%m%d}-{secrets.token_hex(3).upper()}"
        order = Order(
            order_number=order_number,
            shopping_session_id=session.id,
            customer_id=user.id,
            store_id=session.store_id,
            subtotal=subtotal,
            discount=Decimal("0"),
            tax=tax,
            total=total,
            status="PENDING",
            items=order_items,
        )
        self.db.add(order)
        self.db.flush()

        token = secrets.token_urlsafe(32)
        expires_at = _now() + timedelta(minutes=PAYMENT_TOKEN_TTL_MINUTES)
        payment = PaymentSession(
            token_hash=hash_token(token),
            order_id=order.id,
            store_id=session.store_id,
            customer_id=user.id,
            status="PENDING",
            qr_payload=f"{QR_PREFIX}{token}",
            expires_at=expires_at,
        )
        self.db.add(payment)

        session.status = "CHECKOUT"
        cart.status = "CHECKOUT"
        self.db.commit()

        order = self.db.scalar(
            select(Order)
            .options(selectinload(Order.items), selectinload(Order.store))
            .where(Order.id == order.id)
        )
        return self._checkout_response(order, payment)

    # -- admin ---------------------------------------------------------------

    def admin_list_orders(
        self,
        *,
        status: str | None = None,
        store_id: uuid.UUID | None = None,
        page: int = 1,
        size: int = 20,
    ) -> "Page[OrderResponse]":
        base = select(Order)
        if status:
            base = base.where(Order.status == status.upper())
        if store_id is not None:
            base = base.where(Order.store_id == store_id)

        total = self.db.scalar(select(func.count()).select_from(base.subquery())) or 0
        orders = self.db.scalars(
            base.options(
                selectinload(Order.items),
                selectinload(Order.store),
                selectinload(Order.session).selectinload(ShoppingSession.trolley),
            )
            .order_by(Order.created_at.desc())
            .offset((page - 1) * size)
            .limit(size)
        ).all()
        return Page(
            content=[self._order_response(o) for o in orders],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def _order_response(self, order: Order) -> OrderResponse:
        return OrderResponse(
            id=order.id,
            order_number=order.order_number,
            session_id=order.shopping_session_id,
            customer_id=order.customer_id,
            store_id=order.store_id,
            store_name=order.store.store_name if order.store else None,
            trolley_code=(
                order.session.trolley.trolley_code
                if order.session and order.session.trolley
                else None
            ),
            subtotal=_dec(order.subtotal),
            discount=_dec(order.discount),
            tax=_dec(order.tax),
            total=_dec(order.total),
            total_minor=_minor(order.total),
            currency="INR",
            status=order.status,
            items=[
                OrderItemResponse(
                    id=i.id,
                    product_id=i.product_id,
                    product_name=i.product_name_snapshot,
                    unit_price=_dec(i.unit_price_snapshot),
                    quantity=i.quantity,
                    line_total=_dec(i.line_total),
                    unit_price_minor=_minor(i.unit_price_snapshot),
                    line_total_minor=_minor(i.line_total),
                )
                for i in order.items
            ],
            created_at=order.created_at,
        )

    def _checkout_response(self, order: Order, payment: PaymentSession) -> CheckoutResponse:
        base = self._order_response(order).model_dump(by_alias=True)
        return CheckoutResponse(
            **{k: v for k, v in base.items() if k != "paymentSession"},
            payment_session=PaymentSessionInfo(
                id=payment.id,
                status=payment.status,
                qr_payload=payment.qr_payload,
                expires_at=payment.expires_at,
            ),
        )
