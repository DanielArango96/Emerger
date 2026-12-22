from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.modules.auth.models import RefreshToken, Role, User
from app.modules.auth.permissions import ROLE_PERMISSIONS, RoleName
from app.modules.auth.tokens import decode_access_token, hash_refresh_token

PASSWORD = "correct-horse-battery"
EMAIL = "cashier@example.com"
LOGIN_URL = "/api/v1/auth/login"
REFRESH_URL = "/api/v1/auth/refresh"
LOGOUT_URL = "/api/v1/auth/logout"
COOKIE = "refresh_token"


@pytest.fixture
def user(db_session: Session) -> User:
    role = db_session.scalar(select(Role).where(Role.name == RoleName.CASHIER.value))
    assert role is not None
    account = User(
        email=EMAIL,
        full_name="Casey Cashier",
        password_hash=hash_password(PASSWORD),
        role_id=role.id,
    )
    db_session.add(account)
    db_session.flush()
    return account


def login(client: TestClient, email: str = EMAIL, password: str = PASSWORD) -> Response:
    return client.post(LOGIN_URL, json={"email": email, "password": password})


def refresh_with(client: TestClient, token: str) -> Response:
    return client.post(REFRESH_URL, headers={"Cookie": f"{COOKIE}={token}"})


def cookie_value(response: Response) -> str:
    value = response.cookies.get(COOKIE)
    assert value is not None
    return value


def stored_token(db_session: Session, raw_token: str) -> RefreshToken:
    row = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )
    assert row is not None
    return row


def test_login_returns_an_access_token_and_the_user(
    client: TestClient, user: User
) -> None:
    response = login(client)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == get_settings().access_token_minutes * 60
    assert decode_access_token(body["access_token"], get_settings()) == user.id
    assert body["user"]["email"] == EMAIL
    assert body["user"]["role"] == "cashier"
    expected = {code.value for code in ROLE_PERMISSIONS[RoleName.CASHIER]}
    assert set(body["user"]["permissions"]) == expected
    assert cookie_value(response) not in response.text
    assert "password" not in response.text


def test_login_sets_an_httponly_cookie_scoped_to_auth_routes(
    client: TestClient, user: User
) -> None:
    header = login(client).headers["set-cookie"].lower()

    assert f"{COOKIE}=" in header
    assert "httponly" in header
    assert "path=/api/v1/auth" in header
    assert "samesite=lax" in header


def test_login_stores_only_the_hash_of_the_refresh_token(
    client: TestClient, user: User, db_session: Session
) -> None:
    raw = cookie_value(login(client))

    row = stored_token(db_session, raw)
    assert row.token_hash != raw
    assert row.user_id == user.id
    assert row.revoked_at is None


def test_login_accepts_any_email_casing(client: TestClient, user: User) -> None:
    assert login(client, email="Cashier@EXAMPLE.com").status_code == 200


def test_login_records_the_last_login_time(
    client: TestClient, user: User, db_session: Session
) -> None:
    assert user.last_login_at is None

    login(client)

    db_session.refresh(user)
    assert user.last_login_at is not None


def test_wrong_password_is_rejected(client: TestClient, user: User) -> None:
    response = login(client, password="not-the-password")

    assert response.status_code == 401
    assert response.json()["code"] == "invalid_credentials"
    assert response.cookies.get(COOKIE) is None


def test_unknown_email_gets_the_same_answer_as_a_wrong_password(
    client: TestClient, user: User
) -> None:
    wrong_password = login(client, password="not-the-password").json()
    unknown_email = login(client, email="nobody@example.com").json()

    assert wrong_password["code"] == unknown_email["code"]
    assert wrong_password["message"] == unknown_email["message"]


def test_inactive_user_cannot_log_in(
    client: TestClient, user: User, db_session: Session
) -> None:
    user.is_active = False
    db_session.flush()

    response = login(client)

    assert response.status_code == 401
    assert response.json()["code"] == "invalid_credentials"


def test_login_rejects_an_overlong_password(client: TestClient) -> None:
    assert login(client, password="x" * 129).status_code == 422


def test_refresh_rotates_the_token_and_revokes_the_old_one(
    client: TestClient, user: User, db_session: Session
) -> None:
    old = cookie_value(login(client))

    response = client.post(REFRESH_URL)

    assert response.status_code == 200
    new = cookie_value(response)
    assert new != old
    assert (
        decode_access_token(response.json()["access_token"], get_settings()) == user.id
    )
    old_row = stored_token(db_session, old)
    new_row = stored_token(db_session, new)
    assert old_row.revoked_at is not None
    assert new_row.revoked_at is None
    assert new_row.family_id == old_row.family_id


def test_refresh_without_a_cookie_is_rejected(client: TestClient) -> None:
    response = client.post(REFRESH_URL)

    assert response.status_code == 401
    assert response.json()["code"] == "invalid_refresh_token"


def test_refresh_with_an_unknown_token_is_rejected(
    client: TestClient, user: User
) -> None:
    assert refresh_with(client, "not-a-real-token").status_code == 401


def test_old_token_right_after_rotation_is_rejected_but_session_survives(
    client: TestClient, user: User
) -> None:
    old = cookie_value(login(client))
    new = cookie_value(refresh_with(client, old))

    assert refresh_with(client, old).status_code == 401
    assert refresh_with(client, new).status_code == 200


def test_reusing_an_old_token_after_the_grace_period_revokes_the_session(
    client: TestClient, user: User, db_session: Session
) -> None:
    old = cookie_value(login(client))
    new = cookie_value(refresh_with(client, old))
    stored_token(db_session, old).revoked_at = datetime.now(UTC) - timedelta(minutes=5)
    db_session.flush()

    assert refresh_with(client, old).status_code == 401

    new_row = stored_token(db_session, new)
    db_session.refresh(new_row)
    assert new_row.revoked_at is not None
    assert refresh_with(client, new).status_code == 401


def test_expired_refresh_token_is_rejected(
    client: TestClient, user: User, db_session: Session
) -> None:
    raw = cookie_value(login(client))
    stored_token(db_session, raw).expires_at = datetime.now(UTC) - timedelta(seconds=1)
    db_session.flush()

    assert refresh_with(client, raw).status_code == 401


def test_refresh_fails_and_revokes_the_session_for_a_deactivated_user(
    client: TestClient, user: User, db_session: Session
) -> None:
    raw = cookie_value(login(client))
    user.is_active = False
    db_session.flush()

    assert refresh_with(client, raw).status_code == 401

    row = stored_token(db_session, raw)
    db_session.refresh(row)
    assert row.revoked_at is not None


def test_logout_revokes_the_session_and_clears_the_cookie(
    client: TestClient, user: User
) -> None:
    raw = cookie_value(login(client))

    response = client.post(LOGOUT_URL)

    assert response.status_code == 204
    assert "max-age=0" in response.headers["set-cookie"].lower()
    assert refresh_with(client, raw).status_code == 401


def test_logout_without_a_cookie_still_succeeds(client: TestClient) -> None:
    assert client.post(LOGOUT_URL).status_code == 204


def test_token_responses_are_not_cacheable(client: TestClient, user: User) -> None:
    first = login(client)
    second = client.post(REFRESH_URL)

    assert first.headers["cache-control"] == "no-store"
    assert second.headers["cache-control"] == "no-store"


MAX_ATTEMPTS = get_settings().max_failed_login_attempts


def fail_logins(client: TestClient, times: int) -> None:
    for _ in range(times):
        assert login(client, password="wrong-password-here").status_code == 401


def test_failed_attempts_are_counted(
    client: TestClient, user: User, db_session: Session
) -> None:
    fail_logins(client, 3)

    db_session.refresh(user)
    assert user.failed_login_attempts == 3
    assert user.locked_until is None


def test_account_locks_after_the_maximum_number_of_attempts(
    client: TestClient, user: User, db_session: Session
) -> None:
    fail_logins(client, MAX_ATTEMPTS)

    db_session.refresh(user)
    assert user.locked_until is not None
    assert user.locked_until > datetime.now(UTC)


def test_locked_account_rejects_the_correct_password(
    client: TestClient, user: User
) -> None:
    fail_logins(client, MAX_ATTEMPTS)

    response = login(client)

    assert response.status_code == 401
    assert response.cookies.get(COOKIE) is None


def test_locked_account_answers_exactly_like_a_wrong_password(
    client: TestClient, user: User
) -> None:
    wrong = login(client, password="wrong-password-here")
    fail_logins(client, MAX_ATTEMPTS)
    locked = login(client)

    assert locked.json()["code"] == wrong.json()["code"]
    assert locked.json()["message"] == wrong.json()["message"]
    assert locked.status_code == wrong.status_code


def test_lockout_message_does_not_reveal_that_the_account_is_locked(
    client: TestClient, user: User
) -> None:
    fail_logins(client, MAX_ATTEMPTS)

    text = login(client).text.lower()

    assert "lock" not in text
    assert "blocked" not in text


def test_successful_login_resets_the_counter(
    client: TestClient, user: User, db_session: Session
) -> None:
    fail_logins(client, MAX_ATTEMPTS - 1)

    assert login(client).status_code == 200

    db_session.refresh(user)
    assert user.failed_login_attempts == 0


def test_a_new_streak_starts_from_zero_after_a_successful_login(
    client: TestClient, user: User
) -> None:
    fail_logins(client, MAX_ATTEMPTS - 1)
    assert login(client).status_code == 200

    fail_logins(client, MAX_ATTEMPTS - 1)

    assert login(client).status_code == 200


def test_lockout_expires_on_its_own(
    client: TestClient, user: User, db_session: Session
) -> None:
    fail_logins(client, MAX_ATTEMPTS)
    user.locked_until = datetime.now(UTC) - timedelta(seconds=1)
    db_session.flush()

    assert login(client).status_code == 200

    db_session.refresh(user)
    assert user.locked_until is None
    assert user.failed_login_attempts == 0


def test_attempts_restart_after_an_expired_lockout(
    client: TestClient, user: User, db_session: Session
) -> None:
    fail_logins(client, MAX_ATTEMPTS)
    user.locked_until = datetime.now(UTC) - timedelta(seconds=1)
    db_session.flush()

    fail_logins(client, 1)

    db_session.refresh(user)
    assert user.failed_login_attempts == 1
    assert user.locked_until is None


def test_unknown_emails_cannot_be_locked_and_stay_generic(
    client: TestClient, user: User
) -> None:
    for _ in range(MAX_ATTEMPTS + 2):
        response = login(client, email="ghost@example.com")

    assert response.status_code == 401
    assert response.json()["code"] == "invalid_credentials"


def test_inactive_user_with_the_right_password_is_not_counted_as_a_failure(
    client: TestClient, user: User, db_session: Session
) -> None:
    user.is_active = False
    db_session.flush()

    assert login(client).status_code == 401

    db_session.refresh(user)
    assert user.failed_login_attempts == 0
