import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.rate_limit import rate_limit
from app.models.user import User
from app.schemas.common import ApiEnvelope
from app.schemas.invoice import InvoiceResponse
from app.schemas.payment import (
    CustomerPaymentStatusResponse,
    OutcomeRequest,
    PairedCheckoutResponse,
    PairRequest,
    PaymentStatusResponse,
)
from app.services.invoice import InvoiceService
from app.services.payment import PaymentService
from app.websocket.manager import manager

router = APIRouter(prefix="/payments", tags=["payments"])


def _channel(payment_session_id: uuid.UUID) -> str:
    return f"payment:{payment_session_id}"


def _broadcast_event(payment, event_type: str, **extra) -> dict:
    order = payment.order
    return {
        "type": event_type,
        "paymentSessionId": str(payment.id),
        "status": payment.status,
        "orderStatus": order.status if order else None,
        "orderNumber": order.order_number if order else None,
        "storeName": payment.store.store_name if payment.store else None,
        "at": datetime.now(timezone.utc).isoformat(),
        **extra,
    }


@router.post("/pair", response_model=ApiEnvelope[PairedCheckoutResponse])
async def pair_checkout(
    req: PairRequest,
    db: Session = Depends(get_db),
    _rl: None = rate_limit("payments.pair", limit=30, window_seconds=60),
) -> ApiEnvelope[PairedCheckoutResponse]:
    """Mobile pairing — the QR token is the credential; no user auth required."""
    service = PaymentService(db)
    result = service.pair(req.token, req.device_label)
    payment = service._load_with_order(result.payment_session_id)
    await manager.broadcast(
        _channel(payment.id), _broadcast_event(payment, "payment.paired")
    )
    return ApiEnvelope(data=result, message="Checkout paired")


@router.post("/viewer/{viewer_token}/outcome", response_model=ApiEnvelope[PaymentStatusResponse])
async def payment_outcome(
    viewer_token: str,
    req: OutcomeRequest,
    db: Session = Depends(get_db),
    _rl: None = rate_limit("payments.outcome", limit=30, window_seconds=60),
) -> ApiEnvelope[PaymentStatusResponse]:
    """SIMULATED payment outcome from the paired device.

    Phase 04 demo path — Phase 05 replaces client-claimed outcomes with
    provider-verified callbacks before any real money moves.
    """
    service = PaymentService(db)
    payment, event_type, txn = service.complete_by_viewer(
        viewer_token, req.result.upper(), req.reason
    )
    extra = {}
    if txn is not None:
        extra = {
            "txnRef": txn.txn_ref,
            "upiTxnId": txn.upi_txn_id,
            "amountMinor": txn.amount_minor,
            "method": txn.method,
        }
    await manager.broadcast(_channel(payment.id), _broadcast_event(payment, event_type, **extra))
    return ApiEnvelope(data=service.describe(payment))


@router.get("/viewer/{viewer_token}", response_model=ApiEnvelope[PaymentStatusResponse])
def viewer_status(
    viewer_token: str,
    db: Session = Depends(get_db),
) -> ApiEnvelope[PaymentStatusResponse]:
    """Status polling fallback for the paired mobile device."""
    return ApiEnvelope(data=PaymentService(db).viewer_status(viewer_token))


@router.get("/viewer/{viewer_token}/invoice", response_model=ApiEnvelope[InvoiceResponse])
def viewer_invoice(
    viewer_token: str,
    db: Session = Depends(get_db),
) -> ApiEnvelope[InvoiceResponse]:
    """GST invoice for the paired device — issued only after successful payment."""
    invoice = InvoiceService(db).for_viewer_token(viewer_token)
    return ApiEnvelope(data=InvoiceService(db).to_response(invoice))


@router.get("/{payment_session_id}/invoice", response_model=ApiEnvelope[InvoiceResponse])
def customer_invoice(
    payment_session_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[InvoiceResponse]:
    """GST invoice for the customer who owns the checkout."""
    service = InvoiceService(db)
    invoice = service.for_payment_session(payment_session_id, user)
    return ApiEnvelope(data=service.to_response(invoice))


@router.get("/{payment_session_id}", response_model=ApiEnvelope[CustomerPaymentStatusResponse])
def customer_status(
    payment_session_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[CustomerPaymentStatusResponse]:
    """Status + QR payload for the customer who owns the checkout."""
    return ApiEnvelope(
        data=PaymentService(db).customer_status(payment_session_id, user)
    )
