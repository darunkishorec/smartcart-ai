import json
from typing import Any

from fastapi import WebSocket


class ConnectionManager:
    """Channel-based WebSocket fan-out.

    Channels are named strings (e.g. ``payment:<uuid>``). Both the
    customer checkout screen and the paired SmartCart Pay device join the
    same channel so every payment event reaches both sides.
    """

    def __init__(self) -> None:
        self._channels: dict[str, set[WebSocket]] = {}

    async def connect(self, channel: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._channels.setdefault(channel, set()).add(websocket)

    async def disconnect(self, channel: str, websocket: WebSocket) -> None:
        members = self._channels.get(channel)
        if members is None:
            return
        members.discard(websocket)
        if not members:
            del self._channels[channel]

    async def send(self, websocket: WebSocket, message: dict[str, Any]) -> bool:
        try:
            await websocket.send_text(json.dumps(message))
            return True
        except Exception:
            return False

    async def broadcast(self, channel: str, message: dict[str, Any]) -> None:
        members = list(self._channels.get(channel, ()))
        dead: list[WebSocket] = []
        for ws in members:
            if not await self.send(ws, message):
                dead.append(ws)
        for ws in dead:
            await self.disconnect(channel, ws)

    async def send_to_channel(self, channel: str, message: dict[str, Any]) -> None:
        await self.broadcast(channel, message)


manager = ConnectionManager()
