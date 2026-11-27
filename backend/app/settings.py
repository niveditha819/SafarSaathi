import json
import logging
import os
from functools import lru_cache
from pathlib import Path

import boto3
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"
logger = logging.getLogger(__name__)

_SECRET_KEYS = (
    "ANTHROPIC_API_KEY",
    "GOOGLE_MAPS_API_KEY",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN",
    "ELEVENLABS_API_KEY",
    "ELEVENLABS_VOICE_ID",
    "APPROVAL_SECRET",
    "VAPID_PRIVATE_KEY",
)


def _overlay_aws_secret(secrets_id: str, aws_region: str) -> None:
    if not secrets_id:
        return
    try:
        client = boto3.client("secretsmanager", region_name=aws_region)
        resp = client.get_secret_value(SecretId=secrets_id)
        raw = resp.get("SecretString")
        if not raw:
            return
        data = json.loads(raw)
        if isinstance(data, dict):
            for key in _SECRET_KEYS:
                val = data.get(key)
                if isinstance(val, str) and val and not os.environ.get(key):
                    os.environ[key] = val
    except Exception as exc:
        logger.warning("Failed to load Secrets Manager secret %s: %s", secrets_id, exc)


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
    elevenlabs_voice_id: str = "1qEiC6qsybMkmnNdVMbK"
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
    secrets_id = os.environ.get("SECRETS_ID", "")
    aws_region = os.environ.get("AWS_REGION", "ap-south-1")
    if secrets_id:
        _overlay_aws_secret(secrets_id, aws_region)
    return Settings()
