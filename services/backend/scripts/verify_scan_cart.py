"""End-to-end scan -> product -> cart -> checkout verification for test barcodes.

Run from services/backend after seed_test_products.py and generate_test_barcodes.py:
    ./.venv/Scripts/python.exe scripts/verify_scan_cart.py
"""

import json
import sys
import uuid
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.database import SessionLocal
from app.main import app
from app.models.store import Store, Trolley
from test_barcode_products import STORE_CODE, TEST_PRODUCTS, UNKNOWN_EAN13

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test-assets" / "scan_cart_results.json"
EMAIL = "customer@smartcart.demo"
PASSWORD = "demo1234"


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def scan(client: TestClient, session_id: str, trolley_id: str, event_id: str, barcode: str) -> dict:
    response = client.post(
        "/api/v1/scanner/events",
        json={
            "eventId": event_id,
            "barcode": barcode,
            "barcodeFormat": "EAN13",
            "frameConfirmations": 2,
            "confidence": 0.99,
            "shoppingSessionId": session_id,
            "trolleyId": trolley_id,
            "payload": {"source": "verify-scan-cart"},
        },
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]


def add_item(client: TestClient, token: str, session_id: str, product_id: str, quantity: int = 1) -> dict:
    response = client.post(
        f"/api/v1/sessions/{session_id}/cart/items",
        headers=auth(token),
        json={"productId": product_id, "quantity": quantity},
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]


def main() -> int:
    db = SessionLocal()
    try:
        store = db.scalar(select(Store).where(Store.store_code == STORE_CODE)) or db.scalar(select(Store).limit(1))
        trolley = db.scalar(select(Trolley).where(Trolley.store_id == store.id, Trolley.trolley_code == "A-102"))
        if trolley is None:
            trolley = db.scalar(select(Trolley).where(Trolley.store_id == store.id).limit(1))
        assert store is not None and trolley is not None
        store_id, trolley_id = str(store.id), str(trolley.id)
    finally:
        db.close()

    results = {"store": store_id, "trolley": trolley_id, "scans": [], "checks": {}, "passed": False}
    with TestClient(app) as client:
        login = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": PASSWORD})
        assert login.status_code == 200, login.text
        token = login.json()["data"]["accessToken"]

        active = client.get("/api/v1/sessions/active", headers=auth(token))
        if active.status_code == 200:
            client.post(f"/api/v1/sessions/{active.json()['data']['id']}/end", headers=auth(token))

        session = client.post(
            "/api/v1/sessions",
            headers=auth(token),
            json={"storeId": store_id, "trolleyId": trolley_id},
        )
        assert session.status_code == 200, session.text
        session_id = session.json()["data"]["id"]

        cart = None
        expected_subtotal = Decimal("0")
        expected_items = 0
        for index, item in enumerate(TEST_PRODUCTS, start=1):
            event_id = f"verify-scan-{index:02d}"
            scan_result = scan(client, session_id, trolley_id, event_id, item["barcode"])
            duplicate = scan(client, session_id, trolley_id, event_id, item["barcode"])
            assert scan_result["status"] == "PRODUCT_FOUND", scan_result
            assert scan_result["product"]["id"] == item["id"]
            assert scan_result["product"]["productName"] == item["product_name"]
            assert duplicate["duplicate"] is True and duplicate["eventId"] == event_id

            quantity = 2 if index == 1 else 1
            if index == 1:
                rearm = scan(client, session_id, trolley_id, "verify-scan-01-rearm", item["barcode"])
                assert rearm["status"] == "PRODUCT_FOUND" and rearm["duplicate"] is False
            cart = add_item(client, token, session_id, item["id"], quantity)
            expected_subtotal += Decimal(item["price"]) * quantity
            expected_items += quantity
            results["scans"].append(
                {
                    "index": index,
                    "barcode": item["barcode"],
                    "productName": item["product_name"],
                    "scanStatus": scan_result["status"],
                    "duplicatePrevented": duplicate["duplicate"],
                    "cartQuantity": quantity,
                    "cartItemCount": cart["itemCount"],
                    "cartSubtotal": cart["subtotal"],
                }
            )

        before_unknown = cart["itemCount"]
        unknown = scan(client, session_id, trolley_id, "verify-scan-unknown", UNKNOWN_EAN13)
        after_unknown = client.get(f"/api/v1/sessions/{session_id}/cart", headers=auth(token)).json()["data"]
        results["checks"]["unknownRejected"] = unknown["status"] == "UNKNOWN_PRODUCT" and unknown["product"] is None
        results["checks"]["unknownDidNotMutateCart"] = after_unknown["itemCount"] == before_unknown

        results["checks"]["cartItemCount"] = after_unknown["itemCount"] == expected_items
        results["checks"]["cartSubtotal"] = Decimal(after_unknown["subtotal"]) == expected_subtotal

        checkout = client.post(f"/api/v1/sessions/{session_id}/checkout", headers=auth(token))
        assert checkout.status_code == 200, checkout.text
        order = checkout.json()["data"]
        results["checks"]["checkoutTotal"] = Decimal(order["total"]) == expected_subtotal
        results["order"] = {"orderNumber": order["orderNumber"], "total": order["total"], "status": order["status"]}
        results["expected"] = {"itemCount": expected_items, "subtotal": str(expected_subtotal.quantize(Decimal("0.01")))}
        results["passed"] = all(results["checks"].values())

    OUT.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(json.dumps({"passed": results["passed"], "checks": results["checks"], "order": results.get("order")}, indent=2))
    print(f"Results: {OUT}")
    return 0 if results["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
