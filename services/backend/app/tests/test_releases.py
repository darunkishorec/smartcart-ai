import uuid

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.main import app
from app.models.store import Trolley

STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
ADMIN_EMAIL = "admin@example.com"
PASSWORD = "test-password"
SHA = "a" * 64
SIG = "c2lnbmF0dXJlLWJsb2I="


def _token(client: TestClient, email: str, password: str = PASSWORD) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["data"]["accessToken"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _make_trolley(code: str) -> uuid.UUID:
    trolley_id = uuid.uuid4()
    db = SessionLocal()
    try:
        db.add(Trolley(id=trolley_id, trolley_code=code, store_id=STORE_ID, status="AVAILABLE"))
        db.commit()
    finally:
        db.close()
    return trolley_id


def _release_payload(version: str, **overrides) -> dict:
    payload = {
        "version": version,
        "channel": "stable",
        "releaseNotes": "Bug fixes and improvements",
        "artifactUrl": "https://releases.smartcart.dev/pkg.zip",
        "artifactSha256": SHA,
        "artifactSignature": SIG,
    }
    payload.update(overrides)
    return payload


def test_release_lifecycle_and_device_heartbeat() -> None:
    code = f"REL-{uuid.uuid4().hex[:6].upper()}"
    trolley_id = _make_trolley(code)

    with TestClient(app) as client:
        token = _token(client, ADMIN_EMAIL)

        # Validation: bad semver / sha / url rejected.
        for bad in [
            _release_payload("not-a-version"),
            _release_payload("1.2.3", artifactSha256="xyz"),
            _release_payload("1.2.3", artifactUrl="javascript:alert(1)"),
        ]:
            res = client.post("/api/v1/admin/releases", headers=_auth(token), json=bad)
            assert res.status_code == 422, res.text

        version = f"1.{uuid.uuid4().int % 1000}.{uuid.uuid4().int % 10}"
        created = client.post("/api/v1/admin/releases", headers=_auth(token), json=_release_payload(version))
        assert created.status_code == 200, created.text
        release = created.json()["data"]
        assert release["status"] == "DRAFT"
        release_id = release["id"]

        # Duplicate version rejected.
        dup = client.post("/api/v1/admin/releases", headers=_auth(token), json=_release_payload(version))
        assert dup.status_code == 409

        # Publish requires a signature.
        unsigned = client.post(
            "/api/v1/admin/releases",
            headers=_auth(token),
            json=_release_payload(f"2.{uuid.uuid4().int % 1000}.0", artifactSignature=None),
        )
        unsigned_id = unsigned.json()["data"]["id"]
        pub = client.post(f"/api/v1/admin/releases/{unsigned_id}/publish", headers=_auth(token))
        assert pub.status_code == 422
        assert pub.json()["errorCode"] == "UNSIGNED_ARTIFACT"

        published = client.post(f"/api/v1/admin/releases/{release_id}/publish", headers=_auth(token))
        assert published.status_code == 200, published.text
        assert published.json()["data"]["status"] == "PUBLISHED"

        # Deploy to the single trolley.
        dep = client.post(
            "/api/v1/admin/deployments",
            headers=_auth(token),
            json={"releaseId": release_id, "trolleyIds": [str(trolley_id)]},
        )
        assert dep.status_code == 200, dep.text
        deployments = dep.json()["data"]
        assert len(deployments) == 1
        assert deployments[0]["status"] == "PENDING"
        deployment_id = deployments[0]["id"]

        # Customer token can heartbeat (device channel is any authenticated user).
        cust_token = _token(client, "customer@example.com")
        hb = client.post(
            "/api/v1/devices/heartbeat",
            headers=_auth(cust_token),
            json={"trolleyCode": code, "appVersion": "1.0.0"},
        )
        assert hb.status_code == 200, hb.text
        update = hb.json()["data"]["update"]
        assert update["available"] is True
        assert update["version"] == version
        assert update["deploymentId"] == deployment_id

        # Second heartbeat: deployment now NOTIFIED.
        deps = client.get(f"/api/v1/admin/deployments?trolleyId={trolley_id}", headers=_auth(token))
        assert deps.json()["data"]["content"][0]["status"] == "NOTIFIED"

        # Device reports successful install.
        hb2 = client.post(
            "/api/v1/devices/heartbeat",
            headers=_auth(cust_token),
            json={
                "trolleyCode": code,
                "appVersion": version,
                "deploymentId": deployment_id,
                "updateStatus": "INSTALLED",
            },
        )
        assert hb2.status_code == 200, hb2.text
        assert hb2.json()["data"]["update"]["available"] is False

        deps = client.get(f"/api/v1/admin/deployments?trolleyId={trolley_id}", headers=_auth(token))
        row = deps.json()["data"]["content"][0]
        assert row["status"] == "INSTALLED"
        assert row["installedAt"] is not None


def test_release_admin_only_mutations() -> None:
    with TestClient(app) as client:
        cust_token = _token(client, "customer@example.com")
        res = client.post(
            "/api/v1/admin/releases",
            headers=_auth(cust_token),
            json=_release_payload("9.9.9"),
        )
        assert res.status_code == 403

        # Unauthenticated heartbeat rejected.
        hb = client.post("/api/v1/devices/heartbeat", json={"trolleyCode": "X", "appVersion": "1.0.0"})
        assert hb.status_code == 401
