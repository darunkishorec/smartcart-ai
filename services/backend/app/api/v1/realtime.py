import asyncio
import uuid

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.shopping import ShoppingSession
from app.models.user import User
from app.websocket.manager import ws_manager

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

    key = str(session_id)
    await ws_manager.connect(key, websocket)
    try:
        while True:
            for event in ws_manager.drain(key):
                await websocket.send_json(event)
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=0.5)
            except asyncio.TimeoutError:
                continue
    except WebSocketDisconnect:
        pass
    finally:
        ws_manager.disconnect(key, websocket)
