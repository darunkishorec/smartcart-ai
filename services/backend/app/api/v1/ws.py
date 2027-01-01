import asyncio
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import APIException
from app.core.security import decode_access_token
from app.models.payment import PaymentSession
from app.models.user import User
from app.services.payment import PaymentService
from app.services.shopping import hash_token
from app.websocket.manager import manager

router = APIRouter(tags=["payments-ws"])

HEARTBEAT_SECONDS = 20


def _channel(payment_session_id: uuid.UUID) -> str:
    return f"payment:{payment_session_id}"


def _snapshot(payment: PaymentSession) -> dict:
    order = payment.order
    return {
        "type": "connection.ready",
        "paymentSessionId": str(payment.id),
        "status": payment.status,
        "orderStatus": order.status if order else None,
        "orderNumber": order.order_number if order else None,
        "storeName": payment.store.store_name if payment.store else None,
        "expiresAt": payment.expires_at.isoformat() if payment.expires_at else None,
        "at": datetime.now(timezone.utc).isoformat(),
    }


async def _heartbeat(websocket: WebSocket) -> None:
    try:
        while True:
            await asyncio.sleep(HEARTBEAT_SECONDS)
            await websocket.send_json({"type": "ping", "at": datetime.now(timezone.utc).isoformat()})
    except Exception:
        pass


async def _serve(websocket: WebSocket, channel: str, snapshot: dict) -> None:
    await manager.connect(channel, websocket)
    await manager.send(websocket, snapshot)
    heartbeat = asyncio.create_task(_heartbeat(websocket))
    try:
        while True:
            # Client messages are optional (pong, client events later).
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        pass
    finally:
        heartbeat.cancel()
        await manager.disconnect(channel, websocket)


@router.websocket("/payments/ws/{payment_session_id}")
async def customer_payment_ws(
    websocket: WebSocket,
    payment_session_id: uuid.UUID,
    token: str = Query(...),
    db: Session = Depends(get_db),
) -> None:
    """Customer checkout screen channel — JWT-authenticated, owner-checked."""
    try:
        payload = decode_access_token(token)
        user = db.get(User, uuid.UUID(payload["sub"]))
    except (APIException, ValueError):
        await websocket.close(code=4401)
        return
    if user is None or user.account_status != "ACTIVE":
        await websocket.close(code=4401)
        return

    payment = db.get(PaymentSession, payment_session_id)
    if payment is None or (payment.customer_id is not None and payment.customer_id != user.id):
        await websocket.close(code=4403)
        return

    service = PaymentService(db)
    service._expire_if_needed(payment)
    db.refresh(payment)
    await _serve(websocket, _channel(payment.id), _snapshot(payment))


@router.websocket("/payments/ws/viewer")
async def viewer_payment_ws(
    websocket: WebSocket,
    token: str = Query(...),
    db: Session = Depends(get_db),
) -> None:
    """SmartCart Pay device channel — viewer token is the credential."""
    payment = db.scalar(
        select(PaymentSession).where(
            PaymentSession.viewer_token_hash == hash_token(token)
        )
    )
    if payment is None:
        await websocket.close(code=4401)
        return

    service = PaymentService(db)
    service._expire_if_needed(payment)
    db.refresh(payment)
    await _serve(websocket, _channel(payment.id), _snapshot(payment))
