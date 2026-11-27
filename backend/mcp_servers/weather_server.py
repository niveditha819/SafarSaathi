from fastmcp import FastMCP

from app.settings import get_settings
from mcp_servers.providers.weather_provider import get_weather_provider

mcp = FastMCP("weather")


@mcp.tool()
async def get_rain(lat: float, lng: float, start_iso: str, end_iso: str) -> dict[str, object]:
    """Get rain probability, precipitation mm/h, and hourly forecast for the trip window."""
    provider = get_weather_provider(get_settings())
    return await provider.get_rain(lat, lng, start_iso, end_iso)


if __name__ == "__main__":
    mcp.run(transport="http", port=8102)
