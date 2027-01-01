import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.rate_limit import limiter
from app.main import app

CUSTOMER_EMAIL = "customer@example.com"
PASSWORD = "test-password"
STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
TROLLEY_CODE = "SEC-TEST-1"


@pytest.fixture(autouse=True)
def _reset_limiter():
    limiter.reset()
    yield
    limiter.reset()


def _login(client: TestClient) -> dict[str, str]:
    response = client.post("/api/v1/auth/login", json={"email": CUSTOMER_EMAIL, "password": PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['data']['accessToken']}"}


def test_security_headers_present() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.headers["X-Content-Type-Options"] == "nosniff"
        assert response.headers["X-Frame-Options"] == "DENY"
        assert response.headers["Referrer-Policy"] == "no-referrer"
        assert "no-store" in response.headers["Cache-Control"]


def test_pair_rejects_invalid_token() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/payments/pair",
            json={"token": "not-a-real-token-000000000000", "deviceLabel": "test"},
        )
        # 404 INVALID_QR (token too short may 422 — both are rejections)
        assert response.status_code in (404, 422)


def test_pair_rate_limited() -> None:
    with TestClient(app) as client:
        codes = {
            client.post(
                "/api/v1/payments/pair",
                json={"token": f"invalid-token-{i:020d}", "deviceLabel": "test"},
            ).status_code
            for i in range(31)
        }
        assert 429 in codes


def test_login_rate_limited() -> None:
    with TestClient(app) as client:
        codes = {
            client.post(
                "/api/v1/auth/login",
                json={"email": "nobody@example.com", "password": "wrong"},
            ).status_code
            for _ in range(21)
        }
        assert 429 in codes


def test_outcome_rejects_unknown_viewer_token() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/payments/viewer/nonexistent-viewer-token/outcome",
            json={"result": "SUCCESS"},
        )
        assert response.status_code == 404
