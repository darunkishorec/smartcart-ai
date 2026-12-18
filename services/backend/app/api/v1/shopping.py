import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiEnvelope, Page
from app.schemas.order import OrderResponse
from app.schemas.shopping import (
    AddCartItemRequest,
    CartResponse,
    SessionResponse,
    StartSessionRequest,
    UpdateCartItemRequest,
)
from app.services.shopping import ShoppingService

router = APIRouter(tags=["shopping"])


@router.post("/sessions", response_model=ApiEnvelope[SessionResponse])
def start_session(
    req: StartSessionRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[SessionResponse]:
    return ApiEnvelope(data=ShoppingService(db).start_session(user, req), message="Session started")


@router.get("/sessions/active", response_model=ApiEnvelope[SessionResponse])
def active_session(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> ApiEnvelope[SessionResponse]:
    return ApiEnvelope(data=ShoppingService(db).active_session(user), message="Active session retrieved")


@router.get("/sessions/{session_id}", response_model=ApiEnvelope[SessionResponse])
def get_session(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[SessionResponse]:
    return ApiEnvelope(data=ShoppingService(db).get_session(user, session_id), message="Session retrieved")


@router.post("/sessions/{session_id}/end", response_model=ApiEnvelope[SessionResponse])
def end_session(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[SessionResponse]:
    return ApiEnvelope(data=ShoppingService(db).end_session(user, session_id), message="Session ended")


@router.get("/sessions/{session_id}/cart", response_model=ApiEnvelope[CartResponse])
def get_cart(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[CartResponse]:
    return ApiEnvelope(data=ShoppingService(db).get_cart(user, session_id), message="Cart retrieved")


@router.post("/sessions/{session_id}/cart/items", response_model=ApiEnvelope[CartResponse])
def add_cart_item(
    session_id: uuid.UUID,
    req: AddCartItemRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[CartResponse]:
    return ApiEnvelope(data=ShoppingService(db).add_item(user, session_id, req), message="Item added")


@router.put("/cart/items/{item_id}", response_model=ApiEnvelope[CartResponse])
def update_cart_item(
    item_id: uuid.UUID,
    req: UpdateCartItemRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[CartResponse]:
    return ApiEnvelope(data=ShoppingService(db).update_item(user, item_id, req), message="Item updated")


@router.delete("/cart/items/{item_id}", response_model=ApiEnvelope[CartResponse])
def remove_cart_item(
    item_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[CartResponse]:
    return ApiEnvelope(data=ShoppingService(db).remove_item(user, item_id), message="Item removed")


@router.post("/sessions/{session_id}/checkout", response_model=ApiEnvelope[OrderResponse])
def checkout(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[OrderResponse]:
    return ApiEnvelope(data=ShoppingService(db).checkout(user, session_id), message="Checkout completed")


@router.get("/orders", response_model=ApiEnvelope[Page[OrderResponse]])
def list_orders(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[OrderResponse]]:
    return ApiEnvelope(data=ShoppingService(db).list_orders(user, page=page, size=size), message="Orders retrieved")


@router.get("/orders/{order_id}", response_model=ApiEnvelope[OrderResponse])
def get_order(
    order_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[OrderResponse]:
    return ApiEnvelope(data=ShoppingService(db).get_order(user, order_id), message="Order retrieved")
