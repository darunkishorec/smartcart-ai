from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.store import Store, Trolley


class StoreRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, store_id: uuid.UUID) -> Store | None:
        return self.db.get(Store, store_id)

    def list(self, *, page: int = 1, size: int = 20) -> tuple[list[Store], int]:
        total = self.db.scalar(select(func.count()).select_from(Store)) or 0
        stmt = select(Store).order_by(Store.store_name.asc()).offset((page - 1) * size).limit(size)
        return list(self.db.scalars(stmt).all()), total

    def list_trolleys(
        self, *, store_id: uuid.UUID | None = None, page: int = 1, size: int = 20
    ) -> tuple[list[Trolley], int]:
        stmt = select(Trolley)
        count_stmt = select(func.count()).select_from(Trolley)
        if store_id is not None:
            stmt = stmt.where(Trolley.store_id == store_id)
            count_stmt = count_stmt.where(Trolley.store_id == store_id)
        total = self.db.scalar(count_stmt) or 0
        stmt = stmt.order_by(Trolley.trolley_code.asc()).offset((page - 1) * size).limit(size)
        return list(self.db.scalars(stmt).all()), total

    def get_trolley(self, trolley_id: uuid.UUID) -> Trolley | None:
        return self.db.get(Trolley, trolley_id)
