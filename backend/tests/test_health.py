from collections.abc import Iterator
from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.main import app


def test_health_reports_database_up(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "up"
    assert body["app"] == "Emerger API"


def test_health_reports_database_down(client: TestClient) -> None:
    broken = MagicMock(spec=Session)
    broken.execute.side_effect = OperationalError("SELECT 1", {}, Exception("db down"))

    def override() -> Iterator[Session]:
        yield broken

    app.dependency_overrides[get_db] = override
    try:
        response = client.get("/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "degraded"
    assert body["database"] == "down"
