from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CategoryResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    description: str | None = None
    image_url: str | None = Field(default=None, alias="imageUrl")
    icon: str | None = None
    sort_order: int = Field(alias="sortOrder")
    status: str
    created_at: datetime | None = Field(default=None, alias="createdAt")
    updated_at: datetime | None = Field(default=None, alias="updatedAt")


class CategoryRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str = Field(min_length=1, max_length=120)
    description: str | None = None
    image_url: str | None = Field(default=None, max_length=500, alias="imageUrl")
    icon: str | None = Field(default=None, max_length=60)
    sort_order: int = Field(default=0, alias="sortOrder")
    status: str = Field(default="ACTIVE", pattern="^(ACTIVE|INACTIVE)$")
