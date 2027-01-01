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


class TrolleyResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    trolley_code: str = Field(alias="trolleyCode")
    store_id: str | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    status: str
    hardware_identifier: str | None = Field(default=None, alias="hardwareIdentifier")
    last_seen_at: datetime | None = Field(default=None, alias="lastSeenAt")
    position_x: float | None = Field(default=None, alias="positionX")
    position_y: float | None = Field(default=None, alias="positionY")
    position_z: float | None = Field(default=None, alias="positionZ")
    heading: float | None = None
    movement_status: str | None = Field(default=None, alias="movementStatus")
    position_updated_at: datetime | None = Field(default=None, alias="positionUpdatedAt")
    created_at: datetime | None = Field(default=None, alias="createdAt")
    updated_at: datetime | None = Field(default=None, alias="updatedAt")
