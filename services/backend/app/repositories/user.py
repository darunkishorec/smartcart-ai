from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.user import User


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_email(self, email: str) -> User | None:
        return self.db.scalar(
            select(User).options(selectinload(User.roles)).where(User.email == email.strip().lower())
        )

    def get_by_id(self, user_id: uuid.UUID) -> User | None:
        return self.db.scalar(select(User).options(selectinload(User.roles)).where(User.id == user_id))

    def list(self, *, page: int = 1, size: int = 20) -> tuple[list[User], int]:
        total = self.db.scalar(select(func.count()).select_from(User)) or 0
        stmt = (
            select(User)
            .options(selectinload(User.roles))
            .order_by(User.created_at.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt).all()), total

    def create(self, user: User) -> User:
        self.db.add(user)
        self.db.flush()
        return user

    def update_status(self, user: User, status: str) -> User:
        user.account_status = status
        self.db.flush()
        return user
