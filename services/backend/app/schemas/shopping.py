import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class StartSessionRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    trolley_id: uuid.UUID = Field(alias="trolleyId")
    store_id: uuid.UUID = Field(alias="storeId")


class SessionResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    trolley_id: str | None = Field(default=None, alias="trolleyId")
    trolley_code: str | None = Field(default=None, alias="trolleyCode")
    store_id: str | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    customer_id: str | None = Field(default=None, alias="customerId")
    status: str
    started_at: datetime = Field(alias="startedAt")
    ended_at: datetime | None = Field(default=None, alias="endedAt")
    created_at: datetime | None = Field(default=None, alias="createdAt")
    updated_at: datetime | None = Field(default=None, alias="updatedAt")


class AddCartItemRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    product_id: uuid.UUID = Field(alias="productId")
    quantity: int = Field(ge=1, le=999)


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(ge=1, le=999)


class CartItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    product_id: str = Field(alias="productId")
    product_name: str = Field(alias="productName")
    sku: str
    barcode: str | None = None
    image_url: str | None = Field(default=None, alias="imageUrl")
    category_id: str | None = Field(default=None, alias="categoryId")
    category_name: str | None = Field(default=None, alias="categoryName")
    quantity: int
    unit_price: str = Field(alias="unitPrice")
    line_total: str = Field(alias="lineTotal")
    unit_price_minor: int = Field(alias="unitPriceMinor")
    line_total_minor: int = Field(alias="lineTotalMinor")


class CartResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    session_id: str = Field(alias="sessionId")
    status: str
    items: list[CartItemResponse]
    item_count: int = Field(alias="itemCount")
    subtotal: str
    subtotal_minor: int = Field(alias="subtotalMinor")
    currency: str = "INR"
    updated_at: datetime | None = Field(default=None, alias="updatedAt")
