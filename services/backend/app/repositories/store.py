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


class TrolleyRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, trolley_id: uuid.UUID) -> Trolley | None:
        return self.db.get(Trolley, trolley_id)

    def get_by_code(self, store_id: uuid.UUID, trolley_code: str) -> Trolley | None:
        return self.db.scalar(
            select(Trolley).where(Trolley.store_id == store_id, Trolley.trolley_code == trolley_code)
        )

    def list(self, *, store_id: uuid.UUID | None = None, page: int = 1, size: int = 20) -> tuple[list[Trolley], int]:
        filters = [Trolley.store_id == store_id] if store_id is not None else []
        total = self.db.scalar(select(func.count()).select_from(Trolley).where(*filters)) or 0
        stmt = (
            select(Trolley)
            .where(*filters)
            .order_by(Trolley.trolley_code.asc())
            .offset((page - 1) * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt).all()), total
