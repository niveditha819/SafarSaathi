import asyncio
import json
import logging
import math
import os
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Any, Protocol
from zoneinfo import ZoneInfo

import httpx

from app.settings import Settings
from mcp_servers.providers.errors import ProviderError
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture

logger = logging.getLogger(__name__)
_logged_mock = False
IST = ZoneInfo("Asia/Kolkata")

PLACES_PATH = Path(__file__).resolve().parents[2] / "config" / "bengaluru_places.json"


def is_golden_demo_route(origin: tuple[float, float], dest: tuple[float, float]) -> bool:
    """Return True for the documented Kengeri -> Koramangala golden demo route."""
    fixture = load_rainy_morning_fixture()
    home = fixture["user"]["home"]
    dbms_dest = fixture["events"][0]["dest"]
    origin_matches = (
        abs(origin[0] - float(home["lat"])) < 0.002
        and abs(origin[1] - float(home["lng"])) < 0.002
    ) or (
        abs(origin[0] - 12.9033) < 0.002 and abs(origin[1] - 77.4996) < 0.002
    )
    dest_matches = (
        abs(dest[0] - float(dbms_dest["lat"])) < 0.002
        and abs(dest[1] - float(dbms_dest["lng"])) < 0.002
    )
    return origin_matches and dest_matches


@lru_cache(maxsize=1)
def _load_places() -> list[dict[str, Any]]:
    return list(json.loads(PLACES_PATH.read_text(encoding="utf-8")))


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


class RouteProvider(Protocol):
    async def geocode(self, query: str) -> dict[str, Any]: ...

    async def get_routes(
        self,
        origin: tuple[float, float],
        dest: tuple[float, float],
        modes: list[str],
        depart_at: str | None = None,
    ) -> list[dict[str, Any]]: ...


class MockRouteProvider:
    async def geocode(self, query: str) -> dict[str, Any]:
        fixture = load_rainy_morning_fixture()
        q_lower = query.strip().lower()

        best_match: dict[str, Any] | None = None
        best_len = 0
        for place in _load_places():
            aliases = [str(a).lower() for a in place.get("aliases", [])]
            for alias in aliases:
                if (alias in q_lower or q_lower in alias) and len(alias) > best_len:
                    best_len = len(alias)
                    best_match = {
                        "lat": float(place["lat"]),
                        "lng": float(place["lng"]),
                        "formatted": str(place["formatted"]),
                    }
        if best_match:
            return best_match

        for evt in fixture.get("events", []):
            loc = str(evt.get("location", ""))
            if q_lower and (q_lower in loc.lower() or loc.lower() in q_lower):
                dest = evt["dest"]
                return {"lat": float(dest["lat"]), "lng": float(dest["lng"]), "formatted": loc}

        home = fixture["user"]["home"]
        if q_lower and q_lower in str(home["label"]).lower():
            return {
                "lat": float(home["lat"]),
                "lng": float(home["lng"]),
                "formatted": str(home["label"]),
            }

        if not os.environ.get("PYTEST_CURRENT_TEST") and q_lower:
            try:
                async with httpx.AsyncClient(timeout=2.5) as client:
                    resp = await client.get(
                        "https://nominatim.openstreetmap.org/search",
                        params={
                            "q": f"{query.strip()}, Bengaluru, Karnataka, India",
                            "format": "json",
                            "limit": 1,
                        },
                        headers={"User-Agent": "SafarSaathi/1.0"},
                    )
                if resp.status_code == 200:
                    items = resp.json()
                    if isinstance(items, list) and items:
                        first = items[0]
                        return {
                            "lat": float(first["lat"]),
                            "lng": float(first["lon"]),
                            "formatted": f"{query.strip().title()}, Bengaluru",
                        }
            except Exception as exc:
                logger.debug("Nominatim geocode fallback failed for %s: %s", query, exc)

        return {"lat": 12.9716, "lng": 77.5946, "formatted": query}

    async def get_routes(
        self,
        origin: tuple[float, float],
        dest: tuple[float, float],
        modes: list[str],
        depart_at: str | None = None,
    ) -> list[dict[str, Any]]:
        fixture = load_rainy_morning_fixture()
        routes = fixture["routes"]

        is_peak = True
        if depart_at:
            try:
                hour = datetime.fromisoformat(depart_at).astimezone(IST).hour
                is_peak = (8 <= hour < 11) or (17 <= hour < 21)
            except ValueError:
                is_peak = True

        if is_golden_demo_route(origin, dest):
            drive_eta = int(routes["DRIVE"]["eta_min"])
            drive_km = float(routes["DRIVE"]["distance_km"])
            two_eta = int(routes["TWO_WHEELER"]["eta_min"])
            two_km = float(routes["TWO_WHEELER"]["distance_km"])
            bus_eta = int(routes["TRANSIT_BUS"]["eta_min"])
            bus_walk = int(routes["TRANSIT_BUS"]["walk_min"])
            walk_eta = int(routes["WALK_TO_STATION"]["eta_min"])
        else:
            straight_km = _haversine_km(origin[0], origin[1], dest[0], dest[1])
            drive_km = round(max(2.0, straight_km * 1.35), 1)
            two_km = round(max(1.8, straight_km * 1.28), 1)
            drive_speed = 18.5 if is_peak else 25.0
            two_speed = 26.0 if is_peak else 31.0
            bus_speed = 14.5 if is_peak else 19.0
            drive_eta = max(10, round((drive_km / drive_speed) * 60.0))
            two_eta = max(8, round((two_km / two_speed) * 60.0))
            bus_eta = max(14, round((drive_km / bus_speed) * 60.0))
            bus_walk = 9
            walk_eta = 7

        results: list[dict[str, Any]] = []
        for mode in modes:
            if mode == "DRIVE":
                results.append(
                    {
                        "mode": "DRIVE",
                        "eta_min": drive_eta,
                        "distance_km": drive_km,
                        "walk_min": 0,
                    }
                )
            elif mode == "TWO_WHEELER":
                results.append(
                    {
                        "mode": "TWO_WHEELER",
                        "eta_min": two_eta,
                        "distance_km": two_km,
                        "walk_min": 0,
                    }
                )
            elif mode == "TRANSIT":
                results.append(
                    {
                        "mode": "TRANSIT",
                        "eta_min": bus_eta,
                        "distance_km": drive_km,
                        "walk_min": bus_walk,
                    }
                )
            elif mode == "WALK":
                results.append(
                    {
                        "mode": "WALK",
                        "eta_min": walk_eta,
                        "distance_km": 0.6,
                        "walk_min": walk_eta,
                    }
                )
        return results


def _parse_duration_minutes(duration_str: str) -> int:
    if not duration_str.endswith("s"):
        raise ProviderError("google_routes", f"Unexpected duration format: {duration_str}")
    seconds = float(duration_str[:-1])
    return max(1, math.ceil(seconds / 60.0))


class GoogleRouteProvider:
    def __init__(self, api_key: str) -> None:
        self._api_key = api_key

    async def geocode(self, query: str) -> dict[str, Any]:
        url = "https://maps.googleapis.com/maps/api/geocode/json"
        params = {"address": query, "region": "in", "key": self._api_key}
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, params=params)
        if resp.status_code >= 400:
            raise ProviderError("google_geocode", f"HTTP {resp.status_code}")
        payload = resp.json()
        status = payload.get("status")
        if status != "OK" or not payload.get("results"):
            raise ProviderError("google_geocode", f"Geocode failed: {status}")
        first = payload["results"][0]
        loc = first["geometry"]["location"]
        return {
            "lat": float(loc["lat"]),
            "lng": float(loc["lng"]),
            "formatted": str(first.get("formatted_address", query)),
        }

    async def _fetch_route_for_mode(
        self,
        client: httpx.AsyncClient,
        origin: tuple[float, float],
        dest: tuple[float, float],
        mode: str,
        depart_at: str | None,
    ) -> dict[str, Any]:
        url = "https://routes.googleapis.com/directions/v2:computeRoutes"
        headers = {
            "X-Goog-Api-Key": self._api_key,
            "X-Goog-FieldMask": "routes.duration,routes.distanceMeters",
        }
        body: dict[str, Any] = {
            "origin": {"location": {"latLng": {"latitude": origin[0], "longitude": origin[1]}}},
            "destination": {"location": {"latLng": {"latitude": dest[0], "longitude": dest[1]}}},
            "travelMode": mode,
        }
        if mode in ("DRIVE", "TWO_WHEELER"):
            body["routingPreference"] = "TRAFFIC_AWARE"
        if depart_at and mode in ("DRIVE", "TWO_WHEELER"):
            body["departureTime"] = depart_at

        resp = await client.post(url, headers=headers, json=body)
        if resp.status_code >= 400:
            raise ProviderError("google_routes", f"HTTP {resp.status_code} for mode {mode}")
        data = resp.json()
        routes = data.get("routes") or []
        if not routes:
            raise ProviderError("google_routes", f"No routes returned for {mode}")
        route = routes[0]
        eta_min = _parse_duration_minutes(str(route["duration"]))
        distance_km = round(float(route.get("distanceMeters", 0)) / 1000.0, 2)
        return {
            "mode": mode,
            "eta_min": eta_min,
            "distance_km": distance_km,
            "walk_min": eta_min if mode == "WALK" else 0,
        }

    async def get_routes(
        self,
        origin: tuple[float, float],
        dest: tuple[float, float],
        modes: list[str],
        depart_at: str | None = None,
    ) -> list[dict[str, Any]]:
        async with httpx.AsyncClient(timeout=8.0) as client:
            tasks = [
                self._fetch_route_for_mode(client, origin, dest, mode, depart_at) for mode in modes
            ]
            return list(await asyncio.gather(*tasks))


def get_route_provider(settings: Settings) -> RouteProvider:
    global _logged_mock
    if not settings.demo_mode and settings.google_maps_api_key:
        return GoogleRouteProvider(settings.google_maps_api_key)
    if not _logged_mock:
        logger.info("route provider=mock")
        _logged_mock = True
    return MockRouteProvider()
