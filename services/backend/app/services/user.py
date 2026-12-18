import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import APIException
from app.models.user import User
from app.repositories.user import UserRepository
from app.schemas.common import Page
from app.schemas.user import UserResponse


def _to_response(user: User) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        name=user.name,
        email=user.email,
        phone=user.phone,
        account_status=user.account_status,
        roles=sorted(role.name for role in user.roles),
        created_at=user.created_at,
    )


class UserService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def me(self, user: User) -> UserResponse:
        return _to_response(user)

    def admin_list(self, *, page: int = 1, size: int = 20) -> Page[UserResponse]:
        items, total = self.users.list(page=page, size=size)
        return Page(
            content=[_to_response(user) for user in items],
            page=page,
            size=size,
            total_elements=total,
            total_pages=(total + size - 1) // size if size else 0,
        )

    def update_status(self, user_id: uuid.UUID, status: str) -> UserResponse:
        if status not in {"ACTIVE", "SUSPENDED", "DISABLED"}:
            raise APIException(status_code=422, code="INVALID_STATUS", message="Invalid account status")
        user = self.users.get_by_id(user_id)
        if user is None:
            raise APIException(status_code=404, code="USER_NOT_FOUND", message="User not found")
        self.users.update_status(user, status)
        self.db.commit()
        self.db.refresh(user, attribute_names=["roles"])
        return _to_response(user)
