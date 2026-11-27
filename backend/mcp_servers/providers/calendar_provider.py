import logging
from typing import Any, Protocol

import httpx

from app.services import clock
from app.settings import Settings
from mcp_servers.providers.errors import ProviderError
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture
from mcp_servers.providers.google_auth import refresh_google_access_token

logger = logging.getLogger(__name__)
_logged_mock = False


class CalendarProvider(Protocol):
    async def list_events(self, start_iso: str, end_iso: str) -> list[dict[str, Any]]: ...


class MockCalendarProvider:
    async def list_events(self, start_iso: str, end_iso: str) -> list[dict[str, Any]]:
        del start_iso, end_iso
        fixture = load_rainy_morning_fixture()
        ref_date = clock.now().date()
        events: list[dict[str, Any]] = []
        for evt in fixture.get("events", []):
            start_dt = clock.today_at(str(evt["start"]), base_date=ref_date)
            events.append(
                {
                    "id": str(evt["id"]),
                    "title": str(evt["title"]),
                    "start": start_dt.isoformat(),
                    "location": str(evt.get("location", "")),
                    "organizer_email": evt.get("organizer_email"),
                }
            )
        return events


class GoogleCalendarProvider:
    def __init__(self, client_id: str, client_secret: str, refresh_token: str) -> None:
        self._client_id = client_id
        self._client_secret = client_secret
        self._refresh_token = refresh_token

    async def list_events(self, start_iso: str, end_iso: str) -> list[dict[str, Any]]:
        access_token = await refresh_google_access_token(
            self._client_id, self._client_secret, self._refresh_token
        )
        url = "https://www.googleapis.com/calendar/v3/calendars/primary/events"
        params = {
            "timeMin": start_iso,
            "timeMax": end_iso,
            "singleEvents": "true",
            "orderBy": "startTime",
            "maxResults": 10,
        }
        headers = {"Authorization": f"Bearer {access_token}"}
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, params=params, headers=headers)
        if resp.status_code >= 400:
            raise ProviderError("google_calendar", f"HTTP {resp.status_code}")

        items = resp.json().get("items", [])
        mapped: list[dict[str, Any]] = []
        for item in items:
            start_obj = item.get("start") or {}
            start_dt = start_obj.get("dateTime")
            if not start_dt:
                # Skip all-day events or events lacking a dateTime
                continue
            organizer = (item.get("organizer") or {}).get("email")
            mapped.append(
                {
                    "id": str(item.get("id", "")),
                    "title": str(item.get("summary") or "Untitled event"),
                    "start": str(start_dt),
                    "location": str(item.get("location") or ""),
                    "organizer_email": organizer,
                }
            )
        return mapped


def get_calendar_provider(settings: Settings) -> CalendarProvider:
    global _logged_mock
    has_oauth = bool(
        settings.google_client_id
        and settings.google_client_secret
        and settings.google_refresh_token
    )
    if not settings.demo_mode and has_oauth:
        return GoogleCalendarProvider(
            settings.google_client_id,
            settings.google_client_secret,
            settings.google_refresh_token,
        )
    if not _logged_mock:
        logger.info("calendar provider=mock")
        _logged_mock = True
    return MockCalendarProvider()
