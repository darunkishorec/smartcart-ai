import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import APIException
from app.repositories.store import StoreRepository
from app.schemas.common import Page
from app.schemas.store import StoreResponse, TrolleyResponse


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


def _to_trolley_response(trolley) -> TrolleyResponse:
    return TrolleyResponse(
        id=str(trolley.id),
        trolley_code=trolley.trolley_code,
        store_id=str(trolley.store_id),
        store_name=trolley.store.store_name if trolley.store else None,
        status=trolley.status,
        hardware_identifier=trolley.hardware_identifier,
        last_seen_at=trolley.last_seen_at,
        position_x=trolley.position_x,
        position_y=trolley.position_y,
        position_z=trolley.position_z,
        heading=trolley.heading,
        movement_status=trolley.movement_status,
        position_updated_at=trolley.position_updated_at,
        created_at=trolley.created_at,
        updated_at=trolley.updated_at,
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

    def list_trolleys(
        self, *, store_id: uuid.UUID | None = None, page: int = 1, size: int = 20
    ) -> Page[TrolleyResponse]:
        items, total = self.stores.list_trolleys(store_id=store_id, page=page, size=size)
        return Page(
            content=[_to_trolley_response(t) for t in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def get_trolley(self, trolley_id: uuid.UUID) -> TrolleyResponse:
        trolley = self.stores.get_trolley(trolley_id)
        if trolley is None:
            raise APIException(status_code=404, code="TROLLEY_NOT_FOUND", message="Trolley not found")
        return _to_trolley_response(trolley)
