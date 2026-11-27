import re

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.deps import get_repository
from app.repo.base import Repo
from app.services.voice import LocalAudioStore, get_voice_service

router = APIRouter(tags=["voice"])

HASH_RE = re.compile(r"^[a-f0-9]{64}$")


@router.get("/voice/alert/{trip_id}")
async def get_voice_alert(
    trip_id: str,
    repo: Repo = Depends(get_repository),
) -> dict[str, object]:
    trip = repo.get_trip(trip_id)
    if not trip:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Trip not found"}
        )
    text = f"Time to leave. {trip.explanation}"
    audio_url = await get_voice_service().synthesize(text)
    return {"audioUrl": audio_url, "text": text}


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
