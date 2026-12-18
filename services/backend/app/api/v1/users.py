from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiEnvelope
from app.schemas.user import UserResponse
from app.services.user import UserService

router = APIRouter(tags=["users"])


@router.get("/users/me", response_model=ApiEnvelope[UserResponse])
def me(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiEnvelope[UserResponse]:
    return ApiEnvelope(data=UserService(db).me(user), message="User retrieved")
