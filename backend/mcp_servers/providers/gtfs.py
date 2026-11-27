import csv
import json
import math
from bisect import bisect_left
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.settings import get_settings

REPO_ROOT = Path(__file__).resolve().parents[3]
SLABS_PATH = Path(__file__).resolve().parents[2] / "config" / "metro_fare_slabs.json"


def parse_gtfs_seconds(time_str: str) -> int:
    """Parse HH:MM:SS (supporting hours >= 24 for service day rollover) to seconds."""
    parts = time_str.strip().split(":")
    if len(parts) != 3:
        raise ValueError(f"Invalid GTFS time: {time_str!r}")
    hours, minutes, seconds = int(parts[0]), int(parts[1]), int(parts[2])
    return hours * 3600 + minutes * 60 + seconds


def format_gtfs_seconds(total_seconds: int) -> str:
    hours = total_seconds // 3600
    rem = total_seconds % 3600
    minutes = rem // 60
    seconds = rem % 60
    return f"{hours:02d}:{minutes:02d}:{seconds:02d}"


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


@dataclass(frozen=True)
class Stop:
    stop_id: str
    name: str
    lat: float
    lng: float


@dataclass(frozen=True)
class TripMeta:
    trip_id: str
    route_id: str
    service_id: str


@dataclass(frozen=True)
class CalendarRule:
    service_id: str
    weekdays: tuple[int, ...]
    start_date: date
    end_date: date


@dataclass(frozen=True)
class StopTime:
    trip_id: str
    stop_id: str
    sequence: int
    arrival_sec: int
    departure_sec: int


def _parse_yyyymmdd(val: str) -> date:
    s = val.strip()
    return date(int(s[0:4]), int(s[4:6]), int(s[6:8]))


class GtfsIndex:
    """In-memory GTFS index supporting nearest-station lookup and binary-searched departures."""

    def __init__(self, gtfs_dir: Path) -> None:
        self.gtfs_dir = gtfs_dir
        self.stops: dict[str, Stop] = {}
        self.routes: dict[str, str] = {}
        self.trips: dict[str, TripMeta] = {}
        self.calendar: list[CalendarRule] = []
        self.calendar_dates: dict[date, list[tuple[str, int]]] = {}
        self.trip_stops: dict[str, dict[str, StopTime]] = {}
        self.departures_by_pair: dict[tuple[str, str], list[tuple[int, int, str, str]]] = {}
        self._load()

    def _read_csv(self, filename: str) -> list[dict[str, str]]:
        path = self.gtfs_dir / filename
        if not path.exists():
            return []
        with path.open("r", encoding="utf-8", newline="") as f:
            return list(csv.DictReader(f))

    def _load(self) -> None:
        for row in self._read_csv("stops.txt"):
            sid = row["stop_id"].strip()
            self.stops[sid] = Stop(
                stop_id=sid,
                name=row["stop_name"].strip(),
                lat=float(row["stop_lat"]),
                lng=float(row["stop_lon"]),
            )

        for row in self._read_csv("routes.txt"):
            rid = row["route_id"].strip()
            name = (row.get("route_long_name") or row.get("route_short_name") or rid).strip()
            self.routes[rid] = name

        for row in self._read_csv("trips.txt"):
            tid = row["trip_id"].strip()
            self.trips[tid] = TripMeta(
                trip_id=tid,
                route_id=row["route_id"].strip(),
                service_id=row["service_id"].strip(),
            )

        day_cols = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
        for row in self._read_csv("calendar.txt"):
            weekdays = tuple(int(row[col].strip()) for col in day_cols)
            self.calendar.append(
                CalendarRule(
                    service_id=row["service_id"].strip(),
                    weekdays=weekdays,
                    start_date=_parse_yyyymmdd(row["start_date"]),
                    end_date=_parse_yyyymmdd(row["end_date"]),
                )
            )

        for row in self._read_csv("calendar_dates.txt"):
            d = _parse_yyyymmdd(row["date"])
            self.calendar_dates.setdefault(d, []).append(
                (row["service_id"].strip(), int(row["exception_type"]))
            )

        for row in self._read_csv("stop_times.txt"):
            tid = row["trip_id"].strip()
            sid = row["stop_id"].strip()
            st = StopTime(
                trip_id=tid,
                stop_id=sid,
                sequence=int(row["stop_sequence"]),
                arrival_sec=parse_gtfs_seconds(row["arrival_time"]),
                departure_sec=parse_gtfs_seconds(row["departure_time"]),
            )
            self.trip_stops.setdefault(tid, {})[sid] = st

        # Precompute sorted departures per (origin_stop, dest_stop) pair where origin precedes dest
        for tid, stops_map in self.trip_stops.items():
            ordered = sorted(stops_map.values(), key=lambda s: s.sequence)
            meta = self.trips.get(tid)
            if not meta:
                continue
            route_name = self.routes.get(meta.route_id, meta.route_id)
            for i in range(len(ordered)):
                for j in range(i + 1, len(ordered)):
                    origin_st = ordered[i]
                    dest_st = ordered[j]
                    pair = (origin_st.stop_id, dest_st.stop_id)
                    self.departures_by_pair.setdefault(pair, []).append(
                        (origin_st.departure_sec, dest_st.arrival_sec, meta.service_id, route_name)
                    )

        for pair_list in self.departures_by_pair.values():
            pair_list.sort(key=lambda item: item[0])

    def active_service_ids(self, on_date: date) -> set[str]:
        weekday = on_date.weekday()
        active: set[str] = set()
        for rule in self.calendar:
            if rule.start_date <= on_date <= rule.end_date and rule.weekdays[weekday] == 1:
                active.add(rule.service_id)
        for service_id, exc_type in self.calendar_dates.get(on_date, []):
            if exc_type == 1:
                active.add(service_id)
            elif exc_type == 2:
                active.discard(service_id)
        return active

    def nearest_station(self, lat: float, lng: float) -> dict[str, Any]:
        if not self.stops:
            raise ValueError("GTFS feed has no stops loaded")
        best_stop: Stop | None = None
        best_dist = float("inf")
        for stop in self.stops.values():
            d = haversine_m(lat, lng, stop.lat, stop.lng)
            if d < best_dist:
                best_dist = d
                best_stop = stop
        assert best_stop is not None
        return {
            "station_id": best_stop.stop_id,
            "name": best_stop.name,
            "distance_m": round(best_dist, 1),
        }

    def departures(
        self,
        from_id: str,
        to_id: str,
        on_date: date,
        after_seconds: int,
        n: int = 6,
    ) -> list[dict[str, Any]]:
        active = self.active_service_ids(on_date)
        candidates = self.departures_by_pair.get((from_id, to_id), [])
        if not candidates:
            return []
        keys = [item[0] for item in candidates]
        idx = bisect_left(keys, after_seconds)
        results: list[dict[str, Any]] = []
        for dep_sec, arr_sec, service_id, route_name in candidates[idx:]:
            if service_id not in active:
                continue
            results.append(
                {
                    "depart": format_gtfs_seconds(dep_sec),
                    "arrive": format_gtfs_seconds(arr_sec),
                    "depart_sec": dep_sec,
                    "arrive_sec": arr_sec,
                    "route_name": route_name,
                }
            )
            if len(results) >= n:
                break
        return results

    def estimate_fare(self, from_id: str, to_id: str) -> int:
        s1 = self.stops.get(from_id)
        s2 = self.stops.get(to_id)
        if not s1 or not s2:
            return 45
        dist_km = haversine_m(s1.lat, s1.lng, s2.lat, s2.lng) / 1000.0
        slabs = json.loads(SLABS_PATH.read_text(encoding="utf-8"))["slabs"]
        for slab in slabs:
            if dist_km <= float(slab["max_km"]):
                return int(slab["fare_inr"])
        return 60


@lru_cache(maxsize=4)
def get_gtfs_index(gtfs_dir_str: str | None = None) -> GtfsIndex:
    raw_dir = gtfs_dir_str or get_settings().gtfs_dir
    path = Path(raw_dir)
    if not path.is_absolute():
        path = REPO_ROOT / path
    return GtfsIndex(path)
