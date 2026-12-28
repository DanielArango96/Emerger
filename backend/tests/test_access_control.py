import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.main import app
from app.modules.auth.models import Role, User
from app.modules.auth.permissions import RoleName
from app.modules.auth.tokens import create_access_token

SETTINGS = get_settings()
PASSWORD = "correct-horse-battery"
# Hashing is slow on purpose, so it is done once for the whole module.
PASSWORD_HASH = hash_password(PASSWORD)
LOGIN = "/api/v1/auth/login"
REFRESH = "/api/v1/auth/refresh"
COOKIE = "refresh_token"

# Routes that are meant to be reachable without a session. Anything else under
# /api/v1 must answer 401 to an anonymous request.
PUBLIC_ROUTES = {
    ("GET", "/api/v1/setup/status"),
    ("POST", "/api/v1/setup"),
    ("POST", "/api/v1/auth/login"),
    ("POST", "/api/v1/auth/refresh"),
    ("POST", "/api/v1/auth/logout"),
}


def make_user(session: Session, role: RoleName) -> User:
    role_row = session.scalar(select(Role).where(Role.name == role.value))
    assert role_row is not None
    user = User(
        email=f"{role.value}-{uuid.uuid4().hex[:8]}@example.com",
        full_name="Test Person",
        password_hash=PASSWORD_HASH,
        role_id=role_row.id,
    )
    session.add(user)
    session.flush()
    return user


def bearer(user: User) -> dict[str, str]:
    token, _ = create_access_token(user.id, SETTINGS)
    return {"Authorization": f"Bearer {token}"}


HTTP_METHODS = {"get", "post", "put", "patch", "delete"}


def api_routes() -> list[tuple[str, str]]:
    """Every operation under /api/v1, read from the OpenAPI schema."""
    found: list[tuple[str, str]] = []
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/api/v1"):
            for method in operations:
                if method in HTTP_METHODS:
                    found.append((method.upper(), path))
    return sorted(found)


def concrete(path: str) -> str:
    return re.sub(r"\{[^}]+\}", str(uuid.uuid4()), path)


# -- every route is protected unless it is explicitly public ----------------------


def test_every_non_public_api_route_requires_authentication(
    client: TestClient,
) -> None:
    protected = [route for route in api_routes() if route not in PUBLIC_ROUTES]
    assert protected, "expected at least one protected route"

    for method, path in protected:
        body: dict[str, Any] | None = {} if method in {"POST", "PATCH", "PUT"} else None
        response = client.request(method, concrete(path), json=body)
        assert response.status_code == 401, f"{method} {path} -> {response.status_code}"


def test_the_public_route_list_matches_the_real_routes() -> None:
    assert set(api_routes()) >= PUBLIC_ROUTES, "the allowlist names missing routes"


# -- permission matrix over the user management endpoints -------------------------

ENDPOINTS = [
    ("GET", "/api/v1/users"),
    ("GET", "/api/v1/users/roles"),
    ("GET", "/api/v1/users/{target}"),
    ("POST", "/api/v1/users"),
    ("PATCH", "/api/v1/users/{target}"),
    ("POST", "/api/v1/users/{target}/password"),
]
ROLE_ACCESS = [
    (RoleName.ADMIN, True),
    (RoleName.MANAGER, False),
    (RoleName.CASHIER, False),
]


@pytest.mark.parametrize(("role", "allowed"), ROLE_ACCESS)
@pytest.mark.parametrize(("method", "template"), ENDPOINTS)
def test_user_management_permission_matrix(
    client: TestClient,
    db_session: Session,
    method: str,
    template: str,
    role: RoleName,
    allowed: bool,
) -> None:
    actor = make_user(db_session, role)
    target = make_user(db_session, RoleName.CASHIER)
    body: dict[str, Any] | None = {} if method in {"POST", "PATCH"} else None

    response = client.request(
        method, template.format(target=target.id), json=body, headers=bearer(actor)
    )

    if allowed:
        assert response.status_code not in (401, 403)
    else:
        assert response.status_code == 403


@pytest.mark.parametrize("role", list(RoleName))
def test_every_role_can_read_its_own_profile(
    client: TestClient, db_session: Session, role: RoleName
) -> None:
    actor = make_user(db_session, role)

    response = client.get("/api/v1/auth/me", headers=bearer(actor))

    assert response.status_code == 200
    assert response.json()["role"] == role.value


def test_a_demoted_administrator_loses_access_immediately(
    client: TestClient, db_session: Session
) -> None:
    first = make_user(db_session, RoleName.ADMIN)
    second = make_user(db_session, RoleName.ADMIN)
    stale_headers = bearer(second)
    assert client.get("/api/v1/users", headers=stale_headers).status_code == 200
    cashier = db_session.scalar(select(Role).where(Role.name == RoleName.CASHIER.value))
    assert cashier is not None

    demote = client.patch(
        f"/api/v1/users/{second.id}",
        json={"role_id": str(cashier.id)},
        headers=bearer(first),
    )

    assert demote.status_code == 200
    assert client.get("/api/v1/users", headers=stale_headers).status_code == 403


# -- token confusion --------------------------------------------------------------


def test_a_token_signed_with_another_algorithm_is_rejected(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.CASHIER)
    now = datetime.now(UTC)
    claims = {
        "sub": str(user.id),
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    token = jwt.encode(
        claims, SETTINGS.jwt_secret.get_secret_value(), algorithm="HS512"
    )

    response = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 401


def test_a_refresh_token_cannot_be_used_as_an_access_token(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.CASHIER)
    login = client.post(LOGIN, json={"email": user.email, "password": PASSWORD})
    refresh_token = login.cookies.get(COOKIE)
    assert refresh_token is not None

    response = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {refresh_token}"}
    )

    assert response.status_code == 401


def test_an_access_token_cannot_be_used_as_a_refresh_token(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.CASHIER)
    access_token, _ = create_access_token(user.id, SETTINGS)

    response = client.post(REFRESH, headers={"Cookie": f"{COOKIE}={access_token}"})

    assert response.status_code == 401
    assert response.json()["code"] == "invalid_refresh_token"


# -- cookies and sessions ---------------------------------------------------------


def test_the_refresh_cookie_is_secure_when_configured(
    client: TestClient, db_session: Session
) -> None:
    user = make_user(db_session, RoleName.CASHIER)
    secure_settings = get_settings().model_copy(update={"cookie_secure": True})
    app.dependency_overrides[get_settings] = lambda: secure_settings

    response = client.post(LOGIN, json={"email": user.email, "password": PASSWORD})

    assert response.status_code == 200
    assert "secure" in response.headers["set-cookie"].lower()


def test_a_password_reset_ends_every_session_of_the_user(
    client: TestClient, db_session: Session
) -> None:
    admin = make_user(db_session, RoleName.ADMIN)
    target = make_user(db_session, RoleName.CASHIER)
    login = client.post(LOGIN, json={"email": target.email, "password": PASSWORD})
    old_refresh = login.cookies.get(COOKIE)
    assert old_refresh is not None

    reset = client.post(
        f"/api/v1/users/{target.id}/password",
        json={"password": "a-brand-new-password"},
        headers=bearer(admin),
    )

    assert reset.status_code == 204
    stale = client.post(REFRESH, headers={"Cookie": f"{COOKIE}={old_refresh}"})
    assert stale.status_code == 401
    old_password = client.post(
        LOGIN, json={"email": target.email, "password": PASSWORD}
    )
    assert old_password.status_code == 401
    new_password = client.post(
        LOGIN, json={"email": target.email, "password": "a-brand-new-password"}
    )
    assert new_password.status_code == 200


# -- hostile input is only data ---------------------------------------------------


@pytest.mark.parametrize(
    "password",
    ["' OR '1'='1", '"; DROP TABLE users; --', "ñandú 🌱 " * 5, "x" * 128],
)
def test_hostile_passwords_are_just_wrong_passwords(
    client: TestClient, db_session: Session, password: str
) -> None:
    user = make_user(db_session, RoleName.CASHIER)

    response = client.post(LOGIN, json={"email": user.email, "password": password})

    assert response.status_code == 401
    assert db_session.get(User, user.id) is not None


@pytest.mark.parametrize(
    "email",
    [
        "' OR '1'='1",
        "a@b.c'; DROP TABLE users;--",
        "<script>alert(1)</script>@example.com",
    ],
)
def test_hostile_emails_never_become_database_code(
    client: TestClient, db_session: Session, email: str
) -> None:
    user = make_user(db_session, RoleName.CASHIER)

    response = client.post(LOGIN, json={"email": email, "password": PASSWORD})

    assert response.status_code in (401, 422)
    assert db_session.get(User, user.id) is not None


def test_setup_stays_closed_once_any_user_exists(
    client: TestClient, db_session: Session
) -> None:
    make_user(db_session, RoleName.CASHIER)

    status = client.get("/api/v1/setup/status")
    response = client.post(
        "/api/v1/setup",
        json={
            "email": "intruder@example.com",
            "full_name": "Intruder",
            "password": "a-long-secret-password",
        },
    )

    assert status.json() == {"setup_required": False}
    assert response.status_code == 409
    intruder = db_session.scalar(
        select(User).where(User.email == "intruder@example.com")
    )
    assert intruder is None
