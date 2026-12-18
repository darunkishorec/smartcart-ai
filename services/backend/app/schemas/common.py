from datetime import datetime, timezone
from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    model_config = ConfigDict(populate_by_name=True)

    content: list[T]
    page: int
    size: int
    total_elements: int = Field(alias="totalElements")
    total_pages: int = Field(alias="totalPages")


class ApiEnvelope(BaseModel, Generic[T]):
    success: bool = True
    message: str = "OK"
    data: T
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
