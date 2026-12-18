import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.category import CategoryResponse
from app.schemas.common import ApiEnvelope
from app.services.product import ProductService

router = APIRouter(tags=["categories"])


@router.get("/categories", response_model=ApiEnvelope[list[CategoryResponse]])
def list_categories(db: Session = Depends(get_db)) -> ApiEnvelope[list[CategoryResponse]]:
    return ApiEnvelope(data=ProductService(db).list_categories(), message="Categories retrieved")


@router.get("/categories/{category_id}", response_model=ApiEnvelope[CategoryResponse])
def get_category(category_id: uuid.UUID, db: Session = Depends(get_db)) -> ApiEnvelope[CategoryResponse]:
    return ApiEnvelope(data=ProductService(db).get_category(category_id), message="Category retrieved")
