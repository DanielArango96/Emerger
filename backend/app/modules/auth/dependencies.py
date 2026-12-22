from collections.abc import Callable
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import ForbiddenError, UnauthorizedError
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.auth.permissions import PermissionCode
from app.modules.auth.repository import AuthRepository
from app.modules.auth.tokens import decode_access_token

_bearer = HTTPBearer(auto_error=False, description="Access token from /auth/login")


class BearerUnauthorizedError(UnauthorizedError):
    """401 that tells the client which scheme is expected."""


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> User:
    if credentials is None:
        raise BearerUnauthorizedError()

    user_id = decode_access_token(credentials.credentials, settings)
    user = AuthRepository(db).get_user_by_id(user_id)
    if user is None or not user.is_active:
        raise BearerUnauthorizedError("Invalid or expired token.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_permission(*required: PermissionCode) -> Callable[[User], User]:
    """Build a dependency that only lets users holding every given permission in."""

    def dependency(user: CurrentUser) -> User:
        granted = {permission.code for permission in user.role.permissions}
        missing = [code.value for code in required if code.value not in granted]
        if missing:
            raise ForbiddenError()
        return user

    return dependency
