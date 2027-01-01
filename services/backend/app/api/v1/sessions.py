import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiEnvelope
from app.schemas.shopping import (
    AddCartItemRequest,
    CartResponse,
    CheckoutResponse,
    SessionResponse,
    StartSessionRequest,
    UpdateCartItemRequest,
)
from app.services.shopping import ShoppingService

router = APIRouter(prefix="/sessions", tags=["sessions"])
cart_router = APIRouter(tags=["cart"])


@router.post("", response_model=ApiEnvelope[SessionResponse])
def start_session(
    req: StartSessionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[SessionResponse]:
    session = ShoppingService(db).start_session(user, req.trolley_id, req.store_id)
    return ApiEnvelope(data=session, message="Shopping session started")


@router.get("/active", response_model=ApiEnvelope[SessionResponse])
def active_session(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[SessionResponse]:
    return ApiEnvelope(data=ShoppingService(db).active_session(user))


@router.get("/{session_id}", response_model=ApiEnvelope[SessionResponse])
def get_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[SessionResponse]:
    return ApiEnvelope(data=ShoppingService(db).get_session(session_id, user))


@router.post("/{session_id}/end", response_model=ApiEnvelope[SessionResponse])
def end_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[SessionResponse]:
    return ApiEnvelope(data=ShoppingService(db).end_session(session_id, user), message="Session ended")


@router.get("/{session_id}/cart", response_model=ApiEnvelope[CartResponse])
def get_cart(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[CartResponse]:
    return ApiEnvelope(data=ShoppingService(db).get_cart(session_id, user))


@router.post("/{session_id}/cart/items", response_model=ApiEnvelope[CartResponse])
def add_cart_item(
    session_id: uuid.UUID,
    req: AddCartItemRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[CartResponse]:
    cart = ShoppingService(db).add_item(session_id, user, req.product_id, req.quantity)
    return ApiEnvelope(data=cart, message="Item added to cart")


@router.post("/{session_id}/checkout", response_model=ApiEnvelope[CheckoutResponse])
def checkout(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[CheckoutResponse]:
    result = ShoppingService(db).checkout(session_id, user)
    return ApiEnvelope(data=result, message="Checkout created — scan the QR with SmartCart Pay")


# Cart item mutations addressed by item id (per api-client contract).
@cart_router.put("/cart/items/{item_id}", response_model=ApiEnvelope[CartResponse])
def update_cart_item(
    item_id: uuid.UUID,
    req: UpdateCartItemRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[CartResponse]:
    return ApiEnvelope(data=ShoppingService(db).update_item(item_id, user, req.quantity))


@cart_router.delete("/cart/items/{item_id}", response_model=ApiEnvelope[CartResponse])
def remove_cart_item(
    item_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApiEnvelope[CartResponse]:
    return ApiEnvelope(data=ShoppingService(db).remove_item(item_id, user))
