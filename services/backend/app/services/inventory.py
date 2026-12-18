import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import APIException
from app.models.inventory import Inventory
from app.repositories.inventory import InventoryRepository
from app.repositories.product import ProductRepository
from app.repositories.store import StoreRepository
from app.schemas.common import Page
from app.schemas.inventory import InventoryRequest, InventoryResponse


def _to_response(item: Inventory) -> InventoryResponse:
    return InventoryResponse(
        id=str(item.id),
        store_id=str(item.store_id),
        store_name=item.store.store_name if item.store else None,
        store_code=item.store.store_code if item.store else None,
        product_id=str(item.product_id),
        product_name=item.product.product_name if item.product else None,
        sku=item.product.sku if item.product else None,
        available_quantity=item.available_quantity,
        reserved_quantity=item.reserved_quantity,
        reorder_level=item.reorder_level,
        low_stock=item.available_quantity <= item.reorder_level,
        updated_at=item.updated_at,
    )


class InventoryService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.inventory = InventoryRepository(db)
        self.stores = StoreRepository(db)
        self.products = ProductRepository(db)

    def _validate_refs(self, store_id: uuid.UUID, product_id: uuid.UUID) -> None:
        if self.stores.get(store_id) is None:
            raise APIException(status_code=404, code="STORE_NOT_FOUND", message="Store not found")
        if self.products.get(product_id) is None:
            raise APIException(status_code=404, code="PRODUCT_NOT_FOUND", message="Product not found")

    def admin_list(self, *, store_id: uuid.UUID | None = None, page: int = 1, size: int = 20) -> Page[InventoryResponse]:
        items, total = self.inventory.list(store_id=store_id, page=page, size=size)
        return Page(
            content=[_to_response(item) for item in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def low_stock(self, store_id: uuid.UUID | None = None) -> list[InventoryResponse]:
        items, _ = self.inventory.list(store_id=store_id, low_stock_only=True, page=1, size=1000)
        return [_to_response(item) for item in items]

    def for_store(self, store_id: uuid.UUID) -> list[InventoryResponse]:
        if self.stores.get(store_id) is None:
            raise APIException(status_code=404, code="STORE_NOT_FOUND", message="Store not found")
        return [_to_response(item) for item in self.inventory.list_for_store(store_id)]

    def create(self, req: InventoryRequest) -> InventoryResponse:
        store_id = uuid.UUID(req.store_id)
        product_id = uuid.UUID(req.product_id)
        self._validate_refs(store_id, product_id)
        if self.inventory.get_by_store_product(store_id, product_id) is not None:
            raise APIException(status_code=409, code="INVENTORY_EXISTS", message="Inventory already exists for store/product")
        item = Inventory(
            store_id=store_id,
            product_id=product_id,
            available_quantity=req.available_quantity or 0,
            reserved_quantity=req.reserved_quantity or 0,
            reorder_level=req.reorder_level or 0,
        )
        self.inventory.create(item)
        self.db.commit()
        item = self.inventory.get(item.id)
        assert item is not None
        return _to_response(item)

    def upsert(self, inventory_id: uuid.UUID, req: InventoryRequest) -> InventoryResponse:
        item = self.inventory.get(inventory_id)
        if item is None:
            raise APIException(status_code=404, code="INVENTORY_NOT_FOUND", message="Inventory not found")
        if req.available_quantity is not None:
            item.available_quantity = req.available_quantity
        if req.reserved_quantity is not None:
            item.reserved_quantity = req.reserved_quantity
        if req.reorder_level is not None:
            item.reorder_level = req.reorder_level
        item.version = (item.version or 0) + 1
        self.db.commit()
        item = self.inventory.get(inventory_id)
        assert item is not None
        return _to_response(item)

    def adjust(self, inventory_id: uuid.UUID, delta: int, reason: str, created_by: str | None) -> InventoryResponse:
        item = self.inventory.get(inventory_id)
        if item is None:
            raise APIException(status_code=404, code="INVENTORY_NOT_FOUND", message="Inventory not found")
        if item.available_quantity + delta < 0:
            raise APIException(status_code=422, code="INSUFFICIENT_STOCK", message="Adjustment would make stock negative")
        self.inventory.adjust(item, delta, reason, created_by)
        self.db.commit()
        item = self.inventory.get(inventory_id)
        assert item is not None
        return _to_response(item)
