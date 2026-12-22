import uuid
from typing import Annotated

from pydantic import AfterValidator, BaseModel, EmailStr, Field

from app.core.security import MAX_PASSWORD_LENGTH, validate_password_strength


def _check_password(value: str) -> str:
    problems = validate_password_strength(value)
    if problems:
        raise ValueError(" ".join(problems))
    return value


Password = Annotated[str, AfterValidator(_check_password)]


class LoginRequest(BaseModel):
    email: EmailStr
    password: Annotated[str, Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)]


class AuthUser(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: str
    permissions: list[str]


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: AuthUser
