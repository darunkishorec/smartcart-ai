from fastapi.testclient import TestClient

from app.main import app


def test_list_products_returns_page() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/products", params={"size": 10})
        assert response.status_code == 200
        body = response.json()
        assert body["success"] is True
        data = body["data"]
        assert data["page"] == 1
        assert data["size"] == 10
        assert data["totalElements"] >= 1
        assert len(data["content"]) >= 1
        first = data["content"][0]
        assert first["productName"] == "Test Milk 1L"
        assert first["effectivePriceMinor"] == 6800
        assert first["inStock"] is True


def test_product_search() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/products/search", params={"q": "milk"})
        assert response.status_code == 200
        body = response.json()
        assert body["data"]["totalElements"] >= 1


def test_get_product_by_barcode() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/products/barcode/8900000000012")
        assert response.status_code == 200
        body = response.json()
        assert body["success"] is True
        assert body["data"]["barcode"] == "8900000000012"
        assert body["data"]["sku"] == "TEST-001"


def test_unknown_barcode_returns_404() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/products/barcode/0000000000000")
        assert response.status_code == 404
        body = response.json()
        assert body["success"] is False
        assert body["errorCode"] == "PRODUCT_NOT_FOUND"
