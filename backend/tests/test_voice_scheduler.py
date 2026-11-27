from pathlib import Path

import httpx
import respx

from app.agent.mcp_clients import get_mcp_hub
from app.models import TripState
from app.repo.memory import MemoryRepo
from app.services import clock
from app.services.push import send_web_push
from app.services.scheduler import (
    execute_job,
    fast_forward_due_jobs,
    get_scheduler,
    trigger_late_check,
)
from app.services.voice import (
    DEFAULT_MONIKA_VOICE_ID,
    ElevenLabsVoice,
    LocalAudioStore,
    format_speech_text,
    resolve_voice_id,
)


def test_monika_voice_alias_resolution() -> None:
    assert resolve_voice_id("") == DEFAULT_MONIKA_VOICE_ID
    assert resolve_voice_id("minica") == DEFAULT_MONIKA_VOICE_ID
    assert resolve_voice_id("Monica") == DEFAULT_MONIKA_VOICE_ID


def test_speech_text_formats_time_and_currency_naturally() -> None:
    spoken = format_speech_text(
        "Time to leave. Leave at 9:05 AM for DBMS class at 10:00 AM. It takes 38 min and costs ₹45."
    )
    assert "nine oh five A M" in spoken
    assert "ten A M" in spoken
    assert "38 minutes" in spoken
    assert "45 rupees" in spoken


@respx.mock
async def test_elevenlabs_voice_caches_mp3(tmp_path: Path) -> None:
    route = respx.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{DEFAULT_MONIKA_VOICE_ID}"
    ).mock(return_value=httpx.Response(200, content=b"ID3-fake-mp3"))
    store = LocalAudioStore(cache_dir=tmp_path)
    voice = ElevenLabsVoice(
        api_key="xi-test",
        voice_id="minica",
        model_id="eleven_multilingual_v2",
        store=store,
    )
    url1 = await voice.synthesize("Leave at 9:05")
    url2 = await voice.synthesize("Leave at 9:05")
    assert url1 == url2
    assert url1 is not None and url1.endswith(".mp3")
    assert route.call_count == 1


def test_push_noop_without_vapid_keys() -> None:
    assert send_web_push({"endpoint": "https://push.example/1"}, {"title": "Hi"}) is False


async def test_scheduler_fast_forward_and_single_late_draft() -> None:
    clock.reset_demo_clock()
    repo = MemoryRepo()
    hub = get_mcp_hub()

    from app.agent.orchestrator import Orchestrator

    trip = await Orchestrator(repo, hub).plan_next()
    get_scheduler().schedule_trip_jobs(trip)

    # Fast-forward to 09:05 -> leave_now fires
    await fast_forward_due_jobs("09:05", repo=repo, hub=hub)
    alert = repo.get_active_alert("demo-user")
    assert alert is not None
    assert alert.type == "LEAVE_NOW"
    updated = repo.get_trip(trip.trip_id)
    assert updated is not None and updated.state == TripState.ALERTED

    # Mark left -> EN_ROUTE, then fast-forward to 09:52 -> single late draft
    repo.put_trip("demo-user", updated.model_copy(update={"state": TripState.EN_ROUTE}))
    await fast_forward_due_jobs("09:52", repo=repo, hub=hub)
    msg1 = repo.get_pending_message("demo-user")
    assert msg1 is not None
    assert msg1.minutes_late == 10

    # Calling late check again at same delay returns the same draft (no spam)
    msg2 = await trigger_late_check(repo.get_trip(trip.trip_id), repo, hub)  # type: ignore[arg-type]
    assert msg2 is not None and msg2.msg_id == msg1.msg_id

    # Rescore job runs cleanly
    res = await execute_job(trip.trip_id, "rescore", repo=repo, hub=hub)
    assert res["ok"] is True
    clock.reset_demo_clock()


def test_multilingual_speech_formatting_hindi_and_kannada() -> None:
    hi = format_speech_text("कृपया 9:05 AM पर निकलें। किराया ₹45 और समय 38 min है।", lang="hi-IN")
    assert "सुबह नौ बजकर पाँच मिनट" in hi
    assert "45 रुपये" in hi
    assert "38 मिनट" in hi

    kn = format_speech_text("9:05 AMಕ್ಕೆ ಹೊರಡಿ. ದರ ₹45, ಸಮಯ 38 min.", lang="kn-IN")
    assert "ಬೆಳಗ್ಗೆ ಒಂಬತ್ತು ಗಂಟೆ ಐದು ನಿಮಿಷ" in kn
    assert "45 ರೂಪಾಯಿ" in kn
    assert "38 ನಿಮಿಷ" in kn
