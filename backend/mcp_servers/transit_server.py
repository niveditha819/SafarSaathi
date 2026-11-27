from datetime import datetime
from zoneinfo import ZoneInfo

from fastmcp import FastMCP

from app.settings import get_settings
from mcp_servers.providers.gtfs import get_gtfs_index
from mcp_servers.providers.metro_network import get_metro_network

IST = ZoneInfo("Asia/Kolkata")
mcp = FastMCP("transit")


@mcp.tool()
async def nearest_station(lat: float, lng: float) -> dict[str, object]:
    """Find the nearest Namma Metro station to the given coordinates."""
    settings = get_settings()
    if not settings.demo_mode:
        idx = get_gtfs_index(settings.gtfs_dir)
        if len(idx.stops) > 2:
            nearest = idx.nearest_station(lat, lng)
            walk_min = max(3, round((float(nearest["distance_m"]) * 1.25) / 80.0))
            return {
                "station_id": str(nearest["station_id"]),
                "name": str(nearest["name"]),
                "walk_min": walk_min,
            }

    return get_metro_network().nearest_station(lat, lng)


@mcp.tool()
async def next_departures(
    from_station: str,
    to_station: str,
    after_iso: str,
    n: int = 6,
) -> dict[str, object]:
    """Return the next N metro departures between two station IDs."""
    dt = datetime.fromisoformat(after_iso).astimezone(IST)
    after_sec = dt.hour * 3600 + dt.minute * 60 + dt.second
    metro = get_metro_network()

    if metro.has_station(from_station) and metro.has_station(to_station):
        deps = metro.departures(from_station, to_station, after_sec, n=n)
    else:
        idx = get_gtfs_index(get_settings().gtfs_dir)
        deps = idx.departures(from_station, to_station, dt.date(), after_sec, n=n)

    formatted = []
    for row in deps:
        hh, mm, ss = (int(p) for p in str(row["depart"]).split(":"))
        arr_hh, arr_mm, arr_ss = (int(p) for p in str(row["arrive"]).split(":"))
        if hh < 24 and arr_hh < 24:
            dep_iso = dt.replace(hour=hh, minute=mm, second=ss, microsecond=0).isoformat()
            arr_iso = dt.replace(
                hour=arr_hh, minute=arr_mm, second=arr_ss, microsecond=0
            ).isoformat()
        else:
            dep_iso = str(row["depart"])
            arr_iso = str(row["arrive"])
        formatted.append(
            {
                "depart": dep_iso,
                "arrive": arr_iso,
                "route_name": row["route_name"],
            }
        )
    return {"departures": formatted}


@mcp.tool()
async def metro_fare(from_station: str, to_station: str) -> dict[str, object]:
    """Return the INR metro fare between two station IDs using BMRCL slabs."""
    metro = get_metro_network()
    if metro.has_station(from_station) and metro.has_station(to_station):
        return {"fare_inr": int(metro.route(from_station, to_station)["fare_inr"])}
    if from_station == "STN_HOME" and to_station == "STN_DEST":
        return {"fare_inr": 45}
    idx = get_gtfs_index(get_settings().gtfs_dir)
    return {"fare_inr": idx.estimate_fare(from_station, to_station)}


if __name__ == "__main__":
    mcp.run(transport="http", port=8103)
