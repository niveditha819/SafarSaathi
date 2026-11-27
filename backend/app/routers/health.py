from fastapi import APIRouter

from app.settings import get_settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def get_health() -> dict[str, object]:
    settings = get_settings()
    return {
        "status": "ok",
        "demoMode": settings.demo_mode,
        "providers": {},
    }
