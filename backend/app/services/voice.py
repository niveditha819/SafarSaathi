import hashlib
import logging
from pathlib import Path
from typing import Protocol

import boto3
import httpx

from app.settings import Settings, get_settings

logger = logging.getLogger(__name__)
_logged_mock_voice = False

CACHE_DIR = Path(__file__).resolve().parents[2] / ".cache" / "audio"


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
        self._voice_id = voice_id or "21m00Tcm4TlvDq8ikWAM"
        self._model_id = model_id
        self._store = store

    async def synthesize(self, text: str) -> str | None:
        audio_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
        if isinstance(self._store, LocalAudioStore) and self._store.exists(audio_hash):
            return f"/api/voice/audio/{audio_hash}.mp3"

        url = f"https://api.elevenlabs.io/v1/text-to-speech/{self._voice_id}"
        headers = {
            "xi-api-key": self._api_key,
            "Accept": "audio/mpeg",
        }
        payload = {"text": text, "model_id": self._model_id}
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
    if not cfg.demo_mode and cfg.elevenlabs_api_key:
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
