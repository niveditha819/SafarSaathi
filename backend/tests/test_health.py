from fastapi.testclient import TestClient

from app.main import app


def test_health_returns_ok_and_demo_mode() -> None:
    client = TestClient(app)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert isinstance(data["demoMode"], bool)
    assert isinstance(data["providers"], dict)
