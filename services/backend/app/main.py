from collections import defaultdict
from time import monotonic

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging

configure_logging()
app = FastAPI(title="SmartCart AI API", version="0.1.0", description="Python backend for SmartCart AI.")
settings = get_settings()
app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

_rate_limit_hits: dict[tuple[str, str], list[float]] = defaultdict(list)
_RATE_LIMIT = 120  # requests per minute per client+path for auth endpoints
_RATE_WINDOW_SECONDS = 60


@app.middleware("http")
async def security_headers_and_rate_limit(request: Request, call_next):
    if request.url.path.startswith("/api/v1/auth/"):
        client_host = request.client.host if request.client else "unknown"
        key = (client_host, request.url.path)
        now = monotonic()
        hits = [ts for ts in _rate_limit_hits[key] if now - ts < _RATE_WINDOW_SECONDS]
        if len(hits) >= _RATE_LIMIT:
            return JSONResponse(
                status_code=429,
                content={"success": False, "errorCode": "RATE_LIMITED", "message": "Too many requests"},
            )
        hits.append(now)
        _rate_limit_hits[key] = hits

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
    if request.url.path.startswith("/api/v1/auth/"):
        response.headers["Cache-Control"] = "no-store"
    return response


app.include_router(api_router, prefix="/api/v1")
register_exception_handlers(app)
