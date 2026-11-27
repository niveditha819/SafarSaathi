from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT_ENV,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Mode
    demo_mode: bool = True
    app_env: str = "local"
    demo_clock: str = "08:40"
    tz: str = "Asia/Kolkata"
    frontend_origin: str = "http://localhost:5173"

    # AI
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-4-5"

    # Data / MCP
    gtfs_dir: str = "data/gtfs/fixture"
    mcp_route_url: str = ""
    mcp_weather_url: str = ""
    mcp_transit_url: str = ""
    mcp_ride_url: str = ""
    mcp_notify_url: str = ""
    mcp_calendar_url: str = ""

    # Google
    google_maps_api_key: str = ""
    google_client_id: str = ""
    google_client_secret: str = ""
    google_refresh_token: str = ""

    # Voice
    elevenlabs_api_key: str = ""
    elevenlabs_voice_id: str = ""
    elevenlabs_model_id: str = "eleven_multilingual_v2"

    # Web Push
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:team4bit@example.com"

    # Security
    approval_secret: str = "change-me-32-bytes-min"

    # AWS
    aws_region: str = "ap-south-1"
    ddb_table: str = "safarsaathi"
    use_dynamo: bool = False
    audio_bucket: str = ""
    secrets_id: str = ""
    scheduler_role_arn: str = ""
    scheduled_function_arn: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
