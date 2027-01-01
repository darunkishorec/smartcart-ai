"""Lightweight in-memory sliding-window rate limiter.

Single-process scope — appropriate for the demo deployment. For
multi-instance production this must move to Redis or the edge.
"""

import time
from collections import defaultdict, deque

from fastapi import Depends, Request

from app.core.exceptions import APIException


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, window_seconds: int) -> None:
        now = time.monotonic()
        hits = self._hits[key]
        while hits and now - hits[0] > window_seconds:
            hits.popleft()
        if len(hits) >= limit:
            retry = int(window_seconds - (now - hits[0])) + 1
            raise APIException(
                429,
                "RATE_LIMITED",
                f"Too many requests — retry in {retry}s",
            )
        hits.append(now)

    def reset(self) -> None:
        """Test hook — clears all buckets."""
        self._hits.clear()


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(scope: str, limit: int, window_seconds: int = 60):
    """FastAPI dependency factory: rate-limit by client IP per scope."""

    def dependency(request: Request) -> None:
        limiter.check(f"{scope}:{client_ip(request)}", limit, window_seconds)

    return Depends(dependency)
