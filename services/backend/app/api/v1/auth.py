from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import rate_limit
from app.schemas.auth import LoginRequest, LogoutRequest, RefreshRequest, RegisterRequest, TokenResponse
from app.schemas.common import ApiEnvelope
from app.services.auth import AuthService

router = APIRouter(tags=["auth"])


@router.post("/auth/register", response_model=ApiEnvelope[TokenResponse])
def register(
    req: RegisterRequest,
    db: Session = Depends(get_db),
    _rl: None = rate_limit("auth.register", limit=10, window_seconds=60),
) -> ApiEnvelope[TokenResponse]:
    return ApiEnvelope(data=AuthService(db).register(req), message="Registration successful")


@router.post("/auth/login", response_model=ApiEnvelope[TokenResponse])
def login(
    req: LoginRequest,
    db: Session = Depends(get_db),
    _rl: None = rate_limit("auth.login", limit=20, window_seconds=60),
) -> ApiEnvelope[TokenResponse]:
    return ApiEnvelope(data=AuthService(db).login(req), message="Login successful")


@router.post("/auth/refresh", response_model=ApiEnvelope[TokenResponse])
def refresh(req: RefreshRequest, db: Session = Depends(get_db)) -> ApiEnvelope[TokenResponse]:
    return ApiEnvelope(data=AuthService(db).refresh(req), message="Token refreshed")


@router.post("/auth/logout")
def logout(req: LogoutRequest, db: Session = Depends(get_db)) -> dict[str, object]:
    AuthService(db).logout(req.refresh_token)
    return {
        "success": True,
        "message": "Logged out",
        "data": None,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
