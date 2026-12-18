import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.core.security import (
    create_access_token,
    create_refresh_token_value,
    hash_password,
    hash_refresh_token,
    refresh_token_expiry,
    verify_password,
)
from app.models.user import RefreshToken, Role, User
from app.repositories.user import UserRepository
from app.schemas.auth import LoginRequest, RefreshRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserInfo


def _role_names(user: User) -> list[str]:
    return sorted(role.name for role in user.roles)


def _user_info(user: User) -> UserInfo:
    return UserInfo(id=str(user.id), name=user.name, email=user.email, roles=_role_names(user))


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def _get_or_create_role(self, name: str) -> Role:
        role = self.db.scalar(select(Role).where(Role.name == name))
        if role is None:
            role = Role(name=name)
            self.db.add(role)
            self.db.flush()
        return role

    def _issue_tokens(self, user: User) -> tuple[str, str, int]:
        roles = _role_names(user)
        access_token, expires_in = create_access_token(user.id, user.email, roles)
        refresh_value = create_refresh_token_value()
        self.db.add(
            RefreshToken(
                user_id=user.id,
                token_hash=hash_refresh_token(refresh_value),
                expires_at=refresh_token_expiry(),
                revoked=False,
            )
        )
        self.db.flush()
        self.db.commit()
        return access_token, refresh_value, expires_in

    def _token_response(self, user: User) -> TokenResponse:
        access_token, refresh_value, expires_in = self._issue_tokens(user)
        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_value,
            token_type="Bearer",
            expires_in_seconds=expires_in,
            user=_user_info(user),
        )

    def register(self, req: RegisterRequest) -> TokenResponse:
        email = str(req.email).strip().lower()
        if self.users.get_by_email(email) is not None:
            raise APIException(status_code=409, code="EMAIL_EXISTS", message="Email is already registered")
        customer_role = self._get_or_create_role("CUSTOMER")
        user = User(
            name=req.name.strip(),
            email=email,
            password_hash=hash_password(req.password),
            phone=req.phone,
            account_status="ACTIVE",
            roles=[customer_role],
        )
        self.users.create(user)
        self.db.commit()
        self.db.refresh(user, attribute_names=["roles"])
        return self._token_response(user)

    def login(self, req: LoginRequest) -> TokenResponse:
        email = str(req.email).strip().lower()
        user = self.users.get_by_email(email)
        if user is None or not verify_password(req.password, user.password_hash):
            raise APIException(status_code=401, code="INVALID_CREDENTIALS", message="Invalid email or password")
        if user.account_status != "ACTIVE":
            raise APIException(status_code=403, code="ACCOUNT_INACTIVE", message="Account is not active")
        self.db.commit()
        return self._token_response(user)

    def refresh(self, req: RefreshRequest) -> TokenResponse:
        token_hash = hash_refresh_token(req.refresh_token)
        token = self.db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
        if token is None or token.revoked or token.expires_at <= datetime.now(timezone.utc):
            raise APIException(status_code=401, code="INVALID_REFRESH_TOKEN", message="Invalid or expired refresh token")
        user = self.db.scalar(select(User).options(selectinload(User.roles)).where(User.id == token.user_id))
        if user is None or user.account_status != "ACTIVE":
            raise APIException(status_code=401, code="UNAUTHORIZED", message="User is not active")
        token.revoked = True
        token.revoked_at = datetime.now(timezone.utc)
        self.db.flush()
        self.db.commit()
        return self._token_response(user)

    def logout(self, refresh_token: str | None) -> None:
        if not refresh_token:
            self.db.commit()
            return
        token = self.db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(refresh_token)))
        if token is not None and not token.revoked:
            token.revoked = True
            token.revoked_at = datetime.now(timezone.utc)
        self.db.commit()
