import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from app.core.config import Settings
from app.core.errors import AppError, ConflictError
from app.core.security import burn_password_check, hash_password, verify_and_update
from app.modules.auth.exceptions import (
    InvalidCredentialsError,
    InvalidRefreshTokenError,
)
from app.modules.auth.models import RefreshToken, User
from app.modules.auth.permissions import RoleName
from app.modules.auth.repository import AuthRepository
from app.modules.auth.tokens import (
    create_access_token,
    generate_refresh_token,
    hash_refresh_token,
)

# A just-rotated token may be presented again within this window (parallel tabs,
# double requests) without being treated as theft.
REUSE_GRACE = timedelta(seconds=10)
MAX_USER_AGENT_LENGTH = 255


@dataclass(frozen=True)
class AuthSession:
    access_token: str
    expires_in: int
    refresh_token: str
    user: User


def _clean_user_agent(value: str | None) -> str | None:
    return (value or "").strip()[:MAX_USER_AGENT_LENGTH] or None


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


class AuthService:
    def __init__(self, repository: AuthRepository, settings: Settings) -> None:
        self.repository = repository
        self.settings = settings

    def login(
        self, *, email: str, password: str, user_agent: str | None
    ) -> AuthSession:
        now = datetime.now(UTC)
        user = self.repository.get_user_by_email(email.strip().lower(), for_update=True)
        if user is None:
            burn_password_check(password)
            raise InvalidCredentialsError()

        if user.locked_until is not None:
            if user.locked_until > now:
                # Locked: the answer is the same generic one, so attackers learn
                # nothing about the account.
                burn_password_check(password)
                raise InvalidCredentialsError()
            user.locked_until = None
            user.failed_login_attempts = 0

        valid, upgraded_hash = verify_and_update(password, user.password_hash)
        if not valid:
            self._register_failed_attempt(user, now)
            self.repository.commit()
            raise InvalidCredentialsError()
        if not user.is_active:
            raise InvalidCredentialsError()
        if upgraded_hash is not None:
            user.password_hash = upgraded_hash

        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = now
        session = self._issue_session(
            user, family_id=uuid.uuid4(), user_agent=user_agent, now=now
        )
        self.repository.commit()
        return session

    def _register_failed_attempt(self, user: User, now: datetime) -> None:
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= self.settings.max_failed_login_attempts:
            user.locked_until = now + timedelta(minutes=self.settings.lockout_minutes)

    def refresh(self, *, raw_token: str, user_agent: str | None) -> AuthSession:
        now = datetime.now(UTC)
        stored = self.repository.get_refresh_token(
            hash_refresh_token(raw_token), for_update=True
        )
        if stored is None:
            raise InvalidRefreshTokenError()

        if stored.revoked_at is not None:
            # A token that was already rotated is being used again. Outside the
            # grace window this is treated as theft: the whole session is revoked.
            if now - stored.revoked_at > REUSE_GRACE:
                self.repository.revoke_family(stored.family_id, now)
                self.repository.commit()
            raise InvalidRefreshTokenError()

        if stored.expires_at <= now:
            raise InvalidRefreshTokenError()

        user = self.repository.get_user_by_id(stored.user_id)
        if user is None or not user.is_active:
            self.repository.revoke_family(stored.family_id, now)
            self.repository.commit()
            raise InvalidRefreshTokenError()

        stored.revoked_at = now
        session = self._issue_session(
            user, family_id=stored.family_id, user_agent=user_agent, now=now
        )
        self.repository.commit()
        return session

    def logout(self, *, raw_token: str | None) -> None:
        if not raw_token:
            return
        stored = self.repository.get_refresh_token(hash_refresh_token(raw_token))
        if stored is None:
            return
        self.repository.revoke_family(stored.family_id, datetime.now(UTC))
        self.repository.commit()

    def _issue_session(
        self,
        user: User,
        *,
        family_id: uuid.UUID,
        user_agent: str | None,
        now: datetime,
    ) -> AuthSession:
        raw_token, token_hash = generate_refresh_token()
        self.repository.add_refresh_token(
            RefreshToken(
                user_id=user.id,
                family_id=family_id,
                token_hash=token_hash,
                expires_at=now + timedelta(days=self.settings.refresh_token_days),
                user_agent=_clean_user_agent(user_agent),
            )
        )
        access_token, expires_in = create_access_token(user.id, self.settings, now=now)
        return AuthSession(
            access_token=access_token,
            expires_in=expires_in,
            refresh_token=raw_token,
            user=user,
        )
