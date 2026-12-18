from datetime import datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel, ConfigDict, Field


class NutritionResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    calories: str | None = None
    protein_g: str | None = Field(default=None, alias="proteinG")
    carbs_g: str | None = Field(default=None, alias="carbsG")
    fat_g: str | None = Field(default=None, alias="fatG")
    sugar_g: str | None = Field(default=None, alias="sugarG")


class ProductResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    product_name: str = Field(alias="productName")
    name: str
    description: str | None = None
    sku: str
    barcode: str | None = None
    category_id: str = Field(alias="categoryId")
    category_name: str | None = Field(default=None, alias="categoryName")
    brand: str | None = None
    price: str
    discount_price: str | None = Field(default=None, alias="discountPrice")
    effective_price: str = Field(alias="effectivePrice")
    price_minor: int = Field(alias="priceMinor")
    effective_price_minor: int = Field(alias="effectivePriceMinor")
    currency: str = "INR"
    image_url: str | None = Field(default=None, alias="imageUrl")
    calories: str | None = None
    protein: str | None = None
    carbohydrates: str | None = None
    sugar: str | None = None
    fat: str | None = None
    serving_size: str | None = Field(default=None, alias="servingSize")
    nutrition: NutritionResponse | None = None
    tags: list[str] = Field(default_factory=list)
    status: str
    in_stock: bool = Field(alias="inStock")
    created_at: datetime | None = Field(default=None, alias="createdAt")
    updated_at: datetime | None = Field(default=None, alias="updatedAt")


class ProductRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    product_name: str = Field(alias="productName", min_length=1, max_length=200)
    description: str | None = None
    sku: str = Field(min_length=1, max_length=60)
    barcode: str | None = Field(default=None, max_length=60)
    category_id: uuid.UUID = Field(alias="categoryId")
    brand: str | None = Field(default=None, max_length=120)
    price: Decimal = Field(ge=0)
    discount_price: Decimal | None = Field(default=None, ge=0, alias="discountPrice")
    image_url: str | None = Field(default=None, max_length=500, alias="imageUrl")
    calories: Decimal | None = Field(default=None, ge=0)
    protein: Decimal | None = Field(default=None, ge=0)
    carbohydrates: Decimal | None = Field(default=None, ge=0)
    sugar: Decimal | None = Field(default=None, ge=0)
    fat: Decimal | None = Field(default=None, ge=0)
    serving_size: str | None = Field(default=None, max_length=60, alias="servingSize")
    tags: list[str] = Field(default_factory=list)
    status: str = Field(default="ACTIVE", pattern="^(ACTIVE|INACTIVE)$")
