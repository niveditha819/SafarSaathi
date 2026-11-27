import logging
from datetime import datetime
from typing import Any, Protocol

import httpx

from app.settings import Settings
from mcp_servers.providers.errors import ProviderError
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture

logger = logging.getLogger(__name__)
_logged_mock = False


class WeatherProvider(Protocol):
    async def get_rain(
        self,
        lat: float,
        lng: float,
        start_iso: str,
        end_iso: str,
    ) -> dict[str, Any]: ...


class MockWeatherProvider:
    async def get_rain(
        self,
        lat: float,
        lng: float,
        start_iso: str,
        end_iso: str,
    ) -> dict[str, Any]:
        del lat, lng
        weather = load_rainy_morning_fixture()["weather"]
        hourly = list(weather["hourly"])
        rain_prob = float(weather["rain_prob"])
        precip_mm_h = float(weather["precip_mm_h"])
        try:
            ref_dt = datetime.fromisoformat(start_iso)
            end_dt = datetime.fromisoformat(end_iso)
            if end_dt.hour >= 12 or ref_dt.hour >= 11:
                target_hour = max(ref_dt.hour, end_dt.hour - 1)
                best_slot = None
                for slot in hourly:
                    slot_hour = int(str(slot["time"]).split(":")[0])
                    if slot_hour <= target_hour:
                        best_slot = slot
                if best_slot:
                    rain_prob = float(best_slot["rain_prob"])
                    precip_mm_h = float(best_slot["precip_mm_h"])
        except ValueError:
            pass
        return {
            "rain_prob": rain_prob,
            "precip_mm_h": precip_mm_h,
            "hourly": hourly,
        }


class OpenMeteoProvider:
    async def get_rain(
        self,
        lat: float,
        lng: float,
        start_iso: str,
        end_iso: str,
    ) -> dict[str, Any]:
        url = "https://api.open-meteo.com/v1/forecast"
        params = {
            "latitude": lat,
            "longitude": lng,
            "hourly": "precipitation_probability,precipitation",
            "timezone": "Asia/Kolkata",
            "forecast_days": 2,
        }
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, params=params)
        if resp.status_code >= 400:
            raise ProviderError("open_meteo", f"HTTP {resp.status_code}")

        hourly = resp.json().get("hourly", {})
        times: list[str] = hourly.get("time", [])
        probs: list[float] = hourly.get("precipitation_probability", [])
        precips: list[float] = hourly.get("precipitation", [])

        start_dt = datetime.fromisoformat(start_iso).replace(tzinfo=None, minute=0, second=0)
        end_dt = datetime.fromisoformat(end_iso).replace(tzinfo=None, minute=59, second=59)

        selected: list[dict[str, Any]] = []
        for t_str, prob, precip in zip(times, probs, precips, strict=False):
            t_dt = datetime.fromisoformat(t_str)
            if start_dt <= t_dt <= end_dt:
                selected.append(
                    {
                        "time": t_str,
                        "rain_prob": round(float(prob) / 100.0, 2),
                        "precip_mm_h": float(precip),
                    }
                )

        if not selected and times:
            selected = [
                {
                    "time": times[0],
                    "rain_prob": round(float(probs[0]) / 100.0, 2),
                    "precip_mm_h": float(precips[0]),
                }
            ]

        max_prob = max((row["rain_prob"] for row in selected), default=0.0)
        max_precip = max((row["precip_mm_h"] for row in selected), default=0.0)
        return {
            "rain_prob": max_prob,
            "precip_mm_h": max_precip,
            "hourly": selected,
        }


def get_weather_provider(settings: Settings) -> WeatherProvider:
    global _logged_mock
    if not settings.demo_mode:
        return OpenMeteoProvider()
    if not _logged_mock:
        logger.info("weather provider=mock")
        _logged_mock = True
    return MockWeatherProvider()
