from fastapi.testclient import TestClient

from app.main import app

CUSTOMER_EMAIL = "customer@example.com"
PASSWORD = "test-password"


def _login(client: TestClient, email: str = CUSTOMER_EMAIL, password: str = PASSWORD) -> dict:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()["data"]


def test_security_headers_on_health() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.headers["X-Content-Type-Options"] == "nosniff"
        assert response.headers["X-Frame-Options"] == "DENY"
        assert response.headers["Referrer-Policy"] == "no-referrer"


def test_ai_endpoints_require_auth() -> None:
    with TestClient(app) as client:
        recommendations = client.get(
            "/api/v1/ai/recommendations/cart",
            params={"sessionId": "00000000-0000-0000-0000-000000000000"},
        )
        assert recommendations.status_code == 401

        assistant = client.post("/api/v1/ai/assistant/chat", json={"message": "hello"})
        assert assistant.status_code == 401


def test_assistant_returns_unavailable_without_ai_key() -> None:
    with TestClient(app) as client:
        tokens = _login(client)
        response = client.post(
            "/api/v1/ai/assistant/chat",
            headers={"Authorization": f"Bearer {tokens['accessToken']}"},
            json={"message": "What should I buy?"},
        )
        assert response.status_code == 503
        assert "AI_UNAVAILABLE" in response.text


def test_auth_endpoints_send_no_store() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/auth/login",
            json={"email": CUSTOMER_EMAIL, "password": "wrong-password"},
        )
        assert response.status_code == 401
        assert response.headers.get("Cache-Control") == "no-store"
