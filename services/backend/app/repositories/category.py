from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.catalog import Category, Product


class CategoryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self, *, status: str | None = "ACTIVE", page: int = 1, size: int = 100) -> tuple[list[Category], int]:
        stmt = select(Category)
        count_stmt = select(func.count()).select_from(Category)
        if status:
            stmt = stmt.where(Category.status == status)
            count_stmt = count_stmt.where(Category.status == status)
        total = self.db.scalar(count_stmt) or 0
        stmt = stmt.order_by(Category.sort_order.asc(), Category.name.asc()).offset((page - 1) * size).limit(size)
        return list(self.db.scalars(stmt).all()), total

    def list_active(self) -> list[Category]:
        items, _ = self.list(status="ACTIVE", page=1, size=1000)
        return items

    def get(self, category_id: uuid.UUID) -> Category | None:
        return self.db.scalar(select(Category).where(Category.id == category_id))

    def exists(self, category_id: uuid.UUID) -> bool:
        return self.db.scalar(select(func.count()).select_from(Category).where(Category.id == category_id)) is not None

    def product_count(self, category_id: uuid.UUID) -> int:
        return self.db.scalar(select(func.count()).select_from(Product).where(Product.category_id == category_id)) or 0

    def create(self, category: Category) -> Category:
        self.db.add(category)
        self.db.flush()
        return category

    def update(self, category: Category, data: dict[str, object]) -> Category:
        for key, value in data.items():
            setattr(category, key, value)
        self.db.flush()
        return category

    def delete(self, category: Category) -> None:
        self.db.delete(category)
        self.db.flush()
