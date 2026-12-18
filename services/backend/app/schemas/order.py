import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    product_id: str | None = Field(default=None, alias="productId")
    product_name: str | None = Field(default=None, alias="productName")
    unit_price: str = Field(alias="unitPrice")
    quantity: int
    line_total: str = Field(alias="lineTotal")
    unit_price_minor: int = Field(alias="unitPriceMinor")
    line_total_minor: int = Field(alias="lineTotalMinor")


class OrderResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    order_number: str = Field(alias="orderNumber")
    session_id: str | None = Field(default=None, alias="sessionId")
    customer_id: str | None = Field(default=None, alias="customerId")
    store_id: str | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    subtotal: str
    discount: str
    tax: str
    total: str
    total_minor: int = Field(alias="totalMinor")
    currency: str = "INR"
    status: str
    items: list[OrderItemResponse]
    created_at: datetime = Field(alias="createdAt")


def money(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01")))


def minor(value: Decimal) -> int:
    return int((value * 100).quantize(Decimal("1")))
