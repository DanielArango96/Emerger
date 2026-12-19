from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db

router = APIRouter(tags=["health"])

DbSession = Annotated[Session, Depends(get_db)]


class HealthResponse(BaseModel):
    status: str
    database: str
    app: str
    version: str
    environment: str


@router.get("/health", response_model=HealthResponse)
def health(response: Response, db: DbSession) -> HealthResponse:
    settings = get_settings()
    try:
        db.execute(text("SELECT 1"))
        database_up = True
    except SQLAlchemyError:
        database_up = False
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return HealthResponse(
        status="ok" if database_up else "degraded",
        database="up" if database_up else "down",
        app=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
    )
