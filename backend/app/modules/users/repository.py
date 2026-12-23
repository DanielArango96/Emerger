import uuid
from datetime import datetime

from sqlalchemy import func, or_, select, text, update
from sqlalchemy.orm import Session

from app.modules.auth.models import RefreshToken, Role, User

# Arbitrary constant used as the key of a PostgreSQL advisory lock.
_ADMIN_LOCK_KEY = 7_201_227


class UserRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get_role_by_name_or_none(self, name: str) -> Role | None:
        return self.session.scalar(select(Role).where(Role.name == name))

    def commit(self) -> None:
        self.session.commit()

    def acquire_admin_lock(self) -> None:
        """Serialize changes that could remove the last administrator."""
        self.session.execute(
            text("SELECT pg_advisory_xact_lock(:key)"), {"key": _ADMIN_LOCK_KEY}
        )

    def list_roles(self) -> list[Role]:
        return list(self.session.scalars(select(Role).order_by(Role.name)))

    def get_role(self, role_id: uuid.UUID) -> Role | None:
        return self.session.get(Role, role_id)

    def get_user(self, user_id: uuid.UUID) -> User | None:
        return self.session.get(User, user_id)

    def get_user_by_email(self, email: str) -> User | None:
        return self.session.scalar(select(User).where(User.email == email))

    def add_user(self, user: User) -> User:
        self.session.add(user)
        self.session.flush()
        return user

    def search(
        self,
        *,
        query: str | None,
        role_id: uuid.UUID | None,
        is_active: bool | None,
        offset: int,
        limit: int,
    ) -> tuple[list[User], int]:
        statement = select(User)
        if query:
            pattern = f"%{query.strip().lower()}%"
            statement = statement.where(
                or_(
                    func.lower(User.email).like(pattern),
                    func.lower(User.full_name).like(pattern),
                )
            )
        if role_id is not None:
            statement = statement.where(User.role_id == role_id)
        if is_active is not None:
            statement = statement.where(User.is_active.is_(is_active))

        total = self.session.scalar(
            select(func.count()).select_from(statement.subquery())
        )
        rows = self.session.scalars(
            statement.order_by(User.created_at.desc(), User.id)
            .offset(offset)
            .limit(limit)
        )
        return list(rows), total or 0

    def count_active_admins(self, admin_role_id: uuid.UUID) -> int:
        return (
            self.session.scalar(
                select(func.count())
                .select_from(User)
                .where(User.role_id == admin_role_id, User.is_active.is_(True))
            )
            or 0
        )

    def revoke_all_sessions(self, user_id: uuid.UUID, when: datetime) -> None:
        self.session.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=when)
        )
