import asyncio
import logging
import math
from typing import Any, Protocol

import httpx

from app.settings import Settings
from mcp_servers.providers.errors import ProviderError
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture

logger = logging.getLogger(__name__)
_logged_mock = False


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
        for evt in fixture.get("events", []):
            loc = str(evt.get("location", ""))
            if q_lower in loc.lower() or loc.lower() in q_lower:
                dest = evt["dest"]
                return {"lat": float(dest["lat"]), "lng": float(dest["lng"]), "formatted": loc}
        home = fixture["user"]["home"]
        if q_lower in str(home["label"]).lower():
            return {
                "lat": float(home["lat"]),
                "lng": float(home["lng"]),
                "formatted": str(home["label"]),
            }
        return {"lat": 12.9716, "lng": 77.5946, "formatted": query}

    async def get_routes(
        self,
        origin: tuple[float, float],
        dest: tuple[float, float],
        modes: list[str],
        depart_at: str | None = None,
    ) -> list[dict[str, Any]]:
        del origin, dest, depart_at
        routes = load_rainy_morning_fixture()["routes"]
        results: list[dict[str, Any]] = []
        for mode in modes:
            if mode == "DRIVE":
                r = routes["DRIVE"]
                results.append(
                    {
                        "mode": "DRIVE",
                        "eta_min": int(r["eta_min"]),
                        "distance_km": float(r["distance_km"]),
                        "walk_min": 0,
                    }
                )
            elif mode == "TWO_WHEELER":
                r = routes["TWO_WHEELER"]
                results.append(
                    {
                        "mode": "TWO_WHEELER",
                        "eta_min": int(r["eta_min"]),
                        "distance_km": float(r["distance_km"]),
                        "walk_min": 0,
                    }
                )
            elif mode == "TRANSIT":
                r = routes["TRANSIT_BUS"]
                results.append(
                    {
                        "mode": "TRANSIT",
                        "eta_min": int(r["eta_min"]),
                        "distance_km": float(routes["DRIVE"]["distance_km"]),
                        "walk_min": int(r["walk_min"]),
                    }
                )
            elif mode == "WALK":
                r = routes["WALK_TO_STATION"]
                results.append(
                    {
                        "mode": "WALK",
                        "eta_min": int(r["eta_min"]),
                        "distance_km": 0.6,
                        "walk_min": int(r["eta_min"]),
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
