from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class StoreResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    store_code: str = Field(alias="storeCode")
    store_name: str = Field(alias="storeName")
    address: str | None = None
    status: str
    created_at: datetime | None = Field(default=None, alias="createdAt")
    updated_at: datetime | None = Field(default=None, alias="updatedAt")
