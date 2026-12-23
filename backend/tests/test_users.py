import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.modules.auth.models import RefreshToken, Role, User
from app.modules.auth.permissions import RoleName
from app.modules.auth.tokens import create_access_token

SETTINGS = get_settings()
PASSWORD = "correct-horse-battery"
BASE = "/api/v1/users"
Response = Any


def role_of(session: Session, name: RoleName) -> Role:
    role = session.scalar(select(Role).where(Role.name == name.value))
    assert role is not None
    return role


def make_user(
    session: Session, role: RoleName, *, email: str | None = None, active: bool = True
) -> User:
    user = User(
        email=email or f"{role.value}-{uuid.uuid4().hex[:8]}@example.com",
        full_name="Test Person",
        password_hash=hash_password(PASSWORD),
        role_id=role_of(session, role).id,
        is_active=active,
    )
    session.add(user)
    session.flush()
    return user


def auth(user: User) -> dict[str, str]:
    token, _ = create_access_token(user.id, SETTINGS)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin(db_session: Session) -> User:
    return make_user(db_session, RoleName.ADMIN)


def create_payload(db_session: Session, **overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "email": "New.Person@Example.com",
        "full_name": "New Person",
        "password": "another-long-password",
        "role_id": str(role_of(db_session, RoleName.CASHIER).id),
    }
    payload.update(overrides)
    return payload


def post_user(client: TestClient, admin: User, payload: dict[str, object]) -> Response:
    return client.post(BASE, json=payload, headers=auth(admin))


# -- access control ---------------------------------------------------------------


def test_listing_requires_authentication(client: TestClient) -> None:
    assert client.get(BASE).status_code == 401


@pytest.mark.parametrize("role", [RoleName.MANAGER, RoleName.CASHIER])
def test_non_administrators_cannot_manage_users(
    client: TestClient, db_session: Session, role: RoleName
) -> None:
    user = make_user(db_session, role)

    assert client.get(BASE, headers=auth(user)).status_code == 403
    assert client.get(f"{BASE}/roles", headers=auth(user)).status_code == 403
    response = client.post(BASE, json={}, headers=auth(user))
    assert response.status_code == 403


# -- creating ---------------------------------------------------------------------


def test_admin_creates_a_user(
    client: TestClient, admin: User, db_session: Session
) -> None:
    response = post_user(client, admin, create_payload(db_session))

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "new.person@example.com"
    assert body["role"] == "cashier"
    assert body["is_active"] is True
    assert body["locked"] is False


def test_created_password_is_hashed_and_never_returned(
    client: TestClient, admin: User, db_session: Session
) -> None:
    response = post_user(client, admin, create_payload(db_session))

    assert "password" not in response.text
    assert "argon2" not in response.text
    stored = db_session.scalar(
        select(User).where(User.email == "new.person@example.com")
    )
    assert stored is not None
    assert verify_password("another-long-password", stored.password_hash)


def test_duplicate_email_is_a_conflict_regardless_of_case(
    client: TestClient, admin: User, db_session: Session
) -> None:
    post_user(client, admin, create_payload(db_session))

    response = post_user(
        client, admin, create_payload(db_session, email="NEW.PERSON@example.com")
    )

    assert response.status_code == 409


def test_create_rejects_a_weak_password_without_echoing_it(
    client: TestClient, admin: User, db_session: Session
) -> None:
    response = post_user(client, admin, create_payload(db_session, password="short"))

    assert response.status_code == 422
    assert "short" not in str(response.json()["details"])


def test_create_rejects_an_unknown_role(
    client: TestClient, admin: User, db_session: Session
) -> None:
    response = post_user(
        client, admin, create_payload(db_session, role_id=str(uuid.uuid4()))
    )

    assert response.status_code == 404


def test_new_user_can_sign_in(
    client: TestClient, admin: User, db_session: Session
) -> None:
    post_user(client, admin, create_payload(db_session))

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "new.person@example.com", "password": "another-long-password"},
    )

    assert response.status_code == 200


# -- reading ----------------------------------------------------------------------


def test_list_is_paginated_and_never_exposes_hashes(
    client: TestClient, admin: User, db_session: Session
) -> None:
    for _ in range(3):
        make_user(db_session, RoleName.CASHIER)

    response = client.get(f"{BASE}?page=1&page_size=2", headers=auth(admin))

    assert response.status_code == 200
    body = response.json()
    assert len(body["items"]) == 2
    assert body["total"] >= 4
    assert body["page"] == 1
    assert body["page_size"] == 2
    assert "password" not in response.text


def test_list_can_search_by_email_or_name(
    client: TestClient, admin: User, db_session: Session
) -> None:
    make_user(db_session, RoleName.CASHIER, email="findme-xyz@example.com")

    response = client.get(f"{BASE}?q=FINDME-XYZ", headers=auth(admin))

    assert [item["email"] for item in response.json()["items"]] == [
        "findme-xyz@example.com"
    ]


def test_list_can_filter_by_active_state(
    client: TestClient, admin: User, db_session: Session
) -> None:
    make_user(db_session, RoleName.CASHIER, email="off-xyz@example.com", active=False)

    response = client.get(f"{BASE}?is_active=false&q=off-xyz", headers=auth(admin))

    assert response.json()["total"] == 1


def test_list_rejects_an_oversized_page(client: TestClient, admin: User) -> None:
    assert client.get(f"{BASE}?page_size=500", headers=auth(admin)).status_code == 422


def test_roles_endpoint_lists_the_three_roles(client: TestClient, admin: User) -> None:
    response = client.get(f"{BASE}/roles", headers=auth(admin))

    assert response.status_code == 200
    assert {role["name"] for role in response.json()} == {"admin", "manager", "cashier"}


def test_get_user_and_unknown_user(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER)

    assert client.get(f"{BASE}/{other.id}", headers=auth(admin)).status_code == 200
    assert client.get(f"{BASE}/{uuid.uuid4()}", headers=auth(admin)).status_code == 404


# -- updating ---------------------------------------------------------------------


def test_admin_edits_name_and_role(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER)
    manager = role_of(db_session, RoleName.MANAGER)

    response = client.patch(
        f"{BASE}/{other.id}",
        json={"full_name": "Renamed Person", "role_id": str(manager.id)},
        headers=auth(admin),
    )

    assert response.status_code == 200
    assert response.json()["full_name"] == "Renamed Person"
    assert response.json()["role"] == "manager"


def test_deactivating_a_user_revokes_their_sessions_and_access(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER)
    db_session.add(
        RefreshToken(
            user_id=other.id,
            family_id=uuid.uuid4(),
            token_hash="b" * 64,
            expires_at=datetime.now(UTC) + timedelta(days=7),
        )
    )
    db_session.flush()
    headers = auth(other)
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200

    response = client.patch(
        f"{BASE}/{other.id}", json={"is_active": False}, headers=auth(admin)
    )

    assert response.status_code == 200
    assert response.json()["is_active"] is False
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    token = db_session.scalar(
        select(RefreshToken).where(RefreshToken.user_id == other.id)
    )
    assert token is not None
    db_session.refresh(token)
    assert token.revoked_at is not None


def test_a_deactivated_user_can_be_reactivated(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER, active=False)

    response = client.patch(
        f"{BASE}/{other.id}", json={"is_active": True}, headers=auth(admin)
    )

    assert response.json()["is_active"] is True


def test_admin_cannot_deactivate_themselves(
    client: TestClient, admin: User, db_session: Session
) -> None:
    make_user(db_session, RoleName.ADMIN)

    response = client.patch(
        f"{BASE}/{admin.id}", json={"is_active": False}, headers=auth(admin)
    )

    assert response.status_code == 409


def test_admin_cannot_change_their_own_role(
    client: TestClient, admin: User, db_session: Session
) -> None:
    make_user(db_session, RoleName.ADMIN)
    cashier = role_of(db_session, RoleName.CASHIER)

    response = client.patch(
        f"{BASE}/{admin.id}", json={"role_id": str(cashier.id)}, headers=auth(admin)
    )

    assert response.status_code == 409


def test_the_last_active_administrator_cannot_be_deactivated(
    client: TestClient, db_session: Session
) -> None:
    only_admin = db_session.scalar(
        select(User).join(Role).where(Role.name == RoleName.ADMIN.value, User.is_active)
    )
    assert only_admin is None, "the test database must start without administrators"
    first = make_user(db_session, RoleName.ADMIN)
    second = make_user(db_session, RoleName.ADMIN)

    ok = client.patch(
        f"{BASE}/{first.id}", json={"is_active": False}, headers=auth(second)
    )
    blocked = client.patch(
        f"{BASE}/{second.id}", json={"is_active": False}, headers=auth(first)
    )

    assert ok.status_code == 200
    assert blocked.status_code in (401, 409)


def test_the_last_active_administrator_cannot_lose_the_role(
    client: TestClient, db_session: Session
) -> None:
    first = make_user(db_session, RoleName.ADMIN)
    second = make_user(db_session, RoleName.ADMIN)
    cashier = role_of(db_session, RoleName.CASHIER)
    client.patch(
        f"{BASE}/{first.id}", json={"role_id": str(cashier.id)}, headers=auth(second)
    )

    response = client.patch(
        f"{BASE}/{second.id}", json={"role_id": str(cashier.id)}, headers=auth(second)
    )

    assert response.status_code == 409


def test_patch_with_no_fields_changes_nothing(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER)

    response = client.patch(f"{BASE}/{other.id}", json={}, headers=auth(admin))

    assert response.status_code == 200
    assert response.json()["full_name"] == "Test Person"


# -- password reset ---------------------------------------------------------------


def test_reset_password_changes_it_and_unlocks_the_account(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER)
    other.failed_login_attempts = 5
    other.locked_until = datetime.now(UTC) + timedelta(minutes=10)
    db_session.flush()

    response = client.post(
        f"{BASE}/{other.id}/password",
        json={"password": "a-brand-new-password"},
        headers=auth(admin),
    )

    assert response.status_code == 204
    db_session.refresh(other)
    assert other.locked_until is None
    assert other.failed_login_attempts == 0
    assert verify_password("a-brand-new-password", other.password_hash)


def test_reset_password_revokes_existing_sessions(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER)
    token = RefreshToken(
        user_id=other.id,
        family_id=uuid.uuid4(),
        token_hash="c" * 64,
        expires_at=datetime.now(UTC) + timedelta(days=7),
    )
    db_session.add(token)
    db_session.flush()

    client.post(
        f"{BASE}/{other.id}/password",
        json={"password": "a-brand-new-password"},
        headers=auth(admin),
    )

    db_session.refresh(token)
    assert token.revoked_at is not None


def test_reset_password_enforces_the_password_policy(
    client: TestClient, admin: User, db_session: Session
) -> None:
    other = make_user(db_session, RoleName.CASHIER)

    response = client.post(
        f"{BASE}/{other.id}/password", json={"password": "short"}, headers=auth(admin)
    )

    assert response.status_code == 422


def test_reset_password_for_an_unknown_user(client: TestClient, admin: User) -> None:
    response = client.post(
        f"{BASE}/{uuid.uuid4()}/password",
        json={"password": "a-brand-new-password"},
        headers=auth(admin),
    )

    assert response.status_code == 404
