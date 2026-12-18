from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import APIException
from app.schemas.common import ApiEnvelope

router = APIRouter(tags=["health"])


@router.get("/health", response_model=ApiEnvelope[dict[str, str]])
def health(db: Session = Depends(get_db)) -> ApiEnvelope[dict[str, str]]:
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise APIException(status_code=503, code="DATABASE_UNAVAILABLE", message="Database unavailable") from exc
    return ApiEnvelope(data={"status": "ok", "database": "ok"}, message="Healthy")
