from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.product import ProductResponse


class ProductRecommendation(BaseModel):
    product: ProductResponse
    reason: str
    score: float


class AssistantChatRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    message: str = Field(min_length=1, max_length=1000)
    session_id: UUID | None = Field(default=None, alias="sessionId")


class AssistantChatResponse(BaseModel):
    reply: str
    model: str | None = None


class NutritionSummary(BaseModel):
    calories: Decimal = Decimal("0")
    protein: Decimal = Decimal("0")
    carbohydrates: Decimal = Decimal("0")
    fat: Decimal = Decimal("0")
    fiber: Decimal = Decimal("0")
    sugar: Decimal = Decimal("0")
    sodium: Decimal = Decimal("0")
