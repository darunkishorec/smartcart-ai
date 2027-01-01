import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models.user import User
from app.schemas.category import CategoryRequest, CategoryResponse
from app.schemas.common import ApiEnvelope, Page
from app.schemas.inventory import InventoryAdjustmentRequest, InventoryRequest, InventoryResponse
from app.schemas.payment import AdminPaymentResponse, AdminPaymentSummary
from app.schemas.product import ProductRequest, ProductResponse
from app.schemas.shopping import OrderResponse
from app.schemas.user import AdminUserUpdateRequest, UserResponse
from app.services.inventory import InventoryService
from app.services.payment import PaymentService
from app.services.product import ProductService
from app.services.shopping import ShoppingService
from app.services.user import UserService

router = APIRouter(tags=["admin"], dependencies=[Depends(require_roles("ADMIN", "STAFF"))])


def _empty_ok(message: str) -> dict[str, object]:
    return {
        "success": True,
        "message": message,
        "data": None,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# ---------------------------------------------------------------------------
# Products
# ---------------------------------------------------------------------------


@router.get("/admin/products", response_model=ApiEnvelope[Page[ProductResponse]])
def admin_list_products(
    q: str | None = Query(default=None),
    category_id: uuid.UUID | None = Query(default=None),
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=200),
    sort: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[ProductResponse]]:
    return ApiEnvelope(
        data=ProductService(db).admin_list_products(
            q=q, category_id=category_id, status=status, page=page, size=size, sort=sort
        ),
        message="Products retrieved",
    )


@router.post("/admin/products", response_model=ApiEnvelope[ProductResponse])
def create_product(req: ProductRequest, db: Session = Depends(get_db)) -> ApiEnvelope[ProductResponse]:
    return ApiEnvelope(data=ProductService(db).create_product(req), message="Product created")


@router.put("/admin/products/{product_id}", response_model=ApiEnvelope[ProductResponse])
def update_product(product_id: uuid.UUID, req: ProductRequest, db: Session = Depends(get_db)) -> ApiEnvelope[ProductResponse]:
    return ApiEnvelope(data=ProductService(db).update_product(product_id, req), message="Product updated")


@router.delete("/admin/products/{product_id}")
def delete_product(product_id: uuid.UUID, db: Session = Depends(get_db)) -> dict[str, object]:
    ProductService(db).deactivate_product(product_id)
    return _empty_ok("Product deactivated")


# ---------------------------------------------------------------------------
# Categories
# ---------------------------------------------------------------------------


@router.get("/admin/categories", response_model=ApiEnvelope[Page[CategoryResponse]])
def admin_list_categories(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[CategoryResponse]]:
    return ApiEnvelope(data=ProductService(db).admin_list_categories(page=page, size=size), message="Categories retrieved")


@router.post("/admin/categories", response_model=ApiEnvelope[CategoryResponse])
def create_category(req: CategoryRequest, db: Session = Depends(get_db)) -> ApiEnvelope[CategoryResponse]:
    return ApiEnvelope(data=ProductService(db).create_category(req), message="Category created")


@router.put("/admin/categories/{category_id}", response_model=ApiEnvelope[CategoryResponse])
def update_category(category_id: uuid.UUID, req: CategoryRequest, db: Session = Depends(get_db)) -> ApiEnvelope[CategoryResponse]:
    return ApiEnvelope(data=ProductService(db).update_category(category_id, req), message="Category updated")


@router.delete("/admin/categories/{category_id}")
def delete_category(category_id: uuid.UUID, db: Session = Depends(get_db)) -> dict[str, object]:
    ProductService(db).delete_category(category_id)
    return _empty_ok("Category deleted")


# ---------------------------------------------------------------------------
# Inventory
# ---------------------------------------------------------------------------


@router.get("/admin/inventory", response_model=ApiEnvelope[Page[InventoryResponse]])
def admin_list_inventory(
    store_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[InventoryResponse]]:
    return ApiEnvelope(data=InventoryService(db).admin_list(store_id=store_id, page=page, size=size), message="Inventory retrieved")


@router.get("/admin/inventory/low-stock", response_model=ApiEnvelope[list[InventoryResponse]])
def low_stock_inventory(store_id: uuid.UUID | None = Query(default=None), db: Session = Depends(get_db)) -> ApiEnvelope[list[InventoryResponse]]:
    return ApiEnvelope(data=InventoryService(db).low_stock(store_id=store_id), message="Low stock inventory retrieved")


@router.post("/admin/inventory", response_model=ApiEnvelope[InventoryResponse])
def create_inventory(req: InventoryRequest, db: Session = Depends(get_db)) -> ApiEnvelope[InventoryResponse]:
    return ApiEnvelope(data=InventoryService(db).create(req), message="Inventory created")


@router.put("/admin/inventory/{inventory_id}", response_model=ApiEnvelope[InventoryResponse])
def upsert_inventory(inventory_id: uuid.UUID, req: InventoryRequest, db: Session = Depends(get_db)) -> ApiEnvelope[InventoryResponse]:
    return ApiEnvelope(data=InventoryService(db).upsert(inventory_id, req), message="Inventory updated")


@router.post("/admin/inventory/{inventory_id}/adjust", response_model=ApiEnvelope[InventoryResponse])
def adjust_inventory(
    inventory_id: uuid.UUID,
    req: InventoryAdjustmentRequest,
    user: User = Depends(require_roles("ADMIN", "STAFF")),
    db: Session = Depends(get_db),
) -> ApiEnvelope[InventoryResponse]:
    return ApiEnvelope(
        data=InventoryService(db).adjust(inventory_id, req.delta, req.reason, user.email),
        message="Inventory adjusted",
    )


# ---------------------------------------------------------------------------
# Orders & payments (SmartCart Pay monitoring)
# ---------------------------------------------------------------------------


@router.get("/admin/orders", response_model=ApiEnvelope[Page[OrderResponse]])
def admin_list_orders(
    status: str | None = Query(default=None),
    store_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[OrderResponse]]:
    return ApiEnvelope(
        data=ShoppingService(db).admin_list_orders(
            status=status, store_id=store_id, page=page, size=size
        ),
        message="Orders retrieved",
    )


@router.get("/admin/payments", response_model=ApiEnvelope[Page[AdminPaymentResponse]])
def admin_list_payments(
    status: str | None = Query(default=None),
    store_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[AdminPaymentResponse]]:
    return ApiEnvelope(
        data=PaymentService(db).admin_list_transactions(
            status=status, store_id=store_id, page=page, size=size
        ),
        message="Payments retrieved",
    )


@router.get("/admin/payments/summary", response_model=ApiEnvelope[AdminPaymentSummary])
def admin_payments_summary(db: Session = Depends(get_db)) -> ApiEnvelope[AdminPaymentSummary]:
    return ApiEnvelope(data=PaymentService(db).admin_summary(), message="Payment summary retrieved")


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------


@router.get("/admin/users", response_model=ApiEnvelope[Page[UserResponse]])
def admin_list_users(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[UserResponse]]:
    return ApiEnvelope(data=UserService(db).admin_list(page=page, size=size), message="Users retrieved")


@router.put("/admin/users/{user_id}/status", response_model=ApiEnvelope[UserResponse])
def update_user_status(user_id: uuid.UUID, req: AdminUserUpdateRequest, db: Session = Depends(get_db)) -> ApiEnvelope[UserResponse]:
    return ApiEnvelope(data=UserService(db).update_status(user_id, req.status), message="User status updated")
