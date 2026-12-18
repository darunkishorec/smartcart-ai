import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.scan import ScanEvent


class ScanEventRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_event_id(self, event_id: str) -> ScanEvent | None:
        return self.db.scalar(select(ScanEvent).where(ScanEvent.event_id == event_id))

    def get(self, scan_event_id: uuid.UUID) -> ScanEvent | None:
        return self.db.get(ScanEvent, scan_event_id)

    def create(self, event: ScanEvent) -> ScanEvent:
        self.db.add(event)
        self.db.flush()
        return event

    def list_recent(
        self,
        *,
        session_id: uuid.UUID | None = None,
        trolley_id: uuid.UUID | None = None,
        limit: int = 50,
    ) -> list[ScanEvent]:
        query = select(ScanEvent).options(selectinload(ScanEvent.product))
        if session_id is not None:
            query = query.where(ScanEvent.shopping_session_id == session_id)
        if trolley_id is not None:
            query = query.where(ScanEvent.trolley_id == trolley_id)
        query = query.order_by(ScanEvent.created_at.desc()).limit(limit)
        return list(self.db.scalars(query).all())
