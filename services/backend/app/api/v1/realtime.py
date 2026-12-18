import asyncio
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.shopping import ShoppingSession
from app.models.user import User
from app.websocket.manager import ADMIN_CHANNEL, ws_manager

router = APIRouter(tags=["realtime"])


def _is_staff(user: User) -> bool:
    return any(role.name in {"ADMIN", "STAFF"} for role in user.roles)


@router.websocket("/ws/sessions/{session_id}")
async def session_socket(
    websocket: WebSocket,
    session_id: uuid.UUID,
    token: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> None:
    if not token:
        await websocket.close(code=4401)
        return
    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(payload["sub"])
    except Exception:
        await websocket.close(code=4401)
        return

    user = db.scalar(select(User).options(selectinload(User.roles)).where(User.id == user_id))
    session = db.get(ShoppingSession, session_id)
    if user is None or user.account_status != "ACTIVE" or session is None:
        await websocket.close(code=4403)
        return
    if session.customer_id != user.id and not _is_staff(user):
        await websocket.close(code=4403)
        return

    # A live socket is proof the trolley app is reachable.
    if session.trolley is not None:
        session.trolley.last_seen_at = datetime.now(timezone.utc)
        db.commit()

    key = str(session_id)
    await ws_manager.connect(key, websocket)
    beats = 0
    try:
        while True:
            for event in ws_manager.drain(key):
                await websocket.send_json(event)
            beats += 1
            if beats % 50 == 0:  # ~25s app-level heartbeat keeps the socket alive
                try:
                    await websocket.send_json({"type": "heartbeat", "event": "heartbeat"})
                except Exception:
                    break
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=0.5)
            except asyncio.TimeoutError:
                continue
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        ws_manager.disconnect(key, websocket)


@router.websocket("/ws/admin")
async def admin_socket(
    websocket: WebSocket,
    token: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> None:
    """Store-wide staff feed — mirrors every session event plus admin events."""
    if not token:
        await websocket.close(code=4401)
        return
    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(payload["sub"])
    except Exception:
        await websocket.close(code=4401)
        return

    user = db.scalar(select(User).options(selectinload(User.roles)).where(User.id == user_id))
    if user is None or user.account_status != "ACTIVE" or not _is_staff(user):
        await websocket.close(code=4403)
        return

    await ws_manager.connect(ADMIN_CHANNEL, websocket)
    beats = 0
    try:
        while True:
            for event in ws_manager.drain(ADMIN_CHANNEL):
                await websocket.send_json(event)
            beats += 1
            if beats % 50 == 0:
                try:
                    await websocket.send_json({"type": "heartbeat", "event": "heartbeat"})
                except Exception:
                    break
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=0.5)
            except asyncio.TimeoutError:
                continue
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        ws_manager.disconnect(ADMIN_CHANNEL, websocket)
