import secrets
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.models.order import Order
from app.models.payment import PaymentSession
from app.models.user import User
from app.schemas.payment import (
    CustomerPaymentStatusResponse,
    PairedCheckoutResponse,
    PairedItemResponse,
    PaymentStatusResponse,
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
            self.db.commit()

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

    # -- simulated payment outcome (Phase 04 demo; Phase 05 replaces with
    #    provider-verified confirmation) ------------------------------------

    OUTCOME_MAP = {
        "SUCCESS": ("COMPLETED", "PAID", "payment.completed"),
        "FAILED": ("FAILED", "PAYMENT_FAILED", "payment.failed"),
        "CANCELLED": ("CANCELLED", None, "payment.cancelled"),
    }

    def complete_by_viewer(
        self, viewer_token: str, result: str, reason: str | None = None
    ) -> tuple[PaymentSession, str]:
        """Record a payment outcome presented by the paired device.

        SIMULATED until the payment-provider phase: this endpoint trusts
        the paired device's claim. It exists so the WebSocket flow can be
        exercised end-to-end; Phase 05 will gate PAID transitions on
        provider-verified callbacks instead.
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
        if payment.status in ("COMPLETED", "FAILED", "CANCELLED"):
            # Idempotent: terminal states never change.
            return payment, "payment.status"
        if payment.status == "EXPIRED":
            raise APIException(410, "QR_EXPIRED", "This checkout QR has expired")

        payment_status, order_status, event_type = self.OUTCOME_MAP[result]
        payment.status = payment_status
        payment.completed_at = _now()
        if order_status and payment.order is not None:
            payment.order.status = order_status
        self.db.commit()
        return payment, event_type

    # -- status ---------------------------------------------------------------

    def describe(self, payment: PaymentSession) -> PaymentStatusResponse:
        return self._status_response(payment)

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
