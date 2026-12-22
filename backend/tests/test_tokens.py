import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.core.config import get_settings
from app.core.errors import UnauthorizedError
from app.modules.auth.tokens import (
    ALGORITHM,
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_refresh_token,
)

SETTINGS = get_settings()


def _claims(**overrides: object) -> dict[str, object]:
    now = datetime.now(UTC)
    claims: dict[str, object] = {
        "sub": str(uuid.uuid4()),
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    claims.update(overrides)
    return claims


def _sign(claims: dict[str, object], secret: str | None = None) -> str:
    key = secret or SETTINGS.jwt_secret.get_secret_value()
    return jwt.encode(claims, key, algorithm=ALGORITHM)


def test_access_token_round_trip() -> None:
    user_id = uuid.uuid4()
    token, _ = create_access_token(user_id, SETTINGS)

    assert decode_access_token(token, SETTINGS) == user_id


def test_access_token_lifetime_matches_settings() -> None:
    _, expires_in = create_access_token(uuid.uuid4(), SETTINGS)

    assert expires_in == SETTINGS.access_token_minutes * 60


def test_expired_access_token_is_rejected() -> None:
    long_ago = datetime.now(UTC) - timedelta(hours=1)
    token, _ = create_access_token(uuid.uuid4(), SETTINGS, now=long_ago)

    with pytest.raises(UnauthorizedError):
        decode_access_token(token, SETTINGS)


def test_tampered_access_token_is_rejected() -> None:
    token, _ = create_access_token(uuid.uuid4(), SETTINGS)
    other, _ = create_access_token(uuid.uuid4(), SETTINGS)
    header, _, signature = token.split(".")
    _, other_payload, _ = other.split(".")

    with pytest.raises(UnauthorizedError):
        decode_access_token(f"{header}.{other_payload}.{signature}", SETTINGS)


def test_token_signed_with_another_secret_is_rejected() -> None:
    token = _sign(_claims(), secret="x" * 40)

    with pytest.raises(UnauthorizedError):
        decode_access_token(token, SETTINGS)


def test_unsigned_token_is_rejected() -> None:
    token = jwt.encode(_claims(), "", algorithm="none")

    with pytest.raises(UnauthorizedError):
        decode_access_token(token, SETTINGS)


def test_token_without_subject_is_rejected() -> None:
    claims = _claims()
    del claims["sub"]

    with pytest.raises(UnauthorizedError):
        decode_access_token(_sign(claims), SETTINGS)


def test_token_with_wrong_type_is_rejected() -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token(_sign(_claims(type="refresh")), SETTINGS)


def test_garbage_is_rejected() -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token("not-a-jwt", SETTINGS)


def test_refresh_tokens_are_random_and_only_the_hash_is_derived() -> None:
    first_raw, first_hash = generate_refresh_token()
    second_raw, _ = generate_refresh_token()

    assert first_raw != second_raw
    assert first_hash == hash_refresh_token(first_raw)
    assert first_hash != first_raw
    assert len(first_hash) == 64
    assert len(first_raw) >= 60
