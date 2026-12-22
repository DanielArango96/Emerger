from app.core.errors import UnauthorizedError


class InvalidCredentialsError(UnauthorizedError):
    code = "invalid_credentials"
    default_message = "Invalid email or password."


class InvalidRefreshTokenError(UnauthorizedError):
    code = "invalid_refresh_token"
    default_message = "The session is invalid or has expired. Sign in again."
