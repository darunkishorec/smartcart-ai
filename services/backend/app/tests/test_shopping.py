import uuid

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.main import app
from app.models.store import Trolley

STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
PRODUCT_ID = uuid.UUID("30000000-0000-0000-0000-000000000001")
PASSWORD = "test-password"


def _customer_token(client: TestClient) -> str:
    email = f"shopper-{uuid.uuid4().hex[:8]}@example.com"
    registered = client.post(
        "/api/v1/auth/register",
        json={"name": "Shopper", "email": email, "password": PASSWORD},
    )
    assert registered.status_code == 200
    return registered.json()["data"]["accessToken"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _trolley() -> str:
    trolley_id = uuid.uuid4()
    db = SessionLocal()
    try:
        db.add(Trolley(id=trolley_id, trolley_code=f"T-{trolley_id.hex[:6]}", store_id=STORE_ID, status="AVAILABLE"))
        db.commit()
    finally:
        db.close()
    return str(trolley_id)


def _start_session(client: TestClient, token: str) -> dict:
    response = client.post(
        "/api/v1/sessions",
        headers=_auth(token),
        json={"trolleyId": _trolley(), "storeId": str(STORE_ID)},
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]


def test_session_cart_update_and_checkout() -> None:
    with TestClient(app) as client:
        token = _customer_token(client)
        session = _start_session(client, token)
        session_id = session["id"]
        assert session["status"] == "ACTIVE"

        empty = client.get(f"/api/v1/sessions/{session_id}/cart", headers=_auth(token))
        assert empty.status_code == 200
        assert empty.json()["data"]["itemCount"] == 0

        added = client.post(
            f"/api/v1/sessions/{session_id}/cart/items",
            headers=_auth(token),
            json={"productId": str(PRODUCT_ID), "quantity": 2},
        )
        assert added.status_code == 200, added.text
        cart = added.json()["data"]
        assert cart["itemCount"] == 2
        assert cart["subtotalMinor"] == 13600
        item_id = cart["items"][0]["id"]

        added_again = client.post(
            f"/api/v1/sessions/{session_id}/cart/items",
            headers=_auth(token),
            json={"productId": str(PRODUCT_ID), "quantity": 1},
        )
        assert added_again.status_code == 200
        assert added_again.json()["data"]["itemCount"] == 3

        updated = client.put(f"/api/v1/cart/items/{item_id}", headers=_auth(token), json={"quantity": 1})
        assert updated.status_code == 200
        assert updated.json()["data"]["subtotalMinor"] == 6800

        checkout = client.post(f"/api/v1/sessions/{session_id}/checkout", headers=_auth(token))
        assert checkout.status_code == 200, checkout.text
        order = checkout.json()["data"]
        assert order["status"] == "PAID"
        assert order["totalMinor"] == 6800
        assert order["items"][0]["productName"] == "Test Milk 1L"

        duplicate = client.post(f"/api/v1/sessions/{session_id}/checkout", headers=_auth(token))
        assert duplicate.status_code == 200
        assert duplicate.json()["data"]["id"] == order["id"]

        orders = client.get("/api/v1/orders", headers=_auth(token))
        assert orders.status_code == 200
        assert any(item["id"] == order["id"] for item in orders.json()["data"]["content"])


def test_cart_rejects_insufficient_stock() -> None:
    with TestClient(app) as client:
        token = _customer_token(client)
        session = _start_session(client, token)
        response = client.post(
            f"/api/v1/sessions/{session['id']}/cart/items",
            headers=_auth(token),
            json={"productId": str(PRODUCT_ID), "quantity": 999},
        )
        assert response.status_code == 409
        assert response.json()["errorCode"] == "INSUFFICIENT_STOCK"


def test_session_end_and_cart_access() -> None:
    with TestClient(app) as client:
        token = _customer_token(client)
        session = _start_session(client, token)
        ended = client.post(f"/api/v1/sessions/{session['id']}/end", headers=_auth(token))
        assert ended.status_code == 200
        assert ended.json()["data"]["status"] == "COMPLETED"

        other = _customer_token(client)
        denied = client.get(f"/api/v1/sessions/{session['id']}/cart", headers=_auth(other))
        assert denied.status_code == 403
