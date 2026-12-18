import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import APIException
from app.repositories.store import StoreRepository
from app.schemas.common import Page
from app.schemas.store import StoreResponse


def _to_response(store) -> StoreResponse:
    return StoreResponse(
        id=str(store.id),
        store_code=store.store_code,
        store_name=store.store_name,
        address=store.address,
        status=store.status,
        created_at=store.created_at,
        updated_at=store.updated_at,
    )


class StoreService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.stores = StoreRepository(db)

    def list(self, *, page: int = 1, size: int = 20) -> Page[StoreResponse]:
        items, total = self.stores.list(page=page, size=size)
        return Page(
            content=[_to_response(store) for store in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def get(self, store_id: uuid.UUID) -> StoreResponse:
        store = self.stores.get(store_id)
        if store is None:
            raise APIException(status_code=404, code="STORE_NOT_FOUND", message="Store not found")
        return _to_response(store)
