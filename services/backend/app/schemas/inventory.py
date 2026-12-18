from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class InventoryResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    store_id: str | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    store_code: str | None = Field(default=None, alias="storeCode")
    product_id: str | None = Field(default=None, alias="productId")
    product_name: str | None = Field(default=None, alias="productName")
    sku: str | None = None
    available_quantity: int = Field(alias="availableQuantity")
    reserved_quantity: int = Field(alias="reservedQuantity")
    reorder_level: int = Field(alias="reorderLevel")
    low_stock: bool = Field(alias="lowStock")
    updated_at: datetime | None = Field(default=None, alias="updatedAt")


class InventoryRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    store_id: str = Field(alias="storeId")
    product_id: str = Field(alias="productId")
    available_quantity: int | None = Field(default=None, ge=0, alias="availableQuantity")
    reserved_quantity: int | None = Field(default=None, ge=0, alias="reservedQuantity")
    reorder_level: int | None = Field(default=None, ge=0, alias="reorderLevel")


class InventoryAdjustmentRequest(BaseModel):
    delta: int
    reason: str = Field(min_length=1, max_length=40)
