from fastapi import APIRouter

from app.settings import get_settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def get_health() -> dict[str, object]:
    settings = get_settings()
    has_google_oauth = bool(
        settings.google_client_id
        and settings.google_client_secret
        and settings.google_refresh_token
    )
    route_provider = (
        "google" if (not settings.demo_mode and settings.google_maps_api_key) else "mock"
    )
    return {
        "status": "ok",
        "demoMode": settings.demo_mode,
        "providers": {
            "route": route_provider,
            "weather": "open-meteo" if not settings.demo_mode else "mock",
            "transit": "gtfs" if not settings.demo_mode else "mock",
            "ride": "table" if not settings.demo_mode else "mock",
            "ocr": "claude" if settings.anthropic_api_key else "disabled",
            "mail": "gmail" if (not settings.demo_mode and has_google_oauth) else "mock",
            "calendar": "google" if (not settings.demo_mode and has_google_oauth) else "mock",
            "voice": "elevenlabs-monika" if settings.elevenlabs_api_key else "browser-speech",
        },
    }
