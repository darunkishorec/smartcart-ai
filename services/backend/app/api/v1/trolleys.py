import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiEnvelope, Page
from app.schemas.store import TrolleyResponse
from app.services.trolley import TrolleyService

router = APIRouter(tags=["trolleys"], dependencies=[Depends(get_current_user)])


@router.get("/trolleys", response_model=ApiEnvelope[Page[TrolleyResponse]])
def list_trolleys(
    store_id: uuid.UUID | None = Query(default=None, alias="storeId"),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[Page[TrolleyResponse]]:
    return ApiEnvelope(
        data=TrolleyService(db).list(store_id=store_id, page=page, size=size),
        message="Trolleys retrieved",
    )


@router.get("/trolleys/{trolley_id}", response_model=ApiEnvelope[TrolleyResponse])
def get_trolley(
    trolley_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[TrolleyResponse]:
    return ApiEnvelope(data=TrolleyService(db).get(trolley_id), message="Trolley retrieved")
