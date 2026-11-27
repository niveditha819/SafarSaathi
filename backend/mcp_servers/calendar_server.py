from fastmcp import FastMCP

from app.settings import get_settings
from mcp_servers.providers.calendar_provider import get_calendar_provider

mcp = FastMCP("calendar")


@mcp.tool()
async def list_events(start_iso: str, end_iso: str) -> dict[str, object]:
    """List upcoming Google Calendar events within [start_iso, end_iso]."""
    provider = get_calendar_provider(get_settings())
    events = await provider.list_events(start_iso, end_iso)
    return {"events": events}


if __name__ == "__main__":
    mcp.run(transport="http", port=8106)
