import uuid
from datetime import datetime

from sqlalchemy import func, select, text, update
from sqlalchemy.orm import Session

from app.modules.auth.models import RefreshToken, Role, User

# Arbitrary constant used as the key of a PostgreSQL advisory lock.
_SETUP_LOCK_KEY = 7_201_226


class AuthRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def commit(self) -> None:
        self.session.commit()

    def acquire_setup_lock(self) -> None:
        """Serialize concurrent first-run setups. Released when the transaction ends."""
        self.session.execute(
            text("SELECT pg_advisory_xact_lock(:key)"), {"key": _SETUP_LOCK_KEY}
        )

    def count_users(self) -> int:
        return self.session.scalar(select(func.count()).select_from(User)) or 0

    def get_role_by_name(self, name: str) -> Role | None:
        return self.session.scalar(select(Role).where(Role.name == name))

    def add_user(self, user: User) -> User:
        self.session.add(user)
        self.session.flush()
        return user

    def get_user_by_email(self, email: str, *, for_update: bool = False) -> User | None:
        statement = select(User).where(User.email == email)
        if for_update:
            statement = statement.with_for_update(of=User)
        return self.session.scalar(statement)

    def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        return self.session.get(User, user_id)

    def add_refresh_token(self, token: RefreshToken) -> RefreshToken:
        self.session.add(token)
        self.session.flush()
        return token

    def get_refresh_token(
        self, token_hash: str, *, for_update: bool = False
    ) -> RefreshToken | None:
        statement = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        if for_update:
            statement = statement.with_for_update()
        return self.session.scalar(statement)

    def revoke_family(self, family_id: uuid.UUID, when: datetime) -> None:
        self.session.execute(
            update(RefreshToken)
            .where(
                RefreshToken.family_id == family_id,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=when)
        )
