import uuid
from datetime import UTC, datetime

from app.core.errors import AppError, ConflictError, NotFoundError
from app.core.security import hash_password
from app.modules.auth.models import Role, User
from app.modules.auth.permissions import RoleName
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import UserCreate, UserUpdate


class UserService:
    def __init__(self, repository: UserRepository) -> None:
        self.repository = repository

    # -- reading -----------------------------------------------------------------

    def list_roles(self) -> list[Role]:
        return self.repository.list_roles()

    def search(
        self,
        *,
        query: str | None,
        role_id: uuid.UUID | None,
        is_active: bool | None,
        page: int,
        page_size: int,
    ) -> tuple[list[User], int]:
        return self.repository.search(
            query=query,
            role_id=role_id,
            is_active=is_active,
            offset=(page - 1) * page_size,
            limit=page_size,
        )

    def get(self, user_id: uuid.UUID) -> User:
        user = self.repository.get_user(user_id)
        if user is None:
            raise NotFoundError("User not found.")
        return user

    # -- writing -----------------------------------------------------------------

    def create(self, payload: UserCreate) -> User:
        email = payload.email.strip().lower()
        if self.repository.get_user_by_email(email) is not None:
            raise ConflictError("A user with this email already exists.")
        role = self.repository.get_role(payload.role_id)
        if role is None:
            raise NotFoundError("Role not found.")

        user = User(
            email=email,
            full_name=payload.full_name.strip(),
            password_hash=hash_password(payload.password),
            role_id=role.id,
        )
        self.repository.add_user(user)
        self.repository.commit()
        return user

    def update(self, user_id: uuid.UUID, payload: UserUpdate, *, actor: User) -> User:
        self.repository.acquire_admin_lock()
        user = self.get(user_id)
        changes = payload.model_dump(exclude_unset=True)

        new_role_id = changes.get("role_id")
        new_active = changes.get("is_active")
        if "full_name" in changes and payload.full_name is not None:
            user.full_name = payload.full_name.strip()

        role_changes = new_role_id is not None and new_role_id != user.role_id
        deactivates = new_active is False and user.is_active

        if role_changes or deactivates:
            if user.id == actor.id:
                raise ConflictError(
                    "You cannot deactivate yourself or change your own role."
                )
            self._ensure_not_last_admin(user, role_changes=role_changes)

        if role_changes:
            role = self.repository.get_role(new_role_id)  # type: ignore[arg-type]
            if role is None:
                raise NotFoundError("Role not found.")
            user.role_id = role.id
            user.role = role

        if new_active is not None:
            user.is_active = new_active
        if deactivates:
            self.repository.revoke_all_sessions(user.id, datetime.now(UTC))
        if role_changes:
            self.repository.revoke_all_sessions(user.id, datetime.now(UTC))

        self.repository.commit()
        return user

    def reset_password(self, user_id: uuid.UUID, password: str) -> None:
        user = self.get(user_id)
        user.password_hash = hash_password(password)
        user.failed_login_attempts = 0
        user.locked_until = None
        self.repository.revoke_all_sessions(user.id, datetime.now(UTC))
        self.repository.commit()

    # -- rules -------------------------------------------------------------------

    def _ensure_not_last_admin(self, user: User, *, role_changes: bool) -> None:
        admin_role = self.repository.get_role_by_name_or_none(RoleName.ADMIN.value)
        if admin_role is None:
            raise AppError("The administrator role is missing.")
        if user.role_id != admin_role.id or not user.is_active:
            return
        if self.repository.count_active_admins(admin_role.id) <= 1:
            raise ConflictError("At least one active administrator is required.")
