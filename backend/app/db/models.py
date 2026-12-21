"""Import every model module so Alembic sees all tables in Base.metadata."""

from app.modules.auth import models as auth_models

__all__ = ["auth_models"]
