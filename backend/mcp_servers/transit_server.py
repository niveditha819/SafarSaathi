from datetime import datetime
from zoneinfo import ZoneInfo

from fastmcp import FastMCP

from app.settings import get_settings
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture
from mcp_servers.providers.gtfs import get_gtfs_index

IST = ZoneInfo("Asia/Kolkata")
mcp = FastMCP("transit")


@mcp.tool()
async def nearest_station(lat: float, lng: float) -> dict[str, object]:
    """Find the nearest Namma Metro station to the given coordinates."""
    settings = get_settings()
    if settings.demo_mode:
        transit = load_rainy_morning_fixture()["transit"]
        orig = transit["origin_station"]
        dest = transit["dest_station"]
        # Pick whichever fixture station is closer to the queried coordinate
        d_orig = (lat - float(orig["lat"])) ** 2 + (lng - float(orig["lng"])) ** 2
        d_dest = (lat - float(dest["lat"])) ** 2 + (lng - float(dest["lng"])) ** 2
        if d_orig <= d_dest:
            return {
                "station_id": str(orig["id"]),
                "name": str(orig["name"]),
                "walk_min": int(transit["access_walk_min"]),
            }
        return {
            "station_id": str(dest["id"]),
            "name": str(dest["name"]),
            "walk_min": int(transit["egress_walk_min"]),
        }

    idx = get_gtfs_index(settings.gtfs_dir)
    nearest = idx.nearest_station(lat, lng)
    walk_min = max(3, min(15, round(float(nearest["distance_m"]) / 80.0)))
    return {
        "station_id": str(nearest["station_id"]),
        "name": str(nearest["name"]),
        "walk_min": walk_min,
    }


@mcp.tool()
async def next_departures(
    from_station: str,
    to_station: str,
    after_iso: str,
    n: int = 6,
) -> dict[str, object]:
    """Return the next N metro departures from GTFS between two station IDs."""
    dt = datetime.fromisoformat(after_iso).astimezone(IST)
    after_sec = dt.hour * 3600 + dt.minute * 60 + dt.second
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
    """Return the INR metro fare between two station IDs."""
    settings = get_settings()
    if settings.demo_mode:
        fare = int(load_rainy_morning_fixture()["transit"]["fare_inr"])
        return {"fare_inr": fare}
    idx = get_gtfs_index(settings.gtfs_dir)
    return {"fare_inr": idx.estimate_fare(from_station, to_station)}


if __name__ == "__main__":
    mcp.run(transport="http", port=8103)
