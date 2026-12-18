from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.common import ApiEnvelope
from app.schemas.scan import ScanEventRequest, ScanEventResponse
from app.services.scan import ScanService

router = APIRouter(tags=["scanner"])


@router.post("/scanner/events", response_model=ApiEnvelope[ScanEventResponse])
def submit_scan_event(
    req: ScanEventRequest,
    db: Session = Depends(get_db),
) -> ApiEnvelope[ScanEventResponse]:
    result = ScanService(db).submit(req)
    return ApiEnvelope(data=result, message="Scan event processed")
