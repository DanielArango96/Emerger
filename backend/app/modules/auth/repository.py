from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.modules.auth.models import Role, User

# Arbitrary constant used as the key of a PostgreSQL advisory lock.
_SETUP_LOCK_KEY = 7_201_226


class AuthRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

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
