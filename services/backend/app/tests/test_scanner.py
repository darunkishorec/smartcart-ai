from fastapi.testclient import TestClient

from app.main import app


def _post(client: TestClient, payload: dict) -> dict:
    response = client.post("/api/v1/scanner/events", json=payload)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["success"] is True
    return body["data"]


def test_scan_known_barcode_returns_product() -> None:
    with TestClient(app) as client:
        data = _post(client, {"eventId": "evt-known-1", "barcode": "8900000000012", "frameConfirmations": 2})
        assert data["status"] == "PRODUCT_FOUND"
        assert data["product"]["sku"] == "TEST-001"
        assert data["product"]["barcode"] == "8900000000012"
        assert data["duplicate"] is False


def test_scan_unknown_barcode_returns_unknown_product() -> None:
    with TestClient(app) as client:
        data = _post(client, {"eventId": "evt-unknown-1", "barcode": "12345670"})
        assert data["status"] == "UNKNOWN_PRODUCT"
        assert data["product"] is None


def test_scan_invalid_barcode_is_recorded() -> None:
    with TestClient(app) as client:
        data = _post(client, {"eventId": "evt-invalid-1", "barcode": "123"})
        assert data["status"] == "INVALID_BARCODE"
        assert data["product"] is None


def test_duplicate_event_id_is_idempotent() -> None:
    payload = {"eventId": "evt-dupe-1", "barcode": "8900000000012"}
    with TestClient(app) as client:
        first = _post(client, payload)
        second = _post(client, payload)
        assert first["status"] == "PRODUCT_FOUND"
        assert second["duplicate"] is True
        assert second["eventId"] == first["eventId"]
        assert second["product"]["sku"] == "TEST-001"


def test_representing_same_product_creates_new_scan() -> None:
    with TestClient(app) as client:
        first = _post(client, {"eventId": "evt-repeat-1", "barcode": "8900000000012"})
        second = _post(client, {"eventId": "evt-repeat-2", "barcode": "8900000000012"})
        assert first["status"] == second["status"] == "PRODUCT_FOUND"
        assert second["duplicate"] is False
        assert second["eventId"] != first["eventId"]


def test_code128_payload_is_accepted_for_lookup() -> None:
    with TestClient(app) as client:
        data = _post(client, {"eventId": "evt-code128-1", "barcode": "SMARTCART-001", "barcodeFormat": "CODE128"})
        assert data["status"] == "UNKNOWN_PRODUCT"
        assert data["barcodeFormat"] == "CODE128"
