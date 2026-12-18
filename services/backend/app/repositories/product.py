from __future__ import annotations

import uuid

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.catalog import Product

SORT_FIELDS = {
    "productname": Product.product_name,
    "product_name": Product.product_name,
    "name": Product.product_name,
    "price": Product.price,
    "createdat": Product.created_at,
    "created_at": Product.created_at,
    "sku": Product.sku,
}


class ProductRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _filters(
        self,
        *,
        q: str | None = None,
        category_id: uuid.UUID | None = None,
        status: str | None = None,
        barcode: str | None = None,
    ) -> list[object]:
        filters: list[object] = []
        if status:
            filters.append(Product.status == status)
        if category_id:
            filters.append(Product.category_id == category_id)
        if barcode:
            filters.append(Product.barcode == barcode)
        if q:
            pattern = f"%{q.strip()}%"
            filters.append(
                or_(
                    Product.product_name.ilike(pattern),
                    Product.sku.ilike(pattern),
                    Product.barcode.ilike(pattern),
                    Product.brand.ilike(pattern),
                )
            )
        return filters

    def _apply_sort(self, stmt: Select, sort: str | None) -> Select:
        if not sort:
            return stmt.order_by(Product.product_name.asc())
        field, _, direction = sort.partition(",")
        column = SORT_FIELDS.get(field.strip().lower())
        if column is None:
            return stmt.order_by(Product.product_name.asc())
        return stmt.order_by(column.desc() if direction.strip().lower() == "desc" else column.asc())

    def list(
        self,
        *,
        q: str | None = None,
        category_id: uuid.UUID | None = None,
        status: str | None = None,
        barcode: str | None = None,
        page: int = 1,
        size: int = 20,
        sort: str | None = None,
    ) -> tuple[list[Product], int]:
        filters = self._filters(q=q, category_id=category_id, status=status, barcode=barcode)
        count_stmt = select(func.count()).select_from(Product).where(*filters)
        total = self.db.scalar(count_stmt) or 0

        stmt = select(Product).options(selectinload(Product.category)).where(*filters)
        stmt = self._apply_sort(stmt, sort)
        stmt = stmt.offset((page - 1) * size).limit(size)
        items = list(self.db.scalars(stmt).all())
        return items, total

    def get(self, product_id: uuid.UUID) -> Product | None:
        stmt = select(Product).options(selectinload(Product.category)).where(Product.id == product_id)
        return self.db.scalar(stmt)

    def get_by_barcode(self, barcode: str) -> Product | None:
        stmt = (
            select(Product)
            .options(selectinload(Product.category))
            .where(Product.barcode == barcode.strip())
        )
        return self.db.scalar(stmt)

    def sku_exists(self, sku: str, exclude_id: uuid.UUID | None = None) -> bool:
        stmt = select(func.count()).select_from(Product).where(Product.sku == sku.strip())
        if exclude_id:
            stmt = stmt.where(Product.id != exclude_id)
        return (self.db.scalar(stmt) or 0) > 0

    def barcode_exists(self, barcode: str | None, exclude_id: uuid.UUID | None = None) -> bool:
        if not barcode:
            return False
        stmt = select(func.count()).select_from(Product).where(Product.barcode == barcode.strip())
        if exclude_id:
            stmt = stmt.where(Product.id != exclude_id)
        return (self.db.scalar(stmt) or 0) > 0

    def create(self, product: Product) -> Product:
        self.db.add(product)
        self.db.flush()
        return product

    def update(self, product: Product, data: dict[str, object]) -> Product:
        for key, value in data.items():
            setattr(product, key, value)
        self.db.flush()
        return product
