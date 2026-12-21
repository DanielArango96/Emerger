import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth.models import Permission, RefreshToken, Role, User
from app.modules.auth.permissions import ROLE_PERMISSIONS, PermissionCode, RoleName


def get_role(session: Session, name: RoleName) -> Role:
    role = session.scalar(select(Role).where(Role.name == name.value))
    assert role is not None
    return role


def add_user(session: Session, email: str, role: Role) -> User:
    user = User(
        email=email,
        full_name="Test User",
        password_hash="not-a-real-hash",
        role_id=role.id,
    )
    session.add(user)
    session.flush()
    return user


def test_permissions_seed_matches_code(db_session: Session) -> None:
    codes = set(db_session.scalars(select(Permission.code)))

    assert codes == {code.value for code in PermissionCode}


def test_roles_seed_matches_code(db_session: Session) -> None:
    names = set(db_session.scalars(select(Role.name)))

    assert names == {name.value for name in RoleName}


@pytest.mark.parametrize("role_name", list(RoleName))
def test_role_permissions_in_database_match_code(
    db_session: Session, role_name: RoleName
) -> None:
    role = get_role(db_session, role_name)

    granted = {permission.code for permission in role.permissions}

    assert granted == {code.value for code in ROLE_PERMISSIONS[role_name]}


def test_admin_has_every_permission() -> None:
    assert ROLE_PERMISSIONS[RoleName.ADMIN] == frozenset(PermissionCode)


def test_cashier_is_limited_to_sales_work() -> None:
    granted = ROLE_PERMISSIONS[RoleName.CASHIER]

    for forbidden in (
        PermissionCode.USERS_READ,
        PermissionCode.USERS_MANAGE,
        PermissionCode.COSTS_READ,
        PermissionCode.REPORTS_READ,
        PermissionCode.SALES_VOID,
        PermissionCode.INVENTORY_ADJUST,
        PermissionCode.SETTINGS_MANAGE,
    ):
        assert forbidden not in granted


def test_user_email_must_be_unique(db_session: Session) -> None:
    role = get_role(db_session, RoleName.CASHIER)
    add_user(db_session, "dup@example.com", role)

    with pytest.raises(IntegrityError):
        add_user(db_session, "dup@example.com", role)


def test_user_email_must_be_lowercase(db_session: Session) -> None:
    role = get_role(db_session, RoleName.CASHIER)

    with pytest.raises(IntegrityError):
        add_user(db_session, "Mixed@Example.com", role)


def test_user_requires_an_existing_role(db_session: Session) -> None:
    user = User(
        email="norole@example.com",
        full_name="No Role",
        password_hash="not-a-real-hash",
        role_id=uuid.uuid4(),
    )
    db_session.add(user)

    with pytest.raises(IntegrityError):
        db_session.flush()


def test_new_user_gets_safe_defaults(db_session: Session) -> None:
    role = get_role(db_session, RoleName.CASHIER)
    user = add_user(db_session, "defaults@example.com", role)

    db_session.refresh(user)

    assert user.is_active is True
    assert user.failed_login_attempts == 0
    assert user.locked_until is None
    assert user.created_at.tzinfo is not None


def test_deleting_a_user_deletes_their_refresh_tokens(db_session: Session) -> None:
    role = get_role(db_session, RoleName.CASHIER)
    user = add_user(db_session, "cascade@example.com", role)
    token_hash = "a" * 64
    db_session.add(
        RefreshToken(
            user_id=user.id,
            family_id=uuid.uuid4(),
            token_hash=token_hash,
            expires_at=datetime.now(UTC) + timedelta(days=7),
        )
    )
    db_session.flush()

    db_session.delete(user)
    db_session.flush()

    remaining = db_session.scalar(
        select(func.count())
        .select_from(RefreshToken)
        .where(RefreshToken.token_hash == token_hash)
    )
    assert remaining == 0
