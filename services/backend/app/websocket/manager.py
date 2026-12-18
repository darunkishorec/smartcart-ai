from __future__ import annotations

from collections import defaultdict, deque
from typing import Any

from fastapi import WebSocket


class ConnectionManager:
    """In-memory realtime fan-out for shopping sessions.

    Connections are keyed by shopping session id. Events are queued per
    session so synchronous service code can emit without awaiting; the
    websocket endpoint drains the queue on each poll interval.
    """

    def __init__(self) -> None:
        self._connections: dict[str, set[WebSocket]] = defaultdict(set)
        self._events: dict[str, deque[dict[str, Any]]] = defaultdict(lambda: deque(maxlen=200))

    async def connect(self, session_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections[session_id].add(websocket)

    def disconnect(self, session_id: str, websocket: WebSocket) -> None:
        self._connections[session_id].discard(websocket)
        if not self._connections[session_id]:
            self._connections.pop(session_id, None)

    def emit(self, session_id: str, event: str, data: dict[str, Any] | None = None) -> None:
        self._events[session_id].append(
            {"event": event, "sessionId": session_id, "data": data or {}, "timestamp": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat()}
        )

    def drain(self, session_id: str) -> list[dict[str, Any]]:
        queue = self._events.get(session_id)
        if not queue:
            return []
        events = list(queue)
        queue.clear()
        return events


ws_manager = ConnectionManager()
