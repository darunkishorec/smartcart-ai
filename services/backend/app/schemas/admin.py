from pydantic import BaseModel, ConfigDict, Field

from app.schemas.shopping import CartResponse


class AdminSessionInfo(BaseModel):
    """Active shopping session attached to a trolley (admin view)."""

    model_config = ConfigDict(populate_by_name=True)

    id: str
    customer_id: str | None = Field(default=None, alias="customerId")
    customer_name: str | None = Field(default=None, alias="customerName")
    customer_phone_masked: str | None = Field(default=None, alias="customerPhoneMasked")
    cart_item_count: int = Field(default=0, alias="cartItemCount")
    cart_subtotal_minor: int = Field(default=0, alias="cartSubtotalMinor")
    started_at: str | None = Field(default=None, alias="startedAt")
    realtime_connected: bool = Field(default=False, alias="realtimeConnected")


class AdminTrolleyResponse(BaseModel):
    """Trolley registry row enriched with its active session summary."""

    model_config = ConfigDict(populate_by_name=True)

    id: str
    trolley_code: str = Field(alias="trolleyCode")
    store_id: str | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    status: str
    hardware_identifier: str | None = Field(default=None, alias="hardwareIdentifier")
    last_seen_at: str | None = Field(default=None, alias="lastSeenAt")
    position_x: float | None = Field(default=None, alias="positionX")
    position_y: float | None = Field(default=None, alias="positionY")
    position_z: float | None = Field(default=None, alias="positionZ")
    heading: float | None = None
    movement_status: str | None = Field(default=None, alias="movementStatus")
    position_updated_at: str | None = Field(default=None, alias="positionUpdatedAt")
    created_at: str | None = Field(default=None, alias="createdAt")
    updated_at: str | None = Field(default=None, alias="updatedAt")
    active_session: AdminSessionInfo | None = Field(default=None, alias="activeSession")


class RevenueDay(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    date: str
    revenue_minor: int = Field(alias="revenueMinor")
    orders: int


class TopProduct(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str
    quantity: int


class AdminStatsResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    trolleys_total: int = Field(alias="trolleysTotal")
    trolleys_in_use: int = Field(alias="trolleysInUse")
    trolleys_available: int = Field(alias="trolleysAvailable")
    trolleys_offline: int = Field(alias="trolleysOffline")
    trolleys_maintenance: int = Field(alias="trolleysMaintenance")
    active_sessions: int = Field(alias="activeSessions")
    customers_shopping: int = Field(alias="customersShopping")
    orders_today: int = Field(alias="ordersToday")
    revenue_today_minor: int = Field(alias="revenueTodayMinor")
    revenue_last_7_days: list[RevenueDay] = Field(alias="revenueLast7Days")
    low_stock_items: int = Field(alias="lowStockItems")
    top_products: list[TopProduct] = Field(default_factory=list, alias="topProducts")


class AdminOrderItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    product_id: str | None = Field(default=None, alias="productId")
    product_name: str = Field(alias="productName")
    unit_price: str = Field(alias="unitPrice")
    quantity: int
    line_total: str = Field(alias="lineTotal")
    unit_price_minor: int = Field(alias="unitPriceMinor")
    line_total_minor: int = Field(alias="lineTotalMinor")


class AdminOrderResponse(BaseModel):
    """Order enriched with trolley code + customer name for admin views."""

    model_config = ConfigDict(populate_by_name=True)

    id: str
    order_number: str = Field(alias="orderNumber")
    session_id: str | None = Field(default=None, alias="sessionId")
    trolley_code: str | None = Field(default=None, alias="trolleyCode")
    customer_id: str | None = Field(default=None, alias="customerId")
    customer_name: str | None = Field(default=None, alias="customerName")
    store_id: str | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    subtotal: str
    discount: str
    tax: str
    total: str
    subtotal_minor: int = Field(alias="subtotalMinor")
    tax_minor: int = Field(alias="taxMinor")
    total_minor: int = Field(alias="totalMinor")
    currency: str = "INR"
    status: str
    items: list[AdminOrderItemResponse]
    created_at: str = Field(alias="createdAt")


class AdminCustomerResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    email: str
    phone_masked: str | None = Field(default=None, alias="phoneMasked")
    account_status: str = Field(alias="accountStatus")
    roles: list[str]
    orders_count: int = Field(default=0, alias="ordersCount")
    total_spent_minor: int = Field(default=0, alias="totalSpentMinor")
    last_order_at: str | None = Field(default=None, alias="lastOrderAt")
    created_at: str | None = Field(default=None, alias="createdAt")


# ---------------------------------------------------------------------------
# Live trolley monitoring (Phase 04)
# ---------------------------------------------------------------------------


class AdminScanEventResponse(BaseModel):
    """Recent barcode scan outcome for a session/trolley."""

    model_config = ConfigDict(populate_by_name=True)

    id: str
    barcode: str
    status: str
    product_name: str | None = Field(default=None, alias="productName")
    product_barcode: str | None = Field(default=None, alias="productBarcode")
    created_at: str = Field(alias="createdAt")


class AdminMonitoringResponse(BaseModel):
    """Full live view of one trolley: device, session, cart, scan feed."""

    model_config = ConfigDict(populate_by_name=True)

    trolley: AdminTrolleyResponse
    session: AdminSessionInfo | None = None
    cart: CartResponse | None = None
    recent_scans: list[AdminScanEventResponse] = Field(default_factory=list, alias="recentScans")
    # True when the trolley's session holds a live realtime socket
    # or was seen within the last 2 minutes.
    online: bool = False
    api_reachable: bool = Field(default=True, alias="apiReachable")
