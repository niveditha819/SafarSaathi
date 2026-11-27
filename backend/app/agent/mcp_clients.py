import asyncio
import json
import logging
import time
from functools import lru_cache
from typing import Any

from fastmcp import Client

from app.settings import get_settings
from mcp_servers import (
    calendar_server,
    notify_server,
    ride_server,
    route_server,
    transit_server,
    weather_server,
)

logger = logging.getLogger(__name__)


def _normalise_result(result: object) -> dict[str, Any]:
    data = getattr(result, "data", None)
    if isinstance(data, dict):
        return dict(data)
    structured = getattr(result, "structured_content", None)
    if isinstance(structured, dict):
        return dict(structured)
    content = getattr(result, "content", None) or []
    if content:
        text = getattr(content[0], "text", None)
        if isinstance(text, str):
            parsed = json.loads(text)
            if isinstance(parsed, dict):
                return parsed
            return {"value": parsed}
    if isinstance(result, dict):
        return dict(result)
    raise ValueError(f"Unable to normalise MCP tool result: {result!r}")


class McpHub:
    """Unified FastMCP client hub supporting in-memory (local/demo) and HTTP (prod) transports."""

    def __init__(self) -> None:
        settings = get_settings()
        self._targets: dict[str, Any] = {
            "route": settings.mcp_route_url or route_server.mcp,
            "weather": settings.mcp_weather_url or weather_server.mcp,
            "transit": settings.mcp_transit_url or transit_server.mcp,
            "ride": settings.mcp_ride_url or ride_server.mcp,
            "notify": settings.mcp_notify_url or notify_server.mcp,
            "calendar": settings.mcp_calendar_url or calendar_server.mcp,
        }

    async def call(self, server: str, tool: str, **args: Any) -> dict[str, Any]:
        target = self._targets[server]
        started = time.perf_counter()
        try:
            async with asyncio.timeout(8.0):
                async with Client(target) as client:
                    raw = await client.call_tool(tool, args)
                    parsed = _normalise_result(raw)
                    latency_ms = round((time.perf_counter() - started) * 1000, 1)
                    logger.info(
                        "mcp.call server=%s tool=%s latency_ms=%s", server, tool, latency_ms
                    )
                    return parsed
        except Exception as exc:
            latency_ms = round((time.perf_counter() - started) * 1000, 1)
            logger.warning(
                "mcp.error server=%s tool=%s latency_ms=%s err=%s",
                server,
                tool,
                latency_ms,
                exc,
            )
            raise


@lru_cache(maxsize=1)
def get_mcp_hub() -> McpHub:
    return McpHub()
