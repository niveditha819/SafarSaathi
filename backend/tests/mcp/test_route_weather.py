import json
from datetime import date

import httpx
import pytest
import respx
from fastmcp import Client

from app.services import clock
from mcp_servers.providers.errors import ProviderError
from mcp_servers.providers.route_provider import GoogleRouteProvider
from mcp_servers.providers.weather_provider import OpenMeteoProvider
from mcp_servers.route_server import mcp as route_mcp
from mcp_servers.weather_server import mcp as weather_mcp


def _tool_dict(result: object) -> dict[str, object]:
    data = getattr(result, "data", None)
    if isinstance(data, dict):
        return data
    content = getattr(result, "content", [])
    if content:
        text = getattr(content[0], "text", "{}")
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    raise AssertionError(f"Unexpected MCP result: {result!r}")


def test_clock_demo_returns_0840_ist() -> None:
    dt = clock.now(base_date=date(2026, 11, 27))
    assert dt.hour == 8
    assert dt.minute == 40
    assert dt.utcoffset() is not None
    assert dt.utcoffset().total_seconds() == 5.5 * 3600


async def test_route_mcp_in_memory_demo() -> None:
    async with Client(route_mcp) as client:
        geo = _tool_dict(await client.call_tool("geocode", {"query": "Koramangala"}))
        assert geo["lat"] == pytest.approx(12.9352)

        routes = _tool_dict(
            await client.call_tool(
                "get_routes",
                {
                    "origin_lat": 12.9033,
                    "origin_lng": 77.4996,
                    "dest_lat": 12.9352,
                    "dest_lng": 77.6245,
                    "modes": ["DRIVE", "TWO_WHEELER", "TRANSIT", "WALK"],
                },
            )
        )
        by_mode = {r["mode"]: r for r in routes["routes"]}  # type: ignore[index]
        assert by_mode["DRIVE"]["eta_min"] == 46
        assert by_mode["TRANSIT"]["walk_min"] == 18


async def test_weather_mcp_in_memory_demo() -> None:
    async with Client(weather_mcp) as client:
        wx = _tool_dict(
            await client.call_tool(
                "get_rain",
                {
                    "lat": 12.9352,
                    "lng": 77.6245,
                    "start_iso": "2026-11-27T08:40:00+05:30",
                    "end_iso": "2026-11-27T10:00:00+05:30",
                },
            )
        )
        assert wx["rain_prob"] == pytest.approx(0.7)
        assert wx["precip_mm_h"] == pytest.approx(2.0)


@respx.mock
async def test_google_route_provider_parses_duration_and_errors() -> None:
    respx.get("https://maps.googleapis.com/maps/api/geocode/json").mock(
        return_value=httpx.Response(
            200,
            json={
                "status": "OK",
                "results": [
                    {
                        "formatted_address": "Koramangala, Bengaluru",
                        "geometry": {"location": {"lat": 12.9352, "lng": 77.6245}},
                    }
                ],
            },
        )
    )
    respx.post("https://routes.googleapis.com/directions/v2:computeRoutes").mock(
        return_value=httpx.Response(
            200,
            json={"routes": [{"duration": "1234s", "distanceMeters": 14500}]},
        )
    )

    provider = GoogleRouteProvider(api_key="test-key")
    geo = await provider.geocode("Koramangala")
    assert geo["lat"] == pytest.approx(12.9352)

    routes = await provider.get_routes((12.9, 77.5), (12.93, 77.62), ["DRIVE"])
    assert routes[0]["eta_min"] == 21
    assert routes[0]["distance_km"] == pytest.approx(14.5)

    respx.get("https://maps.googleapis.com/maps/api/geocode/json").mock(
        return_value=httpx.Response(200, json={"status": "REQUEST_DENIED", "results": []})
    )
    with pytest.raises(ProviderError):
        await provider.geocode("Koramangala")


@respx.mock
async def test_open_meteo_provider_parses_window() -> None:
    respx.get("https://api.open-meteo.com/v1/forecast").mock(
        return_value=httpx.Response(
            200,
            json={
                "hourly": {
                    "time": [
                        "2026-11-27T08:00",
                        "2026-11-27T09:00",
                        "2026-11-27T10:00",
                    ],
                    "precipitation_probability": [30, 80, 50],
                    "precipitation": [0.0, 3.5, 1.2],
                }
            },
        )
    )

    provider = OpenMeteoProvider()
    res = await provider.get_rain(
        12.93,
        77.62,
        "2026-11-27T08:40:00+05:30",
        "2026-11-27T10:00:00+05:30",
    )
    assert res["rain_prob"] == pytest.approx(0.8)
    assert res["precip_mm_h"] == pytest.approx(3.5)


async def test_mock_route_provider_bengaluru_places() -> None:
    async with Client(route_mcp) as client:
        wf = _tool_dict(await client.call_tool("geocode", {"query": "Whitefield"}))
        assert wf["formatted"] == "Whitefield, Bengaluru"
        airport = _tool_dict(await client.call_tool("geocode", {"query": "Kempegowda Airport"}))
        assert "Airport" in str(airport["formatted"])

        routes = _tool_dict(
            await client.call_tool(
                "get_routes",
                {
                    "origin_lat": 12.9033,
                    "origin_lng": 77.4996,
                    "dest_lat": float(airport["lat"]),  # type: ignore[arg-type]
                    "dest_lng": float(airport["lng"]),  # type: ignore[arg-type]
                    "modes": ["DRIVE"],
                },
            )
        )
        drive = routes["routes"][0]  # type: ignore[index]
        assert drive["distance_km"] > 40.0
        assert drive["eta_min"] > 90
