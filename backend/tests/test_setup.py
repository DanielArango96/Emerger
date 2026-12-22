from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import verify_password
from app.modules.auth.models import User
from app.modules.auth.permissions import RoleName

VALID_PAYLOAD = {
    "email": "Admin@Example.com",
    "full_name": "Store Owner",
    "password": "a-long-secret-password",
}


def test_status_reports_setup_required_when_there_are_no_users(
    client: TestClient,
) -> None:
    response = client.get("/api/v1/setup/status")

    assert response.status_code == 200
    assert response.json() == {"setup_required": True}


def test_setup_creates_the_initial_administrator(
    client: TestClient, db_session: Session
) -> None:
    response = client.post("/api/v1/setup", json=VALID_PAYLOAD)

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "admin@example.com"
    assert body["full_name"] == "Store Owner"

    user = db_session.scalar(select(User).where(User.email == "admin@example.com"))
    assert user is not None
    assert user.role.name == RoleName.ADMIN.value
    assert user.is_active is True


def test_setup_response_never_exposes_the_password_or_its_hash(
    client: TestClient,
) -> None:
    response = client.post("/api/v1/setup", json=VALID_PAYLOAD)

    assert "password" not in response.json()
    assert "a-long-secret-password" not in response.text
    assert "argon2" not in response.text


def test_password_is_stored_as_an_argon2_hash(
    client: TestClient, db_session: Session
) -> None:
    client.post("/api/v1/setup", json=VALID_PAYLOAD)

    user = db_session.scalar(select(User).where(User.email == "admin@example.com"))
    assert user is not None
    assert user.password_hash != VALID_PAYLOAD["password"]
    assert verify_password(VALID_PAYLOAD["password"], user.password_hash) is True


def test_status_reports_setup_done_after_the_first_administrator(
    client: TestClient,
) -> None:
    client.post("/api/v1/setup", json=VALID_PAYLOAD)

    response = client.get("/api/v1/setup/status")

    assert response.json() == {"setup_required": False}


def test_setup_is_locked_after_the_first_administrator(client: TestClient) -> None:
    client.post("/api/v1/setup", json=VALID_PAYLOAD)

    second = client.post(
        "/api/v1/setup",
        json={**VALID_PAYLOAD, "email": "other@example.com"},
    )

    assert second.status_code == 409
    assert second.json()["code"] == "conflict"


def test_setup_rejects_a_short_password_without_echoing_it(
    client: TestClient,
) -> None:
    response = client.post("/api/v1/setup", json={**VALID_PAYLOAD, "password": "short"})

    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert "short" not in str(response.json()["details"])


def test_setup_rejects_an_invalid_email(client: TestClient) -> None:
    response = client.post(
        "/api/v1/setup", json={**VALID_PAYLOAD, "email": "not-an-email"}
    )

    assert response.status_code == 422


def test_setup_rejects_missing_fields(client: TestClient) -> None:
    response = client.post("/api/v1/setup", json={"email": "admin@example.com"})

    assert response.status_code == 422
