import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiEnvelope
from app.schemas.payment import (
    CustomerPaymentStatusResponse,
    PairedCheckoutResponse,
    PairRequest,
    PaymentStatusResponse,
)
from app.services.payment import PaymentService

router = APIRouter(prefix="/payments", tags=["payments"])


@router.post("/pair", response_model=ApiEnvelope[PairedCheckoutResponse])
def pair_checkout(
    req: PairRequest,
    db: Session = Depends(get_db),
) -> ApiEnvelope[PairedCheckoutResponse]:
    """Mobile pairing — the QR token is the credential; no user auth required."""
    result = PaymentService(db).pair(req.token, req.device_label)
    return ApiEnvelope(data=result, message="Checkout paired")


@router.get("/viewer/{viewer_token}", response_model=ApiEnvelope[PaymentStatusResponse])
def viewer_status(
    viewer_token: str,
    db: Session = Depends(get_db),
) -> ApiEnvelope[PaymentStatusResponse]:
    """Status polling for the paired mobile device (viewer token is the credential)."""
    return ApiEnvelope(data=PaymentService(db).viewer_status(viewer_token))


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
