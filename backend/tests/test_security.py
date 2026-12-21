import pytest
from pydantic import BaseModel, ValidationError

from app.core.security import (
    burn_password_check,
    hash_password,
    validate_password_strength,
    verify_and_update,
    verify_password,
)
from app.modules.auth.schemas import Password


class PasswordForm(BaseModel):
    password: Password


def test_hash_is_not_the_plain_password() -> None:
    hashed = hash_password("a-long-secret-password")

    assert "a-long-secret-password" not in hashed


def test_hash_uses_argon2id() -> None:
    assert hash_password("a-long-secret-password").startswith("$argon2id$")


def test_same_password_gets_different_hashes() -> None:
    first = hash_password("a-long-secret-password")
    second = hash_password("a-long-secret-password")

    assert first != second


def test_correct_password_verifies() -> None:
    hashed = hash_password("a-long-secret-password")

    assert verify_password("a-long-secret-password", hashed) is True


def test_wrong_password_does_not_verify() -> None:
    hashed = hash_password("a-long-secret-password")

    assert verify_password("another-password-entirely", hashed) is False


def test_verify_and_update_accepts_a_current_hash_without_rehash() -> None:
    hashed = hash_password("a-long-secret-password")

    valid, new_hash = verify_and_update("a-long-secret-password", hashed)

    assert valid is True
    assert new_hash is None


def test_verify_and_update_rejects_a_wrong_password() -> None:
    hashed = hash_password("a-long-secret-password")

    valid, _ = verify_and_update("wrong-password-here", hashed)

    assert valid is False


def test_burn_password_check_does_not_raise() -> None:
    burn_password_check("whatever-password")


@pytest.mark.parametrize(
    "password",
    ["a-valid-password", "x" * 10, "x" * 128, "with spaces inside ok"],
)
def test_acceptable_passwords_have_no_problems(password: str) -> None:
    assert validate_password_strength(password) == []


@pytest.mark.parametrize(
    "password",
    ["", "short", "x" * 9, "x" * 129, " leading-space-pass", "trailing-space-pass "],
)
def test_unacceptable_passwords_are_rejected(password: str) -> None:
    assert validate_password_strength(password) != []


def test_password_type_accepts_a_valid_value() -> None:
    assert PasswordForm(password="a-valid-password").password == "a-valid-password"


def test_password_type_rejects_a_short_value() -> None:
    with pytest.raises(ValidationError):
        PasswordForm(password="short")


def test_password_validation_error_does_not_echo_the_password() -> None:
    with pytest.raises(ValidationError) as error:
        PasswordForm(password="short")

    assert "short" not in str(error.value.errors(include_input=False))
