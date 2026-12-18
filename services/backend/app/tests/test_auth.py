import uuid

from fastapi.testclient import TestClient

from app.main import app

CUSTOMER_EMAIL = "customer@example.com"
ADMIN_EMAIL = "admin@example.com"
PASSWORD = "test-password"


def _login(client: TestClient, email: str, password: str = PASSWORD) -> dict:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()["data"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_login_and_me() -> None:
    email = f"user-{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        registered = client.post(
            "/api/v1/auth/register",
            json={"name": "New Customer", "email": email, "password": "password123", "phone": "555"},
        )
        assert registered.status_code == 200
        data = registered.json()["data"]
        assert data["user"]["roles"] == ["CUSTOMER"]
        assert data["accessToken"]
        assert data["refreshToken"]

        duplicate = client.post(
            "/api/v1/auth/register",
            json={"name": "Duplicate", "email": email, "password": "password123"},
        )
        assert duplicate.status_code == 409

        me = client.get("/api/v1/users/me", headers=_auth(data["accessToken"]))
        assert me.status_code == 200
        assert me.json()["data"]["email"] == email

        bad_login = client.post("/api/v1/auth/login", json={"email": email, "password": "wrong-password"})
        assert bad_login.status_code == 401


def test_refresh_rotates_and_logout_revokes() -> None:
    with TestClient(app) as client:
        tokens = _login(client, CUSTOMER_EMAIL)
        old_refresh = tokens["refreshToken"]

        refreshed = client.post("/api/v1/auth/refresh", json={"refreshToken": old_refresh})
        assert refreshed.status_code == 200
        new_tokens = refreshed.json()["data"]
        assert new_tokens["accessToken"] != tokens["accessToken"]

        reused = client.post("/api/v1/auth/refresh", json={"refreshToken": old_refresh})
        assert reused.status_code == 401

        logout = client.post("/api/v1/auth/logout", json={"refreshToken": new_tokens["refreshToken"]})
        assert logout.status_code == 200
        assert logout.json()["success"] is True

        after_logout = client.post("/api/v1/auth/refresh", json={"refreshToken": new_tokens["refreshToken"]})
        assert after_logout.status_code == 401


def test_role_based_access() -> None:
    with TestClient(app) as client:
        assert client.get("/api/v1/users/me").status_code == 401

        customer = _login(client, CUSTOMER_EMAIL)
        denied = client.get("/api/v1/admin/products", headers=_auth(customer["accessToken"]))
        assert denied.status_code == 403

        admin = _login(client, ADMIN_EMAIL)
        allowed = client.get("/api/v1/admin/products", headers=_auth(admin["accessToken"]))
        assert allowed.status_code == 200
