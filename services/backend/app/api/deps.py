import uuid
from collections.abc import Callable

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

from app.core.database import get_db
from app.core.exceptions import APIException
from app.core.security import decode_access_token
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise APIException(status_code=401, code="UNAUTHORIZED", message="Authentication required")
    payload = decode_access_token(credentials.credentials)
    try:
        user_id = uuid.UUID(payload["sub"])
    except (KeyError, ValueError) as exc:
        raise APIException(status_code=401, code="INVALID_TOKEN", message="Invalid token subject") from exc
    user = db.scalar(select(User).options(selectinload(User.roles)).where(User.id == user_id))
    if user is None or user.account_status != "ACTIVE":
        raise APIException(status_code=401, code="UNAUTHORIZED", message="User is not active")
    return user


def require_roles(*allowed_roles: str) -> Callable[..., User]:
    def checker(user: User = Depends(get_current_user)) -> User:
        if not any(role.name in allowed_roles for role in user.roles):
            raise APIException(status_code=403, code="FORBIDDEN", message="Insufficient permissions")
        return user

    return checker
