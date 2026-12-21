from fastapi import APIRouter

from app.modules.auth.setup_router import router as setup_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(setup_router)
