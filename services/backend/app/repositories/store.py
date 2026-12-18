from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.store import Store


class StoreRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, store_id: uuid.UUID) -> Store | None:
        return self.db.get(Store, store_id)

    def list(self, *, page: int = 1, size: int = 20) -> tuple[list[Store], int]:
        total = self.db.scalar(select(func.count()).select_from(Store)) or 0
        stmt = select(Store).order_by(Store.store_name.asc()).offset((page - 1) * size).limit(size)
        return list(self.db.scalars(stmt).all()), total
