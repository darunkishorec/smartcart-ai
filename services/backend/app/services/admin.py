import uuid
from datetime import datetime, time, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.models.inventory import Inventory
from app.models.order import Order, OrderItem
from app.models.shopping import CartItem, ShoppingCart, ShoppingSession
from app.models.store import Store, Trolley
from app.models.user import Role, User
from app.repositories.scan import ScanEventRepository
from app.repositories.shopping import ShoppingRepository
from app.repositories.store import TrolleyRepository
from app.repositories.user import UserRepository
from app.schemas.admin import (
    AdminCustomerResponse,
    AdminMonitoringResponse,
    AdminOrderItemResponse,
    AdminOrderResponse,
    AdminScanEventResponse,
    AdminSessionInfo,
    AdminStatsResponse,
    AdminTrolleyResponse,
    RevenueDay,
    TopProduct,
)
from app.services.shopping import _cart_response
from app.schemas.common import Page
from app.schemas.order import money, minor
from app.schemas.store import TrolleyPositionRequest, TrolleyRequest, TrolleyResponse, TrolleyUpdateRequest
from app.websocket.manager import ws_manager

TROLLEY_STATUSES = {"AVAILABLE", "IN_USE", "OFFLINE", "MAINTENANCE"}


def _iso(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


def _mask_phone(phone: str | None) -> str | None:
    if not phone:
        return None
    digits = "".join(ch for ch in phone if ch.isdigit())
    return f"•••• {digits[-4:]}" if len(digits) >= 4 else "••••"


def _effective_price(product) -> Decimal:
    if product.discount_price is not None and product.discount_price < product.price:
        return product.discount_price
    return product.price


def _session_info(session: ShoppingSession) -> AdminSessionInfo:
    cart = session.cart
    item_count = 0
    subtotal = Decimal("0")
    if cart is not None:
        for item in cart.items:
            item_count += item.quantity
            if item.product is not None:
                subtotal += _effective_price(item.product) * item.quantity
    customer = session.customer
    return AdminSessionInfo(
        id=str(session.id),
        customer_id=str(session.customer_id) if session.customer_id else None,
        customer_name=customer.name if customer else None,
        customer_phone_masked=_mask_phone(customer.phone if customer else None),
        cart_item_count=item_count,
        cart_subtotal_minor=minor(subtotal),
        started_at=_iso(session.started_at),
        realtime_connected=ws_manager.has_connections(str(session.id)),
    )


def _trolley_response(trolley: Trolley, session: ShoppingSession | None) -> AdminTrolleyResponse:
    return AdminTrolleyResponse(
        id=str(trolley.id),
        trolley_code=trolley.trolley_code,
        store_id=str(trolley.store_id) if trolley.store_id else None,
        store_name=trolley.store.store_name if trolley.store else None,
        status=trolley.status,
        hardware_identifier=trolley.hardware_identifier,
        last_seen_at=_iso(trolley.last_seen_at),
        position_x=trolley.position_x,
        position_y=trolley.position_y,
        position_z=trolley.position_z,
        heading=trolley.heading,
        movement_status=trolley.movement_status,
        position_updated_at=_iso(trolley.position_updated_at),
        created_at=_iso(trolley.created_at),
        updated_at=_iso(trolley.updated_at),
        active_session=_session_info(session) if session else None,
    )


def _plain_trolley_response(trolley: Trolley) -> TrolleyResponse:
    return TrolleyResponse(
        id=str(trolley.id),
        trolley_code=trolley.trolley_code,
        store_id=str(trolley.store_id) if trolley.store_id else None,
        store_name=trolley.store.store_name if trolley.store else None,
        status=trolley.status,
        hardware_identifier=trolley.hardware_identifier,
        last_seen_at=trolley.last_seen_at,
        position_x=trolley.position_x,
        position_y=trolley.position_y,
        position_z=trolley.position_z,
        heading=trolley.heading,
        movement_status=trolley.movement_status,
        position_updated_at=trolley.position_updated_at,
        created_at=trolley.created_at,
        updated_at=trolley.updated_at,
    )


def _order_item_response(item: OrderItem) -> AdminOrderItemResponse:
    return AdminOrderItemResponse(
        id=str(item.id),
        product_id=str(item.product_id) if item.product_id else None,
        product_name=item.product_name_snapshot,
        unit_price=money(item.unit_price_snapshot),
        quantity=item.quantity,
        line_total=money(item.line_total),
        unit_price_minor=minor(item.unit_price_snapshot),
        line_total_minor=minor(item.line_total),
    )


def _admin_order_response(order: Order) -> AdminOrderResponse:
    session = order.session
    return AdminOrderResponse(
        id=str(order.id),
        order_number=order.order_number,
        session_id=str(order.shopping_session_id) if order.shopping_session_id else None,
        trolley_code=session.trolley.trolley_code if session and session.trolley else None,
        customer_id=str(order.customer_id) if order.customer_id else None,
        customer_name=order.customer.name if order.customer else None,
        store_id=str(order.store_id),
        store_name=order.store.store_name if order.store else None,
        subtotal=money(order.subtotal),
        discount=money(order.discount),
        tax=money(order.tax),
        total=money(order.total),
        subtotal_minor=minor(order.subtotal),
        tax_minor=minor(order.tax),
        total_minor=minor(order.total),
        status=order.status,
        items=[_order_item_response(item) for item in order.items],
        created_at=_iso(order.created_at) or "",
    )


class AdminService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.sessions = ShoppingRepository(db)
        self.trolleys = TrolleyRepository(db)
        self.users = UserRepository(db)
        self.scans = ScanEventRepository(db)

    # -- overview stats ----------------------------------------------------

    def stats(self) -> AdminStatsResponse:
        now = datetime.now(timezone.utc)
        day_start = datetime.combine(now.date(), time.min, tzinfo=timezone.utc)
        week_start = day_start - timedelta(days=6)

        trolley_rows = self.db.execute(
            select(Trolley.status, func.count()).group_by(Trolley.status)
        ).all()
        trolley_counts = {status: count for status, count in trolley_rows}

        active_sessions = self.db.scalar(
            select(func.count()).select_from(ShoppingSession).where(ShoppingSession.status == "ACTIVE")
        ) or 0
        customers_shopping = self.db.scalar(
            select(func.count(func.distinct(ShoppingSession.customer_id))).where(
                ShoppingSession.status == "ACTIVE", ShoppingSession.customer_id.isnot(None)
            )
        ) or 0

        orders_today = self.db.scalar(
            select(func.count()).select_from(Order).where(Order.created_at >= day_start)
        ) or 0
        revenue_today = self.db.scalar(
            select(func.coalesce(func.sum(Order.total), 0)).where(Order.created_at >= day_start)
        ) or Decimal("0")

        week_orders = list(
            self.db.scalars(
                select(Order).where(Order.created_at >= week_start)
            ).all()
        )
        by_day: dict[str, tuple[int, Decimal]] = {}
        for order in week_orders:
            key = order.created_at.date().isoformat()
            count, total = by_day.get(key, (0, Decimal("0")))
            by_day[key] = (count + 1, total + order.total)
        revenue_7d = [
            RevenueDay(
                date=(week_start + timedelta(days=i)).date().isoformat(),
                revenue_minor=minor(by_day.get((week_start + timedelta(days=i)).date().isoformat(), (0, Decimal("0")))[1]),
                orders=by_day.get((week_start + timedelta(days=i)).date().isoformat(), (0, Decimal("0")))[0],
            )
            for i in range(7)
        ]

        low_stock = self.db.scalar(
            select(func.count()).select_from(Inventory).where(
                Inventory.available_quantity <= Inventory.reorder_level
            )
        ) or 0

        top_rows = self.db.execute(
            select(OrderItem.product_name_snapshot, func.sum(OrderItem.quantity))
            .join(Order, OrderItem.order_id == Order.id)
            .where(Order.created_at >= week_start)
            .group_by(OrderItem.product_name_snapshot)
            .order_by(func.sum(OrderItem.quantity).desc())
            .limit(5)
        ).all()

        return AdminStatsResponse(
            trolleys_total=sum(trolley_counts.values()),
            trolleys_in_use=trolley_counts.get("IN_USE", 0),
            trolleys_available=trolley_counts.get("AVAILABLE", 0),
            trolleys_offline=trolley_counts.get("OFFLINE", 0),
            trolleys_maintenance=trolley_counts.get("MAINTENANCE", 0),
            active_sessions=active_sessions,
            customers_shopping=customers_shopping,
            orders_today=orders_today,
            revenue_today_minor=minor(revenue_today),
            revenue_last_7_days=revenue_7d,
            low_stock_items=low_stock,
            top_products=[TopProduct(name=name, quantity=int(qty or 0)) for name, qty in top_rows],
        )

    # -- trolleys ------------------------------------------------------------

    def list_trolleys(self, *, store_id: uuid.UUID | None = None, page: int = 1, size: int = 20) -> Page[AdminTrolleyResponse]:
        items, total = self.trolleys.list(store_id=store_id, page=page, size=size)
        # Enrich with active sessions (single store scale — fine in memory).
        active = {s.trolley_id: s for s in self.sessions.list_active_sessions()}
        return Page(
            content=[
                _trolley_response(trolley, active.get(trolley.id)) for trolley in items
            ],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def _get_trolley_or_404(self, trolley_id: uuid.UUID) -> Trolley:
        trolley = self.db.scalar(
            select(Trolley).options(selectinload(Trolley.store)).where(Trolley.id == trolley_id)
        )
        if trolley is None:
            raise APIException(status_code=404, code="TROLLEY_NOT_FOUND", message="Trolley not found")
        return trolley

    @staticmethod
    def _validate_status(status: str | None) -> None:
        if status is not None and status not in TROLLEY_STATUSES:
            raise APIException(status_code=422, code="INVALID_STATUS", message="Invalid trolley status")

    def create_trolley(self, req: TrolleyRequest) -> TrolleyResponse:
        store = self.db.get(Store, req.store_id)
        if store is None or store.status != "ACTIVE":
            raise APIException(status_code=404, code="STORE_NOT_FOUND", message="Store not found")
        self._validate_status(req.status)
        trolley = Trolley(
            trolley_code=req.trolley_code.strip().upper(),
            store_id=req.store_id,
            status=req.status or "AVAILABLE",
            hardware_identifier=req.hardware_identifier,
        )
        self.db.add(trolley)
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise APIException(status_code=409, code="TROLLEY_CODE_EXISTS", message="Trolley code already exists in this store")
        self.db.refresh(trolley)
        return _plain_trolley_response(trolley)

    def update_trolley(self, trolley_id: uuid.UUID, req: TrolleyUpdateRequest) -> TrolleyResponse:
        trolley = self._get_trolley_or_404(trolley_id)
        self._validate_status(req.status)
        status_changed = req.status is not None and req.status != trolley.status
        if req.status is not None:
            trolley.status = req.status
        if req.hardware_identifier is not None:
            trolley.hardware_identifier = req.hardware_identifier
        self.db.commit()
        self.db.refresh(trolley)
        if status_changed:
            ws_manager.emit_admin(
                "trolley_status_changed",
                {"trolleyId": str(trolley.id), "trolleyCode": trolley.trolley_code, "status": trolley.status},
            )
        return _plain_trolley_response(trolley)

    def update_trolley_position(self, trolley_id: uuid.UUID, req: TrolleyPositionRequest) -> TrolleyResponse:
        trolley = self._get_trolley_or_404(trolley_id)
        trolley.position_x = req.x
        trolley.position_y = req.y
        trolley.position_z = req.z
        trolley.heading = req.heading
        trolley.movement_status = req.movement_status
        trolley.position_updated_at = datetime.now(timezone.utc)
        trolley.last_seen_at = trolley.position_updated_at
        self.db.commit()
        self.db.refresh(trolley)
        ws_manager.emit_admin(
            "trolley_position",
            {
                "trolleyId": str(trolley.id),
                "trolleyCode": trolley.trolley_code,
                "x": req.x,
                "y": req.y,
                "z": req.z,
                "heading": req.heading,
                "movementStatus": req.movement_status,
            },
        )
        return _plain_trolley_response(trolley)

    # -- live monitoring -------------------------------------------------------

    @staticmethod
    def _online(trolley: Trolley, session: ShoppingSession | None) -> bool:
        """Online = live realtime socket, or device seen within 2 minutes."""
        if session is not None and ws_manager.has_connections(str(session.id)):
            return True
        last_seen = trolley.last_seen_at
        if last_seen is None:
            return False
        if last_seen.tzinfo is None:
            last_seen = last_seen.replace(tzinfo=timezone.utc)
        return datetime.now(timezone.utc) - last_seen < timedelta(minutes=2)

    def monitoring(self, trolley_id: uuid.UUID) -> AdminMonitoringResponse:
        trolley = self._get_trolley_or_404(trolley_id)
        active = self.sessions.get_active_for_trolley(trolley_id)
        # Re-load with full cart/product eager-loading for accurate totals.
        session = self.sessions.get_session(active.id) if active is not None else None

        cart_response = None
        if session is not None and session.cart is not None:
            cart_response = _cart_response(session.cart)

        scan_session_id = session.id if session is not None else None
        scans = self.scans.list_recent(session_id=scan_session_id, trolley_id=trolley_id, limit=50)
        recent_scans = [
            AdminScanEventResponse(
                id=str(event.id),
                barcode=event.barcode,
                status=event.status,
                product_name=event.product.product_name if event.product else None,
                product_barcode=event.product.barcode if event.product else None,
                created_at=_iso(event.created_at) or "",
            )
            for event in scans
        ]

        return AdminMonitoringResponse(
            trolley=_trolley_response(trolley, session),
            session=_session_info(session) if session is not None else None,
            cart=cart_response,
            recent_scans=recent_scans,
            online=self._online(trolley, session),
        )

    # -- orders ---------------------------------------------------------------

    def list_orders(self, *, page: int = 1, size: int = 20) -> Page[AdminOrderResponse]:
        items, total = self.sessions.list_orders(page=page, size=size)
        return Page(
            content=[_admin_order_response(order) for order in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def get_order(self, order_id: uuid.UUID) -> AdminOrderResponse:
        order = self.db.scalar(
            select(Order)
            .options(
                selectinload(Order.items),
                selectinload(Order.store),
                selectinload(Order.customer),
                selectinload(Order.session).selectinload(ShoppingSession.trolley),
            )
            .where(Order.id == order_id)
        )
        if order is None:
            raise APIException(status_code=404, code="ORDER_NOT_FOUND", message="Order not found")
        return _admin_order_response(order)

    # -- customers ------------------------------------------------------------

    def list_customers(self, *, page: int = 1, size: int = 20) -> Page[AdminCustomerResponse]:
        customer_filter = User.roles.any(Role.name == "CUSTOMER")
        total = self.db.scalar(
            select(func.count()).select_from(User).where(customer_filter)
        ) or 0
        users = list(
            self.db.scalars(
                select(User)
                .options(selectinload(User.roles))
                .where(customer_filter)
                .order_by(User.created_at.desc())
                .offset((page - 1) * size)
                .limit(size)
            ).all()
        )

        stats_rows = self.db.execute(
            select(
                Order.customer_id,
                func.count(),
                func.coalesce(func.sum(Order.total), 0),
                func.max(Order.created_at),
            )
            .where(Order.customer_id.isnot(None))
            .group_by(Order.customer_id)
        ).all()
        stats_by_customer = {cid: (count, total_amt, last_at) for cid, count, total_amt, last_at in stats_rows}

        content = []
        for user in users:
            count, spent, last_at = stats_by_customer.get(user.id, (0, Decimal("0"), None))
            content.append(
                AdminCustomerResponse(
                    id=str(user.id),
                    name=user.name,
                    email=user.email,
                    phone_masked=_mask_phone(user.phone),
                    account_status=user.account_status,
                    roles=sorted(role.name for role in user.roles),
                    orders_count=int(count),
                    total_spent_minor=minor(spent),
                    last_order_at=_iso(last_at),
                    created_at=_iso(user.created_at),
                )
            )
        return Page(
            content=content,
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )
