import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.product import ProductResponse


class ScanEventRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    event_id: str = Field(alias="eventId", min_length=1, max_length=80)
    barcode: str = Field(min_length=1, max_length=60)
    barcode_format: str | None = Field(default=None, alias="barcodeFormat", max_length=20)
    shopping_session_id: uuid.UUID | None = Field(default=None, alias="sessionId")
    trolley_id: uuid.UUID | None = Field(default=None, alias="trolleyId")
    confidence: float | None = Field(default=None, ge=0, le=1)
    frame_confirmations: int = Field(default=1, alias="frameConfirmations", ge=1, le=1000)
    payload: dict | None = None


class ScanEventResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    event_id: str = Field(alias="eventId")
    barcode: str
    barcode_format: str | None = Field(default=None, alias="barcodeFormat")
    status: str
    product: ProductResponse | None = None
    duplicate: bool = False
    confidence: float | None = None
    frame_confirmations: int = Field(alias="frameConfirmations")
    shopping_session_id: uuid.UUID | None = Field(default=None, alias="sessionId")
    trolley_id: uuid.UUID | None = Field(default=None, alias="trolleyId")
    created_at: datetime | None = Field(default=None, alias="createdAt")
