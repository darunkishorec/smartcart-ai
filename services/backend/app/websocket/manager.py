from __future__ import annotations

from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket

#: Queue key for the store-wide admin realtime channel. Session-scoped
#: events are mirrored here so staff clients receive every cart/session
#: event without subscribing per session.
ADMIN_CHANNEL = "__admin__"


class ConnectionManager:
    """In-memory realtime fan-out for shopping sessions.

    Connections are keyed by shopping session id. Events are queued per
    session so synchronous service code can emit without awaiting; the
    websocket endpoint drains the queue on each poll interval.

    Every session event is also mirrored onto the ADMIN_CHANNEL queue,
    which powers the staff-only /ws/admin feed for live monitoring.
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
        payload = {
            "event": event,
            "sessionId": session_id,
            "data": data or {},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        self._events[session_id].append(payload)
        self._events[ADMIN_CHANNEL].append(payload)

    def emit_admin(self, event: str, data: dict[str, Any] | None = None) -> None:
        """Store-wide staff event not tied to a single session socket."""
        self._events[ADMIN_CHANNEL].append(
            {
                "event": event,
                "sessionId": data.get("sessionId") if data else None,
                "data": data or {},
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )

    def has_connections(self, session_id: str) -> bool:
        return bool(self._connections.get(session_id))

    def admin_connection_count(self) -> int:
        return len(self._connections.get(ADMIN_CHANNEL, ()))

    def drain(self, session_id: str) -> list[dict[str, Any]]:
        queue = self._events.get(session_id)
        if not queue:
            return []
        events = list(queue)
        queue.clear()
        return events


ws_manager = ConnectionManager()
