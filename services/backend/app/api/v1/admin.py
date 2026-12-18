import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models.user import User
from app.schemas.category import CategoryRequest, CategoryResponse
from app.schemas.admin import (
    AdminCustomerResponse,
    AdminMonitoringResponse,
    AdminOrderResponse,
    AdminStatsResponse,
    AdminTrolleyResponse,
)
from app.schemas.common import ApiEnvelope, Page
from app.schemas.inventory import InventoryAdjustmentRequest, InventoryRequest, InventoryResponse
from app.schemas.product import ProductRequest, ProductResponse
from app.schemas.release import (
    DeploymentCreateRequest,
    DeploymentResponse,
    RollbackRequest,
    SoftwareReleaseRequest,
    SoftwareReleaseResponse,
    SoftwareReleaseUpdateRequest,
)
from app.schemas.store import TrolleyPositionRequest, TrolleyRequest, TrolleyResponse, TrolleyUpdateRequest
from app.schemas.user import AdminUserUpdateRequest, UserResponse
from app.services.admin import AdminService
from app.services.release import ReleaseService
from app.services.inventory import InventoryService
from app.services.product import ProductService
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
# Live operations: stats, trolleys, orders, customers
# ---------------------------------------------------------------------------


@router.get("/admin/stats", response_model=ApiEnvelope[AdminStatsResponse])
def admin_stats(db: Session = Depends(get_db)) -> ApiEnvelope[AdminStatsResponse]:
    return ApiEnvelope(data=AdminService(db).stats(), message="Stats retrieved")


@router.get("/admin/trolleys", response_model=ApiEnvelope[Page[AdminTrolleyResponse]])
def admin_list_trolleys(
    store_id: uuid.UUID | None = Query(default=None, alias="storeId"),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[AdminTrolleyResponse]]:
    return ApiEnvelope(
        data=AdminService(db).list_trolleys(store_id=store_id, page=page, size=size),
        message="Trolleys retrieved",
    )


@router.get("/admin/trolleys/{trolley_id}/monitoring", response_model=ApiEnvelope[AdminMonitoringResponse])
def admin_trolley_monitoring(trolley_id: uuid.UUID, db: Session = Depends(get_db)) -> ApiEnvelope[AdminMonitoringResponse]:
    return ApiEnvelope(data=AdminService(db).monitoring(trolley_id), message="Trolley monitoring data")


@router.post("/admin/trolleys", response_model=ApiEnvelope[TrolleyResponse])
def admin_create_trolley(req: TrolleyRequest, db: Session = Depends(get_db)) -> ApiEnvelope[TrolleyResponse]:
    return ApiEnvelope(data=AdminService(db).create_trolley(req), message="Trolley registered")


@router.put("/admin/trolleys/{trolley_id}", response_model=ApiEnvelope[TrolleyResponse])
def admin_update_trolley(
    trolley_id: uuid.UUID, req: TrolleyUpdateRequest, db: Session = Depends(get_db)
) -> ApiEnvelope[TrolleyResponse]:
    return ApiEnvelope(data=AdminService(db).update_trolley(trolley_id, req), message="Trolley updated")


@router.put("/admin/trolleys/{trolley_id}/position", response_model=ApiEnvelope[TrolleyResponse])
def admin_update_trolley_position(
    trolley_id: uuid.UUID, req: TrolleyPositionRequest, db: Session = Depends(get_db)
) -> ApiEnvelope[TrolleyResponse]:
    return ApiEnvelope(
        data=AdminService(db).update_trolley_position(trolley_id, req), message="Trolley position updated"
    )


@router.get("/admin/orders", response_model=ApiEnvelope[Page[AdminOrderResponse]])
def admin_list_orders(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[AdminOrderResponse]]:
    return ApiEnvelope(data=AdminService(db).list_orders(page=page, size=size), message="Orders retrieved")


@router.get("/admin/orders/{order_id}", response_model=ApiEnvelope[AdminOrderResponse])
def admin_get_order(order_id: uuid.UUID, db: Session = Depends(get_db)) -> ApiEnvelope[AdminOrderResponse]:
    return ApiEnvelope(data=AdminService(db).get_order(order_id), message="Order retrieved")


@router.get("/admin/customers", response_model=ApiEnvelope[Page[AdminCustomerResponse]])
def admin_list_customers(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[AdminCustomerResponse]]:
    return ApiEnvelope(data=AdminService(db).list_customers(page=page, size=size), message="Customers retrieved")


# ---------------------------------------------------------------------------
# Software releases & device updates (Phase 05)
# ---------------------------------------------------------------------------
# Reads: ADMIN + STAFF. Mutations/publish: ADMIN only.


@router.get("/admin/releases", response_model=ApiEnvelope[Page[SoftwareReleaseResponse]])
def admin_list_releases(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[SoftwareReleaseResponse]]:
    return ApiEnvelope(data=ReleaseService(db).list_releases(page=page, size=size), message="Releases retrieved")


@router.post("/admin/releases", response_model=ApiEnvelope[SoftwareReleaseResponse])
def admin_create_release(
    req: SoftwareReleaseRequest,
    user: User = Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
) -> ApiEnvelope[SoftwareReleaseResponse]:
    return ApiEnvelope(data=ReleaseService(db).create_release(req, user), message="Release created")


@router.put("/admin/releases/{release_id}", response_model=ApiEnvelope[SoftwareReleaseResponse])
def admin_update_release(
    release_id: uuid.UUID,
    req: SoftwareReleaseUpdateRequest,
    user: User = Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
) -> ApiEnvelope[SoftwareReleaseResponse]:
    return ApiEnvelope(data=ReleaseService(db).update_release(release_id, req, user), message="Release updated")


@router.post("/admin/releases/{release_id}/publish", response_model=ApiEnvelope[SoftwareReleaseResponse])
def admin_publish_release(
    release_id: uuid.UUID,
    user: User = Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
) -> ApiEnvelope[SoftwareReleaseResponse]:
    return ApiEnvelope(data=ReleaseService(db).publish_release(release_id, user), message="Release published")


@router.post("/admin/releases/rollback", response_model=ApiEnvelope[dict])
def admin_rollback_release(
    req: RollbackRequest,
    user: User = Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
) -> ApiEnvelope[dict]:
    return ApiEnvelope(data=ReleaseService(db).rollback_release(req, user), message="Rollback processed")


@router.get("/admin/deployments", response_model=ApiEnvelope[Page[DeploymentResponse]])
def admin_list_deployments(
    release_id: uuid.UUID | None = Query(default=None, alias="releaseId"),
    trolley_id: uuid.UUID | None = Query(default=None, alias="trolleyId"),
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[DeploymentResponse]]:
    return ApiEnvelope(
        data=ReleaseService(db).list_deployments(release_id=release_id, trolley_id=trolley_id, status=status, page=page, size=size),
        message="Deployments retrieved",
    )


@router.post("/admin/deployments", response_model=ApiEnvelope[list[DeploymentResponse]])
def admin_create_deployment(
    req: DeploymentCreateRequest,
    user: User = Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
) -> ApiEnvelope[list[DeploymentResponse]]:
    return ApiEnvelope(data=ReleaseService(db).create_deployment(req, user), message="Deployment created")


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
