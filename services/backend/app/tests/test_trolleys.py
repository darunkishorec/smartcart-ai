import uuid

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.main import app
from app.models.store import Trolley

STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
PASSWORD = "test-password"


def _customer_token(client: TestClient) -> str:
    email = f"trolley-shopper-{uuid.uuid4().hex[:8]}@example.com"
    registered = client.post(
        "/api/v1/auth/register",
        json={"name": "Trolley Shopper", "email": email, "password": PASSWORD},
    )
    assert registered.status_code == 200
    return registered.json()["data"]["accessToken"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _seed_trolley() -> tuple[str, str]:
    trolley_id = uuid.uuid4()
    code = f"TL-{trolley_id.hex[:6].upper()}"
    db = SessionLocal()
    try:
        db.add(Trolley(id=trolley_id, trolley_code=code, store_id=STORE_ID, status="AVAILABLE"))
        db.commit()
    finally:
        db.close()
    return str(trolley_id), code


def test_trolleys_list_filter_and_get() -> None:
    trolley_id, code = _seed_trolley()
    with TestClient(app) as client:
        token = _customer_token(client)

        listed = client.get("/api/v1/trolleys?size=100", headers=_auth(token))
        assert listed.status_code == 200, listed.text
        page = listed.json()["data"]
        match = next((t for t in page["content"] if t["trolleyCode"] == code), None)
        assert match is not None
        assert match["storeId"] == str(STORE_ID)
        assert match["status"] == "AVAILABLE"

        filtered = client.get(f"/api/v1/trolleys?storeId={STORE_ID}&size=100", headers=_auth(token))
        assert filtered.status_code == 200
        assert any(t["trolleyCode"] == code for t in filtered.json()["data"]["content"])

        other_store = client.get(f"/api/v1/trolleys?storeId={uuid.uuid4()}", headers=_auth(token))
        assert other_store.status_code == 200
        assert all(t["trolleyCode"] != code for t in other_store.json()["data"]["content"])

        fetched = client.get(f"/api/v1/trolleys/{trolley_id}", headers=_auth(token))
        assert fetched.status_code == 200
        assert fetched.json()["data"]["trolleyCode"] == code

        missing = client.get(f"/api/v1/trolleys/{uuid.uuid4()}", headers=_auth(token))
        assert missing.status_code == 404


def test_trolleys_require_auth() -> None:
    with TestClient(app) as client:
        assert client.get("/api/v1/trolleys").status_code == 401
