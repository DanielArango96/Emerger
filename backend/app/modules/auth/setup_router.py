import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.repository import AuthRepository
from app.modules.auth.schemas import Password
from app.modules.auth.service import SetupService

router = APIRouter(prefix="/setup", tags=["setup"])


def get_setup_service(db: Annotated[Session, Depends(get_db)]) -> SetupService:
    return SetupService(AuthRepository(db))


SetupServiceDep = Annotated[SetupService, Depends(get_setup_service)]


class SetupStatus(BaseModel):
    setup_required: bool


class SetupRequest(BaseModel):
    email: EmailStr
    full_name: Annotated[str, Field(min_length=2, max_length=150)]
    password: Password


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str


@router.get("/status", response_model=SetupStatus)
def setup_status(service: SetupServiceDep) -> SetupStatus:
    return SetupStatus(setup_required=service.is_setup_required())


@router.post("", response_model=UserSummary, status_code=status.HTTP_201_CREATED)
def run_setup(
    payload: SetupRequest,
    service: SetupServiceDep,
    db: Annotated[Session, Depends(get_db)],
) -> UserSummary:
    user = service.create_initial_admin(
        email=payload.email,
        full_name=payload.full_name,
        password=payload.password,
    )
    db.commit()
    return UserSummary.model_validate(user)
