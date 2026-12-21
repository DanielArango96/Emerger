from typing import Annotated

from pydantic import AfterValidator

from app.core.security import validate_password_strength


def _check_password(value: str) -> str:
    problems = validate_password_strength(value)
    if problems:
        raise ValueError(" ".join(problems))
    return value


Password = Annotated[str, AfterValidator(_check_password)]
