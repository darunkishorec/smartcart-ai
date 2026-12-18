import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.common import ApiEnvelope, Page
from app.schemas.product import ProductResponse
from app.services.product import ProductService

router = APIRouter(tags=["products"])


@router.get("/products", response_model=ApiEnvelope[Page[ProductResponse]])
def list_products(
    q: str | None = Query(default=None),
    category_id: uuid.UUID | None = Query(default=None),
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=200),
    sort: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[ProductResponse]]:
    result = ProductService(db).list_products(
        q=q,
        category_id=category_id,
        status=status,
        page=page,
        size=size,
        sort=sort,
    )
    return ApiEnvelope(data=result, message="Products retrieved")


@router.get("/products/search", response_model=ApiEnvelope[Page[ProductResponse]])
def search_products(
    q: str = Query(min_length=1),
    category_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[ProductResponse]]:
    result = ProductService(db).list_products(q=q, category_id=category_id, page=page, size=size)
    return ApiEnvelope(data=result, message="Products retrieved")


@router.get("/products/barcode/{barcode}", response_model=ApiEnvelope[ProductResponse])
def get_product_by_barcode(barcode: str, db: Session = Depends(get_db)) -> ApiEnvelope[ProductResponse]:
    product = ProductService(db).get_product_by_barcode(barcode)
    return ApiEnvelope(data=product, message="Product retrieved")


@router.get("/products/{product_id}", response_model=ApiEnvelope[ProductResponse])
def get_product(product_id: uuid.UUID, db: Session = Depends(get_db)) -> ApiEnvelope[ProductResponse]:
    product = ProductService(db).get_product(product_id)
    return ApiEnvelope(data=product, message="Product retrieved")
