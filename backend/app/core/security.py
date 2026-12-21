from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

MIN_PASSWORD_LENGTH = 10
MAX_PASSWORD_LENGTH = 128

_password_hash = PasswordHash((Argon2Hasher(),))

# Hash of a throwaway string, used to spend the same time on unknown emails.
_DUMMY_HASH = _password_hash.hash("dummy-password-used-for-timing")


def hash_password(password: str) -> str:
    return _password_hash.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return _password_hash.verify(password, password_hash)


def verify_and_update(password: str, password_hash: str) -> tuple[bool, str | None]:
    """Return (is_valid, new_hash). new_hash is set when the hash needs an upgrade."""
    return _password_hash.verify_and_update(password, password_hash)


def burn_password_check(password: str) -> None:
    """Spend the cost of a password check when the account does not exist."""
    _password_hash.verify(password, _DUMMY_HASH)


def validate_password_strength(password: str) -> list[str]:
    """Return human readable problems. An empty list means the password is valid."""
    problems: list[str] = []
    if len(password) < MIN_PASSWORD_LENGTH:
        problems.append(
            f"Password must be at least {MIN_PASSWORD_LENGTH} characters long."
        )
    if len(password) > MAX_PASSWORD_LENGTH:
        problems.append(
            f"Password must be at most {MAX_PASSWORD_LENGTH} characters long."
        )
    if password != password.strip():
        problems.append("Password must not start or end with spaces.")
    return problems
