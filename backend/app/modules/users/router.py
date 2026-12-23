import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.dependencies import CurrentUser, require_permission
from app.modules.auth.models import User
from app.modules.auth.permissions import PermissionCode
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import (
    PasswordReset,
    RoleOut,
    UserCreate,
    UserOut,
    UserPage,
    UserUpdate,
)
from app.modules.users.service import UserService

router = APIRouter(prefix="/users", tags=["users"])

CanRead = Depends(require_permission(PermissionCode.USERS_READ))
CanManage = Depends(require_permission(PermissionCode.USERS_MANAGE))


def get_user_service(db: Annotated[Session, Depends(get_db)]) -> UserService:
    return UserService(UserRepository(db))


ServiceDep = Annotated[UserService, Depends(get_user_service)]


def _to_out(user: User) -> UserOut:
    from datetime import UTC, datetime

    locked = user.locked_until is not None and user.locked_until > datetime.now(UTC)
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.name,
        is_active=user.is_active,
        locked=locked,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
    )


@router.get("/roles", response_model=list[RoleOut], dependencies=[CanRead])
def list_roles(service: ServiceDep) -> list[RoleOut]:
    return [RoleOut.model_validate(role) for role in service.list_roles()]


@router.get("", response_model=UserPage, dependencies=[CanRead])
def list_users(
    service: ServiceDep,
    q: Annotated[str | None, Query(max_length=100)] = None,
    role_id: uuid.UUID | None = None,
    is_active: bool | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> UserPage:
    users, total = service.search(
        query=q, role_id=role_id, is_active=is_active, page=page, page_size=page_size
    )
    return UserPage(
        items=[_to_out(user) for user in users],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[CanManage],
)
def create_user(payload: UserCreate, service: ServiceDep) -> UserOut:
    return _to_out(service.create(payload))


@router.get("/{user_id}", response_model=UserOut, dependencies=[CanRead])
def get_user(user_id: uuid.UUID, service: ServiceDep) -> UserOut:
    return _to_out(service.get(user_id))


@router.patch("/{user_id}", response_model=UserOut, dependencies=[CanManage])
def update_user(
    user_id: uuid.UUID,
    payload: UserUpdate,
    service: ServiceDep,
    actor: CurrentUser,
) -> UserOut:
    return _to_out(service.update(user_id, payload, actor=actor))


@router.post(
    "/{user_id}/password",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[CanManage],
)
def reset_password(
    user_id: uuid.UUID, payload: PasswordReset, service: ServiceDep
) -> Response:
    service.reset_password(user_id, payload.password)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
