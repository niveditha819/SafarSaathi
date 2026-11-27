import re
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.deps import get_repository
from app.repo.base import Repo
from app.services.voice import LocalAudioStore, get_voice_service
from engine.types import Mode

router = APIRouter(tags=["voice"])

HASH_RE = re.compile(r"^[a-f0-9]{64}$")
IST = ZoneInfo("Asia/Kolkata")

_MODE_WORDS = {
    Mode.METRO: "Metro",
    Mode.BUS: "Bus",
    Mode.CAB: "Cab",
    Mode.AUTO: "Auto",
    Mode.BIKE_TAXI: "Bike taxi",
}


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

    local = trip.leave_at.astimezone(IST)
    hour12 = local.hour % 12 or 12
    meridiem = "AM" if local.hour < 12 else "PM"
    leave_str = f"{hour12}:{local.minute:02d} {meridiem}"
    mode_word = _MODE_WORDS[trip.best.mode]
    raining = trip.weather.rain_prob >= 0.4 and trip.weather.precip_mm_h > 0
    weather_clause = (
        "It is raining outside, so please " if raining else "Please "
    )
    text = (
        f"Time to leave. {weather_clause}leave at {leave_str} and take the {mode_word} "
        f"to {trip.event.location}. Your trip will take {trip.best.eta_min} minutes "
        f"and the fare is ₹{trip.best.cost_inr}."
    )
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
