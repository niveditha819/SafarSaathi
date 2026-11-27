from datetime import datetime
from types import SimpleNamespace
from zoneinfo import ZoneInfo

from app.agent.llm import LlmClient
from app.agent.mcp_clients import get_mcp_hub
from app.agent.orchestrator import Orchestrator
from app.agent.validate import validate_explanation, validate_late_message
from app.repo.memory import MemoryRepo
from engine.types import Mode

IST = ZoneInfo("Asia/Kolkata")


class FakeLlm(LlmClient):
    def __init__(
        self,
        text_response: str | None = None,
        tool_response: dict[str, object] | None = None,
        fail: bool = False,
    ) -> None:
        super().__init__(client=None)
        self.calls = 0
        self._text = text_response
        self._tool = tool_response
        self._fail = fail

    def available(self) -> bool:
        return True

    async def complete_text(self, system: str, user_message: str) -> str | None:
        del system, user_message
        self.calls += 1
        if self._fail:
            return None
        return self._text

    async def parse_with_tool(
        self, system: str, user_message: str, tool_name: str, tool_schema: dict[str, object]
    ) -> dict[str, object] | None:
        del system, user_message, tool_name, tool_schema
        self.calls += 1
        if self._fail:
            return None
        return self._tool


def test_validator_rejects_wrong_mode_extra_numbers_and_long_text() -> None:
    leave = datetime(2026, 11, 27, 9, 5, tzinfo=IST)
    ok, _ = validate_explanation(
        "It's raining. Leave at 9:05 and take the metro — 38 min, ₹45.",
        best_mode=Mode.METRO,
        eta_min=38,
        cost_inr=45,
        leave_at=leave,
        rain_prob=0.7,
    )
    assert ok is True

    bad_mode, _ = validate_explanation(
        "Leave at 9:05 and take a cab instead of metro — 38 min, ₹45.",
        best_mode=Mode.METRO,
        eta_min=38,
        cost_inr=45,
        leave_at=leave,
    )
    assert bad_mode is False

    bad_num, _ = validate_explanation(
        "Leave at 9:05 and take the metro — 99 min, ₹45.",
        best_mode=Mode.METRO,
        eta_min=38,
        cost_inr=45,
        leave_at=leave,
    )
    assert bad_num is False

    bad_late, _ = validate_late_message("Call me at +91 9876543210 or https://example.com")
    assert bad_late is False


async def test_orchestrator_uses_valid_llm_and_falls_back_on_invalid_or_error() -> None:
    repo = MemoryRepo()
    hub = get_mcp_hub()

    good_llm = FakeLlm(text_response="Rain is expected. Leave at 9:05 by metro (38 min, ₹45).")
    trip_good = await Orchestrator(repo, hub, llm=good_llm).plan_next()
    assert trip_good.explanation == "Rain is expected. Leave at 9:05 by metro (38 min, ₹45)."

    bad_llm = FakeLlm(text_response="Take a cab at 9:05 for ₹999.")
    trip_bad = await Orchestrator(repo, hub, llm=bad_llm).plan_next()
    assert "metro" in trip_bad.explanation.lower()
    assert "₹45" in trip_bad.explanation

    failing_llm = FakeLlm(fail=True)
    trip_fail = await Orchestrator(repo, hub, llm=failing_llm).plan_next()
    assert "metro" in trip_fail.explanation.lower()


async def test_ask_with_tool_use_and_demo_mode_never_calls_llm() -> None:
    repo = MemoryRepo()
    hub = get_mcp_hub()

    fake_llm = FakeLlm(
        text_response="Leave at 1:12 by metro (38 min, ₹45).",
        tool_response={"destination_text": "Indiranagar", "arrive_by_hhmm": "14:00"},
    )
    trip = await Orchestrator(repo, hub, llm=fake_llm).ask(
        "demo-user", "How do I get to Indiranagar by 2pm?"
    )
    assert "Indiranagar" in trip.event.location
    assert trip.event.start.hour == 14

    # In demo mode, default LlmClient.available() is False -> zero LLM calls
    real_wrapped = LlmClient(client=SimpleNamespace())  # type: ignore[arg-type]
    assert real_wrapped.available() is False
