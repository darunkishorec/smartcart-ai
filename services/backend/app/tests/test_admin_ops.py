import uuid

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.main import app
from app.models.store import Trolley

STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
ADMIN_EMAIL = "admin@example.com"
PASSWORD = "test-password"


def _token(client: TestClient, email: str, password: str = PASSWORD) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["data"]["accessToken"]


def _admin() -> tuple[TestClient, str]:
    client = TestClient(app)
    return client, _token(client, ADMIN_EMAIL)


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_admin_stats_and_trolleys() -> None:
    trolley_id = uuid.uuid4()
    code = f"AD-{trolley_id.hex[:6].upper()}"
    db = SessionLocal()
    try:
        db.add(Trolley(id=trolley_id, trolley_code=code, store_id=STORE_ID, status="AVAILABLE"))
        db.commit()
    finally:
        db.close()

    with TestClient(app) as client:
        token = _token(client, ADMIN_EMAIL)

        stats = client.get("/api/v1/admin/stats", headers=_auth(token))
        assert stats.status_code == 200, stats.text
        data = stats.json()["data"]
        assert data["trolleysTotal"] >= 1
        assert "revenueLast7Days" in data and len(data["revenueLast7Days"]) == 7

        trolleys = client.get("/api/v1/admin/trolleys?size=100", headers=_auth(token))
        assert trolleys.status_code == 200, trolleys.text
        match = next((t for t in trolleys.json()["data"]["content"] if t["trolleyCode"] == code), None)
        assert match is not None
        assert match["activeSession"] is None

        created = client.post(
            "/api/v1/admin/trolleys",
            headers=_auth(token),
            json={"trolleyCode": f"NEW-{uuid.uuid4().hex[:6].upper()}", "storeId": str(STORE_ID)},
        )
        assert created.status_code == 200, created.text
        new_id = created.json()["data"]["id"]
        assert created.json()["data"]["status"] == "AVAILABLE"

        updated = client.put(
            f"/api/v1/admin/trolleys/{new_id}",
            headers=_auth(token),
            json={"status": "MAINTENANCE"},
        )
        assert updated.status_code == 200
        assert updated.json()["data"]["status"] == "MAINTENANCE"

        bad = client.put(
            f"/api/v1/admin/trolleys/{new_id}",
            headers=_auth(token),
            json={"status": "BOGUS"},
        )
        assert bad.status_code == 422

        positioned = client.put(
            f"/api/v1/admin/trolleys/{new_id}/position",
            headers=_auth(token),
            json={"x": 1.5, "y": 2.5, "heading": 90},
        )
        assert positioned.status_code == 200
        assert positioned.json()["data"]["positionX"] == 1.5


def test_admin_orders_and_customers() -> None:
    with TestClient(app) as client:
        token = _token(client, ADMIN_EMAIL)

        orders = client.get("/api/v1/admin/orders?size=10", headers=_auth(token))
        assert orders.status_code == 200, orders.text
        page = orders.json()["data"]
        assert "content" in page and "totalElements" in page

        customers = client.get("/api/v1/admin/customers?size=10", headers=_auth(token))
        assert customers.status_code == 200, customers.text
        content = customers.json()["data"]["content"]
        assert all("CUSTOMER" in c["roles"] for c in content)


def test_admin_trolley_monitoring() -> None:
    trolley_id = uuid.uuid4()
    code = f"MON-{trolley_id.hex[:6].upper()}"
    db = SessionLocal()
    try:
        db.add(Trolley(id=trolley_id, trolley_code=code, store_id=STORE_ID, status="AVAILABLE"))
        db.commit()
    finally:
        db.close()

    with TestClient(app) as client:
        token = _token(client, ADMIN_EMAIL)

        res = client.get(f"/api/v1/admin/trolleys/{trolley_id}/monitoring", headers=_auth(token))
        assert res.status_code == 200, res.text
        data = res.json()["data"]
        assert data["trolley"]["trolleyCode"] == code
        assert data["session"] is None
        assert data["cart"] is None
        assert data["recentScans"] == []
        assert data["online"] is False

        missing = client.get(f"/api/v1/admin/trolleys/{uuid.uuid4()}/monitoring", headers=_auth(token))
        assert missing.status_code == 404


def test_admin_endpoints_require_admin_role() -> None:
    with TestClient(app) as client:
        # Register a plain customer — admin routes must reject them.
        email = f"notadmin-{uuid.uuid4().hex[:8]}@example.com"
        registered = client.post(
            "/api/v1/auth/register",
            json={"name": "No Admin", "email": email, "password": PASSWORD},
        )
        assert registered.status_code == 200
        token = registered.json()["data"]["accessToken"]
        for path in ["/api/v1/admin/stats", "/api/v1/admin/trolleys", "/api/v1/admin/orders", "/api/v1/admin/customers"]:
            res = client.get(path, headers=_auth(token))
            assert res.status_code == 403, f"{path} returned {res.status_code}"
