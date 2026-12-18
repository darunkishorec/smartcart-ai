from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiEnvelope
from app.schemas.release import DeviceHeartbeatRequest, DeviceHeartbeatResponse
from app.services.release import ReleaseService

router = APIRouter(tags=["devices"])


@router.post("/devices/heartbeat", response_model=ApiEnvelope[DeviceHeartbeatResponse])
def device_heartbeat(
    req: DeviceHeartbeatRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[DeviceHeartbeatResponse]:
    """Trolley app liveness + version report; returns pending update info."""
    return ApiEnvelope(data=ReleaseService(db).heartbeat(req), message="Heartbeat recorded")
