import heapq
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from mcp_servers.providers.gtfs import format_gtfs_seconds, haversine_m

METRO_PATH = Path(__file__).resolve().parents[2] / "config" / "bengaluru_metro.json"
SLABS_PATH = Path(__file__).resolve().parents[2] / "config" / "metro_fare_slabs.json"


@dataclass(frozen=True)
class MetroStation:
    station_id: str
    name: str
    line: str
    lat: float
    lng: float
    km: float


class MetroNetwork:
    """Namma Metro (Purple, Green, Yellow) station lookup, routing, timetable, and BMRCL fare."""

    def __init__(self) -> None:
        raw = json.loads(METRO_PATH.read_text(encoding="utf-8"))
        self.slabs: list[dict[str, Any]] = list(
            json.loads(SLABS_PATH.read_text(encoding="utf-8"))["slabs"]
        )
        self.stations: dict[str, MetroStation] = {}
        self.adj: dict[str, list[tuple[str, float, int, int]]] = {}

        for line_name, items in raw.get("lines", {}).items():
            line_stations: list[MetroStation] = []
            for item in items:
                st = MetroStation(
                    station_id=str(item["id"]),
                    name=str(item["name"]),
                    line=str(line_name),
                    lat=float(item["lat"]),
                    lng=float(item["lng"]),
                    km=float(item["km"]),
                )
                self.stations[st.station_id] = st
                self.adj.setdefault(st.station_id, [])
                line_stations.append(st)

            for idx in range(len(line_stations) - 1):
                a = line_stations[idx]
                b = line_stations[idx + 1]
                seg_km = abs(b.km - a.km)
                self.adj[a.station_id].append((b.station_id, seg_km, 1, 0))
                self.adj[b.station_id].append((a.station_id, seg_km, 1, 0))

        for xfer in raw.get("interchanges", []):
            pair = [str(s) for s in xfer.get("stations", [])]
            if len(pair) == 2 and pair[0] in self.stations and pair[1] in self.stations:
                self.adj[pair[0]].append((pair[1], 0.0, 0, 1))
                self.adj[pair[1]].append((pair[0], 0.0, 0, 1))

    def has_station(self, station_id: str) -> bool:
        return station_id in self.stations

    def nearest_station(self, lat: float, lng: float) -> dict[str, Any]:
        best_station: MetroStation | None = None
        best_dist_m = float("inf")
        for st in self.stations.values():
            dist_m = haversine_m(lat, lng, st.lat, st.lng)
            if dist_m < best_dist_m:
                best_dist_m = dist_m
                best_station = st
        assert best_station is not None
        walk_min = max(3, round((best_dist_m * 1.25) / 80.0))
        return {
            "station_id": best_station.station_id,
            "name": best_station.name,
            "line": best_station.line,
            "distance_m": round(best_dist_m, 1),
            "walk_min": walk_min,
        }

    def route(self, from_id: str, to_id: str) -> dict[str, Any]:
        if from_id == to_id:
            st = self.stations[from_id]
            return {
                "rail_km": 0.0,
                "stops": 0,
                "transfers": 0,
                "in_vehicle_min": 0,
                "fare_inr": int(self.slabs[0]["fare_inr"]),
                "route_name": f"Namma Metro {st.line} Line",
            }

        # Dijkstra minimizing total travel minutes (rail_km * 1.85 + stops * 0.35 + transfers * 4)
        heap: list[tuple[float, float, int, int, str]] = [(0.0, 0.0, 0, 0, from_id)]
        best_cost: dict[str, float] = {from_id: 0.0}
        result: tuple[float, int, int] | None = None

        while heap:
            cost, km_acc, stops_acc, xfer_acc, cur = heapq.heappop(heap)
            if cur == to_id:
                result = (km_acc, stops_acc, xfer_acc)
                break
            if cost > best_cost.get(cur, float("inf")):
                continue
            for nxt, seg_km, step_stop, step_xfer in self.adj.get(cur, []):
                edge_cost = seg_km * 1.85 + step_stop * 0.35 + step_xfer * 4.0
                nxt_cost = cost + edge_cost
                if nxt_cost < best_cost.get(nxt, float("inf")):
                    best_cost[nxt] = nxt_cost
                    heapq.heappush(
                        heap,
                        (
                            nxt_cost,
                            km_acc + seg_km,
                            stops_acc + step_stop,
                            xfer_acc + step_xfer,
                            nxt,
                        ),
                    )

        if result is None:
            s1, s2 = self.stations[from_id], self.stations[to_id]
            km_total = round((haversine_m(s1.lat, s1.lng, s2.lat, s2.lng) / 1000.0) * 1.25, 2)
            stops, transfers = max(1, round(km_total / 1.4)), 0
        else:
            km_total, stops, transfers = result
            km_total = round(km_total, 2)

        in_vehicle_min = max(4, round(km_total * 1.85 + stops * 0.35 + transfers * 4.0))
        fare_inr = int(self.slabs[-1]["fare_inr"])
        for slab in self.slabs:
            if km_total <= float(slab["max_km"]):
                fare_inr = int(slab["fare_inr"])
                break

        src_line = self.stations[from_id].line
        dst_line = self.stations[to_id].line
        route_name = (
            f"Namma Metro {src_line} Line"
            if src_line == dst_line
            else f"Namma Metro {src_line} → {dst_line} Line"
        )
        return {
            "rail_km": km_total,
            "stops": stops,
            "transfers": transfers,
            "in_vehicle_min": in_vehicle_min,
            "fare_inr": fare_inr,
            "route_name": route_name,
        }

    def departures(
        self,
        from_id: str,
        to_id: str,
        after_seconds: int,
        n: int = 120,
    ) -> list[dict[str, Any]]:
        info = self.route(from_id, to_id)
        travel_sec = max(240, int(info["in_vehicle_min"]) * 60)
        start_sec = 5 * 3600 + 30 * 60
        end_sec = 23 * 3600 + 30 * 60

        results: list[dict[str, Any]] = []
        cur = start_sec
        while cur <= end_sec:
            hour = cur // 3600
            headway = 300 if ((8 <= hour < 11) or (17 <= hour < 21)) else 600
            if cur >= after_seconds:
                arr = cur + travel_sec
                results.append(
                    {
                        "depart": format_gtfs_seconds(cur),
                        "arrive": format_gtfs_seconds(arr),
                        "depart_sec": cur,
                        "arrive_sec": arr,
                        "route_name": str(info["route_name"]),
                    }
                )
                if len(results) >= n:
                    break
            cur += headway
        return results


@lru_cache(maxsize=1)
def get_metro_network() -> MetroNetwork:
    return MetroNetwork()
