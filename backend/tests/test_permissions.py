import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import get_db
from app.main import create_app
from app.modules.auth.dependencies import CurrentUser, require_permission
from app.modules.auth.models import Role, User
from app.modules.auth.permissions import PermissionCode, RoleName
from app.modules.auth.tokens import ALGORITHM, create_access_token

PASSWORD = "correct-horse-battery"
SETTINGS = get_settings()


@pytest.fixture
def app(db_session: Session) -> Iterator[FastAPI]:
    application = create_app()

    @application.get("/_test/whoami")
    def whoami(user: CurrentUser) -> dict[str, str]:
        return {"email": user.email}

    @application.get("/_test/users-only")
    def users_only(
        user: User = Depends(require_permission(PermissionCode.USERS_MANAGE)),
    ) -> dict[str, str]:
        return {"email": user.email}

    @application.get("/_test/sell")
    def sell(
        user: User = Depends(require_permission(PermissionCode.SALES_CREATE)),
    ) -> dict[str, str]:
        return {"email": user.email}

    def override_get_db() -> Iterator[Session]:
        yield db_session

    application.dependency_overrides[get_db] = override_get_db
    yield application
    application.dependency_overrides.clear()


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    return TestClient(app)


def make_user(session: Session, role_name: RoleName, *, active: bool = True) -> User:
    role = session.scalar(select(Role).where(Role.name == role_name.value))
    assert role is not None
    user = User(
        email=f"{role_name.value}-{uuid.uuid4().hex[:8]}@example.com",
        full_name="Test",
        password_hash=hash_password(PASSWORD),
        role_id=role.id,
        is_active=active,
    )
    session.add(user)
    session.flush()
    return user


def bearer(user: User) -> dict[str, str]:
    token, _ = create_access_token(user.id, SETTINGS)
    return {"Authorization": f"Bearer {token}"}


def claims(**overrides: Any) -> dict[str, Any]:
    now = datetime.now(UTC)
    base: dict[str, Any] = {
        "sub": str(uuid.uuid4()),
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    base.update(overrides)
    return base


def test_request_without_a_token_is_unauthorized(client: TestClient) -> None:
    response = client.get("/_test/whoami")

    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"
    assert response.headers["www-authenticate"] == "Bearer"


def test_garbage_token_is_unauthorized(client: TestClient) -> None:
    response = client.get("/_test/whoami", headers={"Authorization": "Bearer nonsense"})

    assert response.status_code == 401


def test_wrong_scheme_is_unauthorized(client: TestClient) -> None:
    response = client.get("/_test/whoami", headers={"Authorization": "Basic abc"})

    assert response.status_code == 401


def test_expired_token_is_unauthorized(client: TestClient, db_session: Session) -> None:
    user = make_user(db_session, RoleName.CASHIER)
    old = datetime.now(UTC) - timedelta(hours=1)
    token, _ = create_access_token(user.id, SETTINGS, now=old)

    response = client.get("/_test/whoami", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401


def test_token_for_a_user_that_does_not_exist_is_unauthorized(
    client: TestClient,
) -> None:
    token = jwt.encode(
        claims(), SETTINGS.jwt_secret.get_secret_value(), algorithm=ALGORITHM
    )

    response = client.get("/_test/whoami", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401


def test_valid_token_identifies_the_user(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.CASHIER)

    response = client.get("/_test/whoami", headers=bearer(user))

    assert response.status_code == 200
    assert response.json() == {"email": user.email}


def test_deactivated_user_loses_access_immediately(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.CASHIER)
    headers = bearer(user)
    assert client.get("/_test/whoami", headers=headers).status_code == 200

    user.is_active = False
    db_session.flush()

    assert client.get("/_test/whoami", headers=headers).status_code == 401


@pytest.mark.parametrize(
    ("role", "status_code"),
    [(RoleName.ADMIN, 200), (RoleName.MANAGER, 403), (RoleName.CASHIER, 403)],
)
def test_user_management_is_restricted_to_administrators(
    client: TestClient, db_session: Session, role: RoleName, status_code: int
) -> None:
    user = make_user(db_session, role)

    response = client.get("/_test/users-only", headers=bearer(user))

    assert response.status_code == status_code


@pytest.mark.parametrize("role", list(RoleName))
def test_every_role_can_register_sales(
    client: TestClient, db_session: Session, role: RoleName
) -> None:
    user = make_user(db_session, role)

    response = client.get("/_test/sell", headers=bearer(user))

    assert response.status_code == 200


def test_forbidden_is_a_uniform_403_without_leaking_the_permission_name(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.CASHIER)

    response = client.get("/_test/users-only", headers=bearer(user))

    assert response.status_code == 403
    body = response.json()
    assert body["code"] == "forbidden"
    assert "users:manage" not in response.text


def test_me_requires_authentication(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401


def test_me_returns_the_current_user_with_role_and_permissions(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.MANAGER)

    response = client.get("/api/v1/auth/me", headers=bearer(user))

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == user.email
    assert body["role"] == "manager"
    assert "sales:create" in body["permissions"]
    assert "users:manage" not in body["permissions"]
    assert "password" not in response.text
    assert response.headers["cache-control"] == "no-store"
