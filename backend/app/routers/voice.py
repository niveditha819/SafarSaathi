import re

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse

from app.deps import get_current_user_id, get_repository
from app.models import VoiceLanguage, VoiceSpeakRequest
from app.repo.base import Repo
from app.services.voice import LocalAudioStore, build_alert_script, get_voice_service

router = APIRouter(tags=["voice"])

HASH_RE = re.compile(r"^[a-f0-9]{64}$")


@router.get("/voice/alert/{trip_id}")
async def get_voice_alert(
    trip_id: str,
    lang: VoiceLanguage | None = Query(default=None),
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> dict[str, object]:
    trip = repo.get_trip(trip_id)
    if not trip:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Trip not found"}
        )

    target_lang: VoiceLanguage = lang or repo.get_rules(user_id).voice_language
    text = build_alert_script(trip, lang=target_lang)
    audio_url = await get_voice_service().synthesize(text, lang=target_lang)
    return {"audioUrl": audio_url, "text": text, "lang": target_lang}


@router.post("/voice/speak")
async def speak_custom_phrase(req: VoiceSpeakRequest) -> dict[str, object]:
    """Synthesize a custom or sample phrase in Indian English, Hindi, or Kannada."""
    audio_url = await get_voice_service().synthesize(req.text, lang=req.lang)
    return {"audioUrl": audio_url, "text": req.text, "lang": req.lang}


@router.get("/voice/audio/{audio_hash}.mp3")
async def get_voice_audio(audio_hash: str) -> FileResponse:
    if not HASH_RE.match(audio_hash):
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Invalid audio hash"}
        )
    path = LocalAudioStore().path_for(audio_hash)
    if not path.exists():
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Audio file not found"}
        )
    return FileResponse(path, media_type="audio/mpeg")
