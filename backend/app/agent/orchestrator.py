import asyncio
import json
import logging
import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app.agent.llm import LlmClient
from app.agent.mcp_clients import McpHub
from app.agent.prompts import (
    EXPLAIN_TEMPLATE_USER,
    LATE_MESSAGE_PROMPT,
    PARSE_QUERY_PROMPT,
    SYSTEM_PROMPT,
)
from app.agent.validate import validate_explanation, validate_late_message
from app.models import TripEventSchema, TripSchema
from app.repo.base import Repo
from app.services import clock
from app.services.planner import format_template_explanation, plan_trip
from app.services.scheduler import get_scheduler

logger = logging.getLogger(__name__)
IST = ZoneInfo("Asia/Kolkata")


class NoUpcomingEventError(Exception):
    def __init__(self, missing: list[str] | None = None) -> None:
        self.missing = missing or []
        super().__init__("Add a location to your next event")


def _fallback_parse_ask(text: str, now_dt: datetime) -> tuple[str, datetime]:
    place = text.strip()
    match_to = re.search(r"\bto\s+([A-Za-z0-9 ,.-]+?)(?:\s+by\s+|\s+at\s+|\?|$)", text, re.I)
    if match_to:
        place = match_to.group(1).strip()

    arrive_by = now_dt + timedelta(minutes=60)
    match_time = re.search(r"\b(?:by|at)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b", text, re.I)
    if match_time:
        hour = int(match_time.group(1))
        minute = int(match_time.group(2) or 0)
        ampm = (match_time.group(3) or "").lower()
        if ampm == "pm" and hour < 12:
            hour += 12
        elif ampm == "am" and hour == 12:
            hour = 0
        arrive_by = now_dt.replace(hour=hour % 24, minute=minute, second=0, microsecond=0)
        if arrive_by <= now_dt:
            arrive_by += timedelta(days=1)
    return place, arrive_by


class Orchestrator:
    """Coordinates Calendar + parallel MCP data + deterministic engine + validated Claude text."""

    def __init__(self, repo: Repo, hub: McpHub, llm: LlmClient | None = None) -> None:
        self._repo = repo
        self._hub = hub
        self._llm = llm or LlmClient()

    async def _explain(self, trip: TripSchema, raining: bool) -> str:
        local = trip.leave_at.astimezone(IST)
        hour12 = local.hour % 12 or 12
        leave_str = f"{hour12}:{local.minute:02d} {'AM' if local.hour < 12 else 'PM'}"
        alt = next(
            (o for o in trip.options if o.mode != trip.best.mode and not o.excluded_reason), None
        )

        payload = {
            "bestMode": trip.best.mode.value,
            "etaMin": trip.best.eta_min,
            "costInr": trip.best.cost_inr,
            "leaveAt": leave_str,
            "raining": raining,
            "rainPercent": round(trip.weather.rain_prob * 100),
            "reasonCodes": [c.value for c in trip.reason_codes],
            "topAlternative": (
                {"mode": alt.mode.value, "etaMin": alt.eta_min, "costInr": alt.cost_inr}
                if alt
                else None
            ),
        }

        if self._llm.available():
            candidate = await self._llm.complete_text(
                SYSTEM_PROMPT,
                EXPLAIN_TEMPLATE_USER.format(data_json=json.dumps(payload)),
            )
            if candidate:
                ok, reason = validate_explanation(
                    candidate,
                    best_mode=trip.best.mode,
                    eta_min=trip.best.eta_min,
                    cost_inr=trip.best.cost_inr,
                    leave_at=trip.leave_at,
                    rain_prob=trip.weather.rain_prob,
                )
                if ok:
                    logger.info("explanationSource=llm")
                    return candidate
                logger.warning("LLM explanation rejected (%s); using template", reason)

        logger.info("explanationSource=template")
        return format_template_explanation(
            leave_at=trip.leave_at,
            best_mode=trip.best.mode,
            eta_min=trip.best.eta_min,
            cost_inr=trip.best.cost_inr,
            raining=raining,
        )

    async def list_today_events(self) -> list[TripEventSchema]:
        now_dt = clock.now()
        start_iso = now_dt.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        end_iso = (now_dt + timedelta(hours=24)).isoformat()
        res = await self._hub.call("calendar", "list_events", start_iso=start_iso, end_iso=end_iso)
        events = []
        for raw in res.get("events", []):
            events.append(
                TripEventSchema(
                    id=str(raw["id"]),
                    title=str(raw["title"]),
                    start=datetime.fromisoformat(str(raw["start"])).astimezone(IST),
                    location=str(raw.get("location") or ""),
                    organizer_email=raw.get("organizer_email"),
                )
            )
        return events

    async def plan_next(self, user_id: str = "demo-user") -> TripSchema:
        async with asyncio.timeout(20.0):
            now_dt = clock.now()
            events = await self.list_today_events()
            missing_locs: list[str] = []
            chosen_event: TripEventSchema | None = None
            for evt in events:
                if evt.start <= now_dt:
                    continue
                if not evt.location.strip():
                    missing_locs.append(f"Missing location for event: {evt.title}")
                    continue
                chosen_event = evt
                break

            if chosen_event is None:
                raise NoUpcomingEventError(missing_locs)

            user = self._repo.get_user(user_id)
            home = user["home"]
            geo = await self._hub.call("route", "geocode", query=chosen_event.location)
            trip, weather, _ = await plan_trip(
                user_id=user_id,
                event=chosen_event,
                origin=(float(home["lat"]), float(home["lng"])),
                dest=(float(geo["lat"]), float(geo["lng"])),
                repo=self._repo,
                hub=self._hub,
            )
            explanation = await self._explain(trip, weather.is_raining())
            merged_missing = list(dict.fromkeys([*missing_locs, *trip.missing]))
            updated = trip.model_copy(
                update={"explanation": explanation, "missing": merged_missing}
            )
            self._repo.put_trip(user_id, updated)
            get_scheduler().schedule_trip_jobs(updated)
            return updated

    async def ask(self, user_id: str, text: str) -> TripSchema:
        async with asyncio.timeout(20.0):
            now_dt = clock.now()
            place, arrive_by = _fallback_parse_ask(text, now_dt)

            if self._llm.available():
                parsed = await self._llm.parse_with_tool(
                    system=SYSTEM_PROMPT,
                    user_message=PARSE_QUERY_PROMPT.format(user_text=text),
                    tool_name="set_trip_request",
                    tool_schema={
                        "type": "object",
                        "properties": {
                            "destination_text": {"type": "string"},
                            "arrive_by_hhmm": {"type": ["string", "null"]},
                        },
                        "required": ["destination_text"],
                    },
                )
                if parsed and parsed.get("destination_text"):
                    place = str(parsed["destination_text"]).strip()
                    hhmm = parsed.get("arrive_by_hhmm")
                    if isinstance(hhmm, str) and re.match(r"^\d{2}:\d{2}$", hhmm):
                        arrive_by = clock.today_at(hhmm, base_date=now_dt.date())
                        if arrive_by <= now_dt:
                            arrive_by += timedelta(days=1)

            user = self._repo.get_user(user_id)
            home = user["home"]
            geo = await self._hub.call("route", "geocode", query=place)
            synthetic = TripEventSchema(
                id=f"ask-{int(now_dt.timestamp())}",
                title=f"Trip to {place}",
                start=arrive_by,
                location=str(geo.get("formatted", place)),
                organizer_email=None,
            )
            trip, weather, _ = await plan_trip(
                user_id=user_id,
                event=synthetic,
                origin=(float(home["lat"]), float(home["lng"])),
                dest=(float(geo["lat"]), float(geo["lng"])),
                repo=self._repo,
                hub=self._hub,
            )
            explanation = await self._explain(trip, weather.is_raining())
            updated = trip.model_copy(update={"explanation": explanation})
            self._repo.put_trip(user_id, updated)
            return updated

    async def draft_late(
        self,
        trip: TripSchema,
        minutes_late: int,
        reason: str,
    ) -> str:
        organizer = (trip.event.organizer_email or "there").split("@")[0].replace(".", " ").title()
        if self._llm.available():
            candidate = await self._llm.complete_text(
                SYSTEM_PROMPT,
                LATE_MESSAGE_PROMPT.format(
                    organizer=organizer,
                    event_title=trip.event.title,
                    minutes_late=minutes_late,
                    reason=reason,
                ),
            )
            if candidate:
                ok, _ = validate_late_message(candidate)
                if ok:
                    return candidate
        return (
            f"Hi {organizer}, I'm running about {minutes_late} minutes late for "
            f"{trip.event.title} due to {reason}. Sorry for the delay — on my way."
        )
