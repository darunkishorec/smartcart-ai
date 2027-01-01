import secrets
import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.models.order import Order
from app.models.payment import PaymentSession
from app.models.shopping import ShoppingCart, ShoppingSession
from app.models.store import Trolley
from app.models.transaction import PaymentTransaction
from app.models.user import User
from app.schemas.common import Page
from app.schemas.payment import (
    AdminPaymentResponse,
    AdminPaymentSummary,
    CustomerPaymentStatusResponse,
    PairedCheckoutResponse,
    PairedItemResponse,
    PaymentStatusResponse,
    TransactionResponse,
)
from app.services.shopping import _dec, _minor, hash_token

OPEN_STATUSES = ("PENDING", "PAIRED")


def _now() -> datetime:
    return datetime.now(timezone.utc)


class PaymentService:
    def __init__(self, db: Session) -> None:
        self.db = db

    # -- creation (called by checkout) -------------------------------------

    def create_for_order(
        self,
        order: Order,
        token: str,
        qr_payload: str,
        expires_at: datetime,
    ) -> PaymentSession:
        payment = PaymentSession(
            token_hash=hash_token(token),
            order_id=order.id,
            store_id=order.store_id,
            customer_id=order.customer_id,
            status="PENDING",
            qr_payload=qr_payload,
            expires_at=expires_at,
        )
        self.db.add(payment)
        return payment

    # -- helpers ------------------------------------------------------------

    def _load_with_order(self, payment_id: uuid.UUID | None = None, **filters) -> PaymentSession:
        stmt = (
            select(PaymentSession)
            .options(
                selectinload(PaymentSession.order).selectinload(Order.items),
                selectinload(PaymentSession.order).selectinload(Order.store),
                selectinload(PaymentSession.store),
            )
        )
        if payment_id is not None:
            stmt = stmt.where(PaymentSession.id == payment_id)
        else:
            stmt = stmt.where(*filters)
        payment = self.db.scalar(stmt)
        if payment is None:
            raise APIException(404, "PAYMENT_SESSION_NOT_FOUND", "Payment session not found")
        return payment

    def _expire_if_needed(self, payment: PaymentSession) -> None:
        """Lazily expire open sessions past their TTL."""
        if payment.status in OPEN_STATUSES and payment.expires_at <= _now():
            payment.status = "EXPIRED"
            self._sync_shopping_session(payment)
            self.db.commit()

    def _sync_shopping_session(self, payment: PaymentSession) -> None:
        """Keep the shopping session/cart/trolley consistent with the
        payment outcome.

        COMPLETED  → close the shopping session, complete + clear the
                     cart, free the trolley.
        EXPIRED / CANCELLED → reopen a CHECKOUT session to ACTIVE so the
                     customer can retry; void the pending order.
        FAILED / PENDING / PAIRED → untouched (retry still possible).
        """
        order = payment.order
        if order is None or order.shopping_session_id is None:
            return
        session = self.db.get(ShoppingSession, order.shopping_session_id)
        if session is None:
            return
        cart = self.db.scalar(
            select(ShoppingCart).where(ShoppingCart.shopping_session_id == session.id)
        )
        trolley = self.db.get(Trolley, session.trolley_id)

        if payment.status == "COMPLETED":
            session.status = "COMPLETED"
            session.ended_at = _now()
            if cart is not None:
                cart.status = "COMPLETED"
                for item in list(cart.items):
                    self.db.delete(item)
            if trolley is not None and trolley.status == "IN_USE":
                trolley.status = "AVAILABLE"
        elif payment.status in ("EXPIRED", "CANCELLED"):
            if session.status == "CHECKOUT":
                session.status = "ACTIVE"
                if cart is not None and cart.status == "CHECKOUT":
                    cart.status = "ACTIVE"
            if order.status == "PENDING":
                order.status = "VOIDED"

    # -- mobile pairing -------------------------------------------------------

    def pair(self, token: str, device_label: str | None) -> PairedCheckoutResponse:
        payment = self.db.scalar(
            select(PaymentSession)
            .options(
                selectinload(PaymentSession.order).selectinload(Order.items),
                selectinload(PaymentSession.order).selectinload(Order.store),
                selectinload(PaymentSession.store),
            )
            .where(PaymentSession.token_hash == hash_token(token))
        )
        if payment is None:
            raise APIException(404, "INVALID_QR", "This is not a valid SmartCart Pay QR code")

        self._expire_if_needed(payment)

        if payment.status == "EXPIRED":
            raise APIException(410, "QR_EXPIRED", "This checkout QR has expired — ask for a new one")
        if payment.status != "PENDING":
            raise APIException(
                409,
                "SESSION_ALREADY_PAIRED",
                "This checkout is already paired with a device",
            )

        # Single-use claim: first device to present a valid token wins.
        viewer_token = secrets.token_urlsafe(24)
        payment.viewer_token_hash = hash_token(viewer_token)
        payment.status = "PAIRED"
        payment.paired_at = _now()
        payment.device_label = (device_label or "")[:160] or None
        self.db.commit()

        order = payment.order
        return PairedCheckoutResponse(
            payment_session_id=payment.id,
            viewer_token=viewer_token,
            store_name=payment.store.store_name,
            store_id=payment.store_id,
            order_number=order.order_number,
            session_id=order.shopping_session_id,
            expires_at=payment.expires_at,
            currency="INR",
            subtotal=_dec(order.subtotal),
            tax=_dec(order.tax),
            total=_dec(order.total),
            subtotal_minor=_minor(order.subtotal),
            tax_minor=_minor(order.tax),
            total_minor=_minor(order.total),
            status=payment.status,
            items=[
                PairedItemResponse(
                    name=i.product_name_snapshot,
                    quantity=i.quantity,
                    unit_price_minor=_minor(i.unit_price_snapshot),
                    line_total_minor=_minor(i.line_total),
                )
                for i in order.items
            ],
        )

    # -- simulated payment outcome (Phase 05 demo; provider-verified
    #    confirmation replaces client-claimed outcomes before real money)

    OUTCOME_MAP = {
        "SUCCESS": ("COMPLETED", "PAID", "payment.completed"),
        "FAILED": ("FAILED", "PAYMENT_FAILED", "payment.failed"),
        "CANCELLED": ("CANCELLED", None, "payment.cancelled"),
    }

    # States that can never change again. FAILED stays retryable — a new
    # Pay press creates a fresh transaction attempt on the same session.
    TERMINAL_STATUSES = ("COMPLETED", "CANCELLED", "EXPIRED")

    @staticmethod
    def _txn_ref() -> str:
        return f"SCP-{secrets.token_hex(3).upper()}-{int(_now().timestamp()) % 100000:05d}"

    @staticmethod
    def _upi_txn_id() -> str:
        return str(secrets.randbelow(10**12)).zfill(12)

    def _record_attempt(
        self, payment: PaymentSession, succeeded: bool, reason: str | None
    ) -> PaymentTransaction:
        order = payment.order
        txn = PaymentTransaction(
            payment_session_id=payment.id,
            order_id=order.id if order else None,
            txn_ref=self._txn_ref(),
            upi_txn_id=self._upi_txn_id(),
            method="UPI",
            status="SUCCESS" if succeeded else "FAILED",
            amount_minor=_minor(order.total) if order else 0,
            tax_minor=_minor(order.tax) if order else 0,
            currency="INR",
            failure_reason=None if succeeded else (reason or "Payment failed")[:300],
            completed_at=_now(),
        )
        self.db.add(txn)
        return txn

    def _latest_transaction(self, payment: PaymentSession) -> PaymentTransaction | None:
        return self.db.scalar(
            select(PaymentTransaction)
            .where(PaymentTransaction.payment_session_id == payment.id)
            .order_by(PaymentTransaction.created_at.desc())
            .limit(1)
        )

    def complete_by_viewer(
        self, viewer_token: str, result: str, reason: str | None = None
    ) -> tuple[PaymentSession, str, PaymentTransaction | None]:
        """Record a payment outcome presented by the paired device.

        SIMULATED: trusts the paired device's claim so the WebSocket flow
        can be exercised end-to-end. COMPLETED/CANCELLED/EXPIRED are
        immutable; FAILED may be retried (each attempt = new transaction).
        """
        if result not in self.OUTCOME_MAP:
            raise APIException(400, "INVALID_OUTCOME", "result must be SUCCESS, FAILED or CANCELLED")

        payment = self.db.scalar(
            select(PaymentSession)
            .options(
                selectinload(PaymentSession.order),
                selectinload(PaymentSession.store),
            )
            .where(PaymentSession.viewer_token_hash == hash_token(viewer_token))
        )
        if payment is None:
            raise APIException(404, "INVALID_VIEWER_TOKEN", "Unknown payment session")

        self._expire_if_needed(payment)
        if payment.status in self.TERMINAL_STATUSES:
            # Idempotent: terminal states never change (no double-charge).
            return payment, "payment.status", self._latest_transaction(payment)

        payment_status, order_status, event_type = self.OUTCOME_MAP[result]
        txn = None
        if result in ("SUCCESS", "FAILED"):
            txn = self._record_attempt(payment, result == "SUCCESS", reason)
        payment.status = payment_status
        payment.completed_at = _now()
        if order_status and payment.order is not None:
            payment.order.status = order_status
        self._sync_shopping_session(payment)
        self.db.commit()
        return payment, event_type, txn

    # -- admin monitoring -----------------------------------------------------

    def admin_list_transactions(
        self,
        *,
        status: str | None = None,
        store_id: uuid.UUID | None = None,
        page: int = 1,
        size: int = 20,
    ) -> Page[AdminPaymentResponse]:
        stmt = (
            select(PaymentTransaction)
            .options(
                selectinload(PaymentTransaction.payment_session).selectinload(PaymentSession.order),
                selectinload(PaymentTransaction.payment_session).selectinload(PaymentSession.store),
            )
            .order_by(PaymentTransaction.created_at.desc())
        )
        if status:
            stmt = stmt.where(PaymentTransaction.status == status.upper())
        if store_id is not None:
            stmt = stmt.join(
                PaymentSession, PaymentTransaction.payment_session_id == PaymentSession.id
            ).where(PaymentSession.store_id == store_id)

        count_stmt = select(func.count()).select_from(PaymentTransaction)
        if store_id is not None:
            count_stmt = count_stmt.join(
                PaymentSession, PaymentTransaction.payment_session_id == PaymentSession.id
            ).where(PaymentSession.store_id == store_id)
        total = self.db.scalar(count_stmt) or 0

        rows = self.db.scalars(stmt.offset((page - 1) * size).limit(size)).all()
        content = []
        for t in rows:
            ps = t.payment_session
            order = ps.order if ps else None
            content.append(
                AdminPaymentResponse(
                    id=t.id,
                    txn_ref=t.txn_ref,
                    upi_txn_id=t.upi_txn_id,
                    method=t.method,
                    status=t.status,
                    amount_minor=t.amount_minor,
                    tax_minor=t.tax_minor,
                    currency=t.currency,
                    failure_reason=t.failure_reason,
                    order_number=order.order_number if order else None,
                    order_status=order.status if order else None,
                    store_id=ps.store_id if ps else None,
                    store_name=ps.store.store_name if ps and ps.store else None,
                    session_status=ps.status if ps else None,
                    device_label=ps.device_label if ps else None,
                    created_at=t.created_at,
                    completed_at=t.completed_at,
                )
            )
        return Page(
            content=content,
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def admin_summary(self) -> AdminPaymentSummary:
        txn_total, txn_ok, txn_fail, revenue = self.db.execute(
            select(
                func.count(PaymentTransaction.id),
                func.count(PaymentTransaction.id).filter(PaymentTransaction.status == "SUCCESS"),
                func.count(PaymentTransaction.id).filter(PaymentTransaction.status == "FAILED"),
                func.coalesce(
                    func.sum(PaymentTransaction.amount_minor).filter(
                        PaymentTransaction.status == "SUCCESS"
                    ),
                    0,
                ),
            )
        ).one()

        today_start = _now().replace(hour=0, minute=0, second=0, microsecond=0)
        revenue_today = self.db.scalar(
            select(func.coalesce(func.sum(PaymentTransaction.amount_minor), 0)).where(
                PaymentTransaction.status == "SUCCESS",
                PaymentTransaction.completed_at >= today_start,
            )
        ) or 0

        session_counts = dict(
            self.db.execute(
                select(PaymentSession.status, func.count()).group_by(PaymentSession.status)
            ).all()
        )
        attempted = txn_ok + txn_fail
        return AdminPaymentSummary(
            total_transactions=txn_total or 0,
            successful=txn_ok or 0,
            failed=txn_fail or 0,
            cancelled_sessions=session_counts.get("CANCELLED", 0),
            pending_sessions=session_counts.get("PENDING", 0) + session_counts.get("PAIRED", 0),
            revenue_minor=int(revenue or 0),
            revenue_today_minor=int(revenue_today or 0),
            success_rate=round((txn_ok or 0) / attempted * 100, 1) if attempted else 0.0,
        )

    # -- status ---------------------------------------------------------------

    def describe(self, payment: PaymentSession) -> PaymentStatusResponse:
        return self._status_response(payment)

    @staticmethod
    def _txn_schema(txn: PaymentTransaction | None) -> TransactionResponse | None:
        if txn is None:
            return None
        return TransactionResponse(
            id=txn.id,
            txn_ref=txn.txn_ref,
            upi_txn_id=txn.upi_txn_id,
            method=txn.method,
            status=txn.status,
            amount_minor=txn.amount_minor,
            tax_minor=txn.tax_minor,
            currency=txn.currency,
            failure_reason=txn.failure_reason,
            created_at=txn.created_at,
            completed_at=txn.completed_at,
        )

    def _status_response(self, payment: PaymentSession) -> PaymentStatusResponse:
        order = payment.order
        return PaymentStatusResponse(
            payment_session_id=payment.id,
            status=payment.status,
            order_status=order.status if order else None,
            order_number=order.order_number if order else None,
            store_name=payment.store.store_name if payment.store else None,
            total_minor=_minor(order.total) if order else None,
            currency="INR",
            paired_at=payment.paired_at,
            expires_at=payment.expires_at,
            completed_at=payment.completed_at,
            transaction=self._txn_schema(self._latest_transaction(payment)),
        )

    def viewer_status(self, viewer_token: str) -> PaymentStatusResponse:
        payment = self.db.scalar(
            select(PaymentSession).where(
                PaymentSession.viewer_token_hash == hash_token(viewer_token)
            )
        )
        if payment is None:
            raise APIException(404, "INVALID_VIEWER_TOKEN", "Unknown payment session")
        self._expire_if_needed(payment)
        return self._status_response(payment)

    def customer_status(self, payment_id: uuid.UUID, user: User) -> CustomerPaymentStatusResponse:
        payment = self._load_with_order(payment_id)
        if payment.customer_id is not None and payment.customer_id != user.id:
            is_admin = any(r.name == "ADMIN" for r in user.roles)
            if not is_admin:
                raise APIException(403, "FORBIDDEN", "Payment session belongs to another customer")
        self._expire_if_needed(payment)
        base = self._status_response(payment).model_dump(by_alias=True)
        return CustomerPaymentStatusResponse(
            **base,
            qr_payload=payment.qr_payload,
        )
