import uuid

from fastapi.testclient import TestClient

from app.main import app

STORE_ID = "10000000-0000-0000-0000-000000000001"
CATEGORY_ID = "20000000-0000-0000-0000-000000000001"
ADMIN_EMAIL = "admin@example.com"
PASSWORD = "test-password"


def _admin_token(client: TestClient) -> str:
    response = client.post("/api/v1/auth/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})
    assert response.status_code == 200
    return response.json()["data"]["accessToken"]


def test_admin_product_inventory_lifecycle() -> None:
    suffix = uuid.uuid4().hex[:8]
    sku = f"ADM-{suffix}"
    barcode = f"890{suffix[:9]}"
    payload = {
        "productName": f"Admin Product {suffix}",
        "sku": sku,
        "barcode": barcode,
        "categoryId": CATEGORY_ID,
        "price": 10.00,
        "tags": ["admin-test"],
        "status": "ACTIVE",
    }

    with TestClient(app) as client:
        token = _admin_token(client)
        headers = {"Authorization": f"Bearer {token}"}

        created = client.post("/api/v1/admin/products", json=payload, headers=headers)
        assert created.status_code == 200
        product = created.json()["data"]
        product_id = product["id"]
        assert product["effectivePriceMinor"] == 1000

        duplicate = client.post("/api/v1/admin/products", json=payload, headers=headers)
        assert duplicate.status_code == 409

        updated_payload = {**payload, "price": 12.00, "discountPrice": 9.99, "productName": f"Admin Product {suffix} v2"}
        updated = client.put(f"/api/v1/admin/products/{product_id}", json=updated_payload, headers=headers)
        assert updated.status_code == 200
        assert updated.json()["data"]["effectivePriceMinor"] == 999

        inventory_payload = {
            "storeId": STORE_ID,
            "productId": product_id,
            "availableQuantity": 5,
            "reorderLevel": 2,
        }
        inventory = client.post("/api/v1/admin/inventory", json=inventory_payload, headers=headers)
        assert inventory.status_code == 200
        inventory_id = inventory.json()["data"]["id"]
        assert inventory.json()["data"]["lowStock"] is False

        adjusted = client.post(
            f"/api/v1/admin/inventory/{inventory_id}/adjust",
            json={"delta": -6, "reason": "DAMAGE"},
            headers=headers,
        )
        assert adjusted.status_code == 422

        adjusted = client.post(
            f"/api/v1/admin/inventory/{inventory_id}/adjust",
            json={"delta": 3, "reason": "RESTOCK"},
            headers=headers,
        )
        assert adjusted.status_code == 200
        assert adjusted.json()["data"]["availableQuantity"] == 8

        deleted = client.delete(f"/api/v1/admin/products/{product_id}", headers=headers)
        assert deleted.status_code == 200

        public = client.get(f"/api/v1/products/{product_id}")
        assert public.status_code == 404

        inactive = client.get("/api/v1/admin/products", params={"status": "INACTIVE", "q": sku}, headers=headers)
        assert inactive.status_code == 200
        assert inactive.json()["data"]["totalElements"] >= 1
