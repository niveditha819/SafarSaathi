from fastmcp import FastMCP

from app.settings import get_settings
from mcp_servers.providers.route_provider import get_route_provider

mcp = FastMCP("route")


@mcp.tool()
async def geocode(query: str) -> dict[str, object]:
    """Resolve a Bengaluru address into latitude, longitude, and formatted label."""
    provider = get_route_provider(get_settings())
    return await provider.geocode(query)


@mcp.tool()
async def get_routes(
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
    modes: list[str],
    depart_at: str | None = None,
) -> dict[str, object]:
    """Fetch door-to-door route ETAs and distances for DRIVE, TWO_WHEELER, TRANSIT, and WALK."""
    provider = get_route_provider(get_settings())
    routes = await provider.get_routes(
        (origin_lat, origin_lng), (dest_lat, dest_lng), modes, depart_at
    )
    return {"routes": routes}


if __name__ == "__main__":
    mcp.run(transport="http", port=8101)
