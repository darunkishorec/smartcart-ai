import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SessionResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    trolley_id: uuid.UUID | None = Field(default=None, alias="trolleyId")
    trolley_code: str | None = Field(default=None, alias="trolleyCode")
    store_id: uuid.UUID | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    customer_id: uuid.UUID | None = Field(default=None, alias="customerId")
    status: str
    started_at: datetime = Field(alias="startedAt")
    ended_at: datetime | None = Field(default=None, alias="endedAt")
    created_at: datetime | None = Field(default=None, alias="createdAt")
    updated_at: datetime | None = Field(default=None, alias="updatedAt")


class StartSessionRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    trolley_id: uuid.UUID = Field(alias="trolleyId")
    store_id: uuid.UUID = Field(alias="storeId")


class CartItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    product_id: uuid.UUID = Field(alias="productId")
    product_name: str = Field(alias="productName")
    sku: str
    barcode: str | None = None
    image_url: str | None = Field(default=None, alias="imageUrl")
    category_id: uuid.UUID | None = Field(default=None, alias="categoryId")
    category_name: str | None = Field(default=None, alias="categoryName")
    quantity: int
    unit_price: str = Field(alias="unitPrice")
    line_total: str = Field(alias="lineTotal")
    unit_price_minor: int = Field(alias="unitPriceMinor")
    line_total_minor: int = Field(alias="lineTotalMinor")


class CartResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    session_id: uuid.UUID = Field(alias="sessionId")
    status: str
    items: list[CartItemResponse]
    item_count: int = Field(alias="itemCount")
    subtotal: str
    subtotal_minor: int = Field(alias="subtotalMinor")
    currency: str = "INR"
    updated_at: datetime | None = Field(default=None, alias="updatedAt")


class AddCartItemRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    product_id: uuid.UUID = Field(alias="productId")
    quantity: int = Field(ge=1, le=999)


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(ge=0, le=999)


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    product_id: uuid.UUID | None = Field(default=None, alias="productId")
    product_name: str | None = Field(default=None, alias="productName")
    unit_price: str = Field(alias="unitPrice")
    quantity: int
    line_total: str = Field(alias="lineTotal")
    unit_price_minor: int = Field(alias="unitPriceMinor")
    line_total_minor: int = Field(alias="lineTotalMinor")


class OrderResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    order_number: str = Field(alias="orderNumber")
    session_id: uuid.UUID | None = Field(default=None, alias="sessionId")
    customer_id: uuid.UUID | None = Field(default=None, alias="customerId")
    store_id: uuid.UUID | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    trolley_code: str | None = Field(default=None, alias="trolleyCode")
    subtotal: str
    discount: str
    tax: str
    total: str
    total_minor: int = Field(alias="totalMinor")
    currency: str = "INR"
    status: str
    items: list[OrderItemResponse]
    created_at: datetime | None = Field(default=None, alias="createdAt")


class PaymentSessionInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    status: str
    qr_payload: str = Field(alias="qrPayload")
    expires_at: datetime = Field(alias="expiresAt")


class CheckoutResponse(OrderResponse):
    payment_session: PaymentSessionInfo = Field(alias="paymentSession")
