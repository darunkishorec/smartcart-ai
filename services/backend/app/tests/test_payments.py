import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.database import SessionLocal
from app.main import app
from app.models.payment import PaymentSession
from app.models.store import Trolley

CUSTOMER_EMAIL = "customer@example.com"
PASSWORD = "test-password"
STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
PRODUCT_ID = uuid.UUID("30000000-0000-0000-0000-000000000001")
TROLLEY_CODE = "PAY-TEST-1"


def _login(client: TestClient) -> dict[str, str]:
    response = client.post("/api/v1/auth/login", json={"email": CUSTOMER_EMAIL, "password": PASSWORD})
    assert response.status_code == 200
    token = response.json()["data"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def trolley_id() -> uuid.UUID:
    db = SessionLocal()
    try:
        trolley = db.scalar(
            select(Trolley).where(
                Trolley.store_id == STORE_ID, Trolley.trolley_code == TROLLEY_CODE
            )
        )
        if trolley is None:
            trolley = Trolley(trolley_code=TROLLEY_CODE, store_id=STORE_ID, status="AVAILABLE")
            db.add(trolley)
            db.commit()
        else:
            trolley.status = "AVAILABLE"
            db.commit()
        return trolley.id
    finally:
        db.close()


def _start_session(client: TestClient, headers: dict, trolley_id: uuid.UUID) -> str:
    response = client.post(
        "/api/v1/sessions",
        json={"trolleyId": str(trolley_id), "storeId": str(STORE_ID)},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]["id"]


def _checkout(client: TestClient, headers: dict, session_id: str) -> dict:
    response = client.post(f"/api/v1/sessions/{session_id}/checkout", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()["data"]


def _qr_token(qr_payload: str) -> str:
    return qr_payload.split("token=")[-1]


def test_full_pairing_flow(trolley_id: uuid.UUID) -> None:
    with TestClient(app) as client:
        headers = _login(client)
        session_id = _start_session(client, headers, trolley_id)

        # add item → cart
        add = client.post(
            f"/api/v1/sessions/{session_id}/cart/items",
            json={"productId": str(PRODUCT_ID), "quantity": 2},
            headers=headers,
        )
        assert add.status_code == 200, add.text
        cart = add.json()["data"]
        assert cart["itemCount"] == 2
        assert cart["subtotalMinor"] == 13600  # 68.00 × 2

        # checkout → order + payment session + QR payload
        checkout = _checkout(client, headers, session_id)
        payment = checkout["paymentSession"]
        assert payment["status"] == "PENDING"
        assert payment["qrPayload"].startswith("smartcart-pay://checkout?token=")
        assert checkout["totalMinor"] == 14280  # 13600 + 5% GST
        assert checkout["status"] == "PENDING"

        # mobile pairs with the QR token — no auth required
        token = _qr_token(payment["qrPayload"])
        pair = client.post(
            "/api/v1/payments/pair",
            json={"token": token, "deviceLabel": "Test Phone"},
        )
        assert pair.status_code == 200, pair.text
        paired = pair.json()["data"]
        assert paired["storeName"] == "Test Store"
        assert paired["totalMinor"] == 14280
        assert paired["orderNumber"] == checkout["orderNumber"]
        assert len(paired["items"]) == 1
        assert paired["items"][0]["name"] == "Test Milk 1L"
        viewer_token = paired["viewerToken"]

        # second device cannot take over the session
        second = client.post("/api/v1/payments/pair", json={"token": token})
        assert second.status_code == 409
        assert second.json()["errorCode"] == "SESSION_ALREADY_PAIRED"

        # viewer status polling works
        status = client.get(f"/api/v1/payments/viewer/{viewer_token}")
        assert status.status_code == 200
        assert status.json()["data"]["status"] == "PAIRED"

        # customer status shows PAIRED + QR payload for re-render
        cust = client.get(f"/api/v1/payments/{payment['id']}", headers=headers)
        assert cust.status_code == 200
        assert cust.json()["data"]["status"] == "PAIRED"
        assert cust.json()["data"]["qrPayload"] == payment["qrPayload"]


def test_invalid_and_expired_tokens(trolley_id: uuid.UUID) -> None:
    with TestClient(app) as client:
        headers = _login(client)
        bad = client.post("/api/v1/payments/pair", json={"token": "x" * 40})
        assert bad.status_code == 404
        assert bad.json()["errorCode"] == "INVALID_QR"

        session_id = _start_session(client, headers, trolley_id)
        client.post(
            f"/api/v1/sessions/{session_id}/cart/items",
            json={"productId": str(PRODUCT_ID), "quantity": 1},
            headers=headers,
        )
        checkout = _checkout(client, headers, session_id)
        payment_id = checkout["paymentSession"]["id"]

        # force expiry in the DB
        db = SessionLocal()
        try:
            ps = db.get(PaymentSession, uuid.UUID(payment_id))
            ps.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
            db.commit()
        finally:
            db.close()

        token = _qr_token(checkout["paymentSession"]["qrPayload"])
        expired = client.post("/api/v1/payments/pair", json={"token": token})
        assert expired.status_code == 410
        assert expired.json()["errorCode"] == "QR_EXPIRED"


def test_checkout_requires_items(trolley_id: uuid.UUID) -> None:
    with TestClient(app) as client:
        headers = _login(client)
        session_id = _start_session(client, headers, trolley_id)
        response = client.post(f"/api/v1/sessions/{session_id}/checkout", headers=headers)
        assert response.status_code == 409
        assert response.json()["errorCode"] == "CART_EMPTY"
