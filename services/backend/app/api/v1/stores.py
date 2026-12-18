import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.common import ApiEnvelope, Page
from app.schemas.inventory import InventoryResponse
from app.schemas.store import StoreResponse
from app.services.inventory import InventoryService
from app.services.store import StoreService

router = APIRouter(tags=["stores"])


@router.get("/stores", response_model=ApiEnvelope[Page[StoreResponse]])
def list_stores(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[StoreResponse]]:
    return ApiEnvelope(data=StoreService(db).list(page=page, size=size), message="Stores retrieved")


@router.get("/stores/{store_id}", response_model=ApiEnvelope[StoreResponse])
def get_store(store_id: uuid.UUID, db: Session = Depends(get_db)) -> ApiEnvelope[StoreResponse]:
    return ApiEnvelope(data=StoreService(db).get(store_id), message="Store retrieved")


@router.get("/stores/{store_id}/inventory", response_model=ApiEnvelope[list[InventoryResponse]])
def store_inventory(store_id: uuid.UUID, db: Session = Depends(get_db)) -> ApiEnvelope[list[InventoryResponse]]:
    return ApiEnvelope(data=InventoryService(db).for_store(store_id), message="Inventory retrieved")
