import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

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
