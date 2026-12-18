from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.inventory import Inventory, InventoryAdjustment


class InventoryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _base_stmt(self):
        return select(Inventory).options(selectinload(Inventory.product), selectinload(Inventory.store))

    def get(self, inventory_id: uuid.UUID) -> Inventory | None:
        return self.db.scalar(self._base_stmt().where(Inventory.id == inventory_id))

    def get_by_store_product(self, store_id: uuid.UUID, product_id: uuid.UUID) -> Inventory | None:
        return self.db.scalar(
            self._base_stmt().where(Inventory.store_id == store_id, Inventory.product_id == product_id)
        )

    def list(
        self,
        *,
        store_id: uuid.UUID | None = None,
        product_id: uuid.UUID | None = None,
        low_stock_only: bool = False,
        page: int = 1,
        size: int = 20,
    ) -> tuple[list[Inventory], int]:
        filters = []
        if store_id:
            filters.append(Inventory.store_id == store_id)
        if product_id:
            filters.append(Inventory.product_id == product_id)
        if low_stock_only:
            filters.append(Inventory.available_quantity <= Inventory.reorder_level)

        count_stmt = select(func.count()).select_from(Inventory).where(*filters)
        total = self.db.scalar(count_stmt) or 0
        stmt = self._base_stmt().where(*filters).order_by(Inventory.updated_at.desc()).offset((page - 1) * size).limit(size)
        return list(self.db.scalars(stmt).all()), total

    def list_for_store(self, store_id: uuid.UUID) -> list[Inventory]:
        stmt = self._base_stmt().where(Inventory.store_id == store_id).order_by(Inventory.product_id)
        return list(self.db.scalars(stmt).all())

    def create(self, inventory: Inventory) -> Inventory:
        self.db.add(inventory)
        self.db.flush()
        return inventory

    def adjust(self, inventory: Inventory, delta: int, reason: str, created_by: str | None) -> Inventory:
        inventory.available_quantity = max(0, inventory.available_quantity + delta)
        inventory.version = (inventory.version or 0) + 1
        self.db.add(
            InventoryAdjustment(
                inventory_id=inventory.id,
                delta=delta,
                reason=reason,
                created_by=created_by,
            )
        )
        self.db.flush()
        return inventory
