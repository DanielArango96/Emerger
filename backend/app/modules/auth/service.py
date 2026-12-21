from app.core.errors import AppError, ConflictError
from app.core.security import hash_password
from app.modules.auth.models import User
from app.modules.auth.permissions import RoleName
from app.modules.auth.repository import AuthRepository


class SetupService:
    def __init__(self, repository: AuthRepository) -> None:
        self.repository = repository

    def is_setup_required(self) -> bool:
        return self.repository.count_users() == 0

    def create_initial_admin(
        self, *, email: str, full_name: str, password: str
    ) -> User:
        self.repository.acquire_setup_lock()
        if self.repository.count_users() > 0:
            raise ConflictError("The initial setup has already been completed.")

        role = self.repository.get_role_by_name(RoleName.ADMIN.value)
        if role is None:
            raise AppError(
                "The administrator role is missing. Run the database migrations."
            )

        user = User(
            email=email.strip().lower(),
            full_name=full_name.strip(),
            password_hash=hash_password(password),
            role_id=role.id,
        )
        return self.repository.add_user(user)
