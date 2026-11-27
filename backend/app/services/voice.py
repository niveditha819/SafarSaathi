import hashlib
import logging
import re
from pathlib import Path
from typing import Protocol

import boto3
import httpx

from app.settings import Settings, get_settings

logger = logging.getLogger(__name__)
_logged_mock_voice = False

CACHE_DIR = Path(__file__).resolve().parents[2] / ".cache" / "audio"
DEFAULT_MONIKA_VOICE_ID = "1qEiC6qsybMkmnNdVMbK"
VOICE_ALIASES: dict[str, str] = {
    "monika": DEFAULT_MONIKA_VOICE_ID,
    "monica": DEFAULT_MONIKA_VOICE_ID,
    "minica": DEFAULT_MONIKA_VOICE_ID,
    "monika sogam": DEFAULT_MONIKA_VOICE_ID,
}

_TIME_RE = re.compile(r"\b(\d{1,2}):(\d{2})(?:\s*(AM|PM))?\b", re.IGNORECASE)
_ONES = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen",
]
_TENS = ["", "", "twenty", "thirty", "forty", "fifty"]


def _num_to_words(n: int) -> str:
    if n < 20:
        return _ONES[n]
    tens, rem = divmod(n, 10)
    return _TENS[tens] if rem == 0 else f"{_TENS[tens]} {_ONES[rem]}"


def _replace_time_match(match: re.Match[str]) -> str:
    hour = int(match.group(1))
    minute = int(match.group(2))
    ampm = match.group(3)
    hour12 = (hour % 12) or 12 if hour > 12 or hour == 0 else hour
    hour_words = _num_to_words(hour12)
    if minute == 0:
        min_words = "o'clock" if not ampm else ""
    elif minute < 10:
        min_words = f"oh {_ONES[minute]}"
    else:
        min_words = _num_to_words(minute)
    suffix = f" {ampm.upper()[0]} {ampm.upper()[1]}" if ampm else ""
    joined = f"{hour_words} {min_words}".strip()
    return f"{joined}{suffix}"


def resolve_voice_id(voice_id: str) -> str:
    cleaned = voice_id.strip()
    if not cleaned:
        return DEFAULT_MONIKA_VOICE_ID
    return VOICE_ALIASES.get(cleaned.lower(), cleaned)


def format_speech_text(text: str) -> str:
    """Convert times (9:05 AM -> nine oh five A M), currency, and units to full spoken phrases."""
    spoken = _TIME_RE.sub(_replace_time_match, text)
    spoken = re.sub(r"₹\s*([\d,]+)", lambda m: f"{m.group(1).replace(',', '')} rupees", spoken)
    spoken = re.sub(r"\b(\d+)\s*min\b", r"\1 minutes", spoken, flags=re.IGNORECASE)
    spoken = spoken.replace("—", ", ").replace("·", ", ")
    return spoken


class AudioStore(Protocol):
    async def save(self, key: str, audio_bytes: bytes) -> str: ...


class LocalAudioStore:
    def __init__(self, cache_dir: Path | None = None) -> None:
        self._dir = cache_dir or CACHE_DIR

    def path_for(self, audio_hash: str) -> Path:
        return self._dir / f"{audio_hash}.mp3"

    def exists(self, audio_hash: str) -> bool:
        return self.path_for(audio_hash).exists()

    async def save(self, key: str, audio_bytes: bytes) -> str:
        self._dir.mkdir(parents=True, exist_ok=True)
        path = self.path_for(key)
        path.write_bytes(audio_bytes)
        return f"/api/voice/audio/{key}.mp3"


class S3AudioStore:
    def __init__(self, bucket: str, region: str) -> None:
        self._bucket = bucket
        self._s3 = boto3.client("s3", region_name=region)

    async def save(self, key: str, audio_bytes: bytes) -> str:
        s3_key = f"audio/{key}.mp3"
        self._s3.put_object(
            Bucket=self._bucket,
            Key=s3_key,
            Body=audio_bytes,
            ContentType="audio/mpeg",
        )
        url = self._s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": self._bucket, "Key": s3_key},
            ExpiresIn=3600,
        )
        return str(url)


class VoiceService(Protocol):
    async def synthesize(self, text: str) -> str | None: ...


class MockVoice:
    async def synthesize(self, text: str) -> str | None:
        del text
        return None


class ElevenLabsVoice:
    def __init__(
        self,
        api_key: str,
        voice_id: str,
        model_id: str,
        store: LocalAudioStore | S3AudioStore,
    ) -> None:
        self._api_key = api_key
        self._voice_id = resolve_voice_id(voice_id)
        self._model_id = model_id
        self._store = store

    async def synthesize(self, text: str) -> str | None:
        spoken = format_speech_text(text)
        cache_key = f"{self._voice_id}:{self._model_id}:{spoken}"
        audio_hash = hashlib.sha256(cache_key.encode("utf-8")).hexdigest()
        if isinstance(self._store, LocalAudioStore) and self._store.exists(audio_hash):
            return f"/api/voice/audio/{audio_hash}.mp3"

        url = f"https://api.elevenlabs.io/v1/text-to-speech/{self._voice_id}"
        headers = {
            "xi-api-key": self._api_key,
            "Accept": "audio/mpeg",
        }
        payload = {
            "text": spoken,
            "model_id": self._model_id,
            "voice_settings": {
                "stability": 0.45,
                "similarity_boost": 0.78,
                "style": 0.25,
                "use_speaker_boost": True,
            },
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(url, headers=headers, json=payload)
            if resp.status_code >= 400:
                logger.warning("ElevenLabs error HTTP %s", resp.status_code)
                return None
            return await self._store.save(audio_hash, resp.content)
        except Exception as exc:
            logger.warning("ElevenLabs synthesis failed: %s", exc)
            return None


def get_voice_service(settings: Settings | None = None) -> VoiceService:
    global _logged_mock_voice
    cfg = settings or get_settings()
    if cfg.elevenlabs_api_key:
        store: LocalAudioStore | S3AudioStore
        if cfg.app_env == "prod" and cfg.audio_bucket:
            store = S3AudioStore(cfg.audio_bucket, cfg.aws_region)
        else:
            store = LocalAudioStore()
        return ElevenLabsVoice(
            api_key=cfg.elevenlabs_api_key,
            voice_id=cfg.elevenlabs_voice_id,
            model_id=cfg.elevenlabs_model_id,
            store=store,
        )
    if not _logged_mock_voice:
        logger.info("voice provider=mock")
        _logged_mock_voice = True
    return MockVoice()
