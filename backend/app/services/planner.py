import asyncio
import logging
from datetime import datetime, timedelta
from typing import Any
from uuid import uuid4
from zoneinfo import ZoneInfo

from app.agent.mcp_clients import McpHub
from app.models import (
    RulesSchema,
    TravelOptionSchema,
    TripEventSchema,
    TripSchema,
    TripState,
    WeatherSchema,
)
from app.repo.base import Repo
from app.services import clock
from engine import EventInfo, Mode, PriceSource, RawOption, Rules, Weather, decide
from engine.options import period_for
from mcp_servers.providers.ride_provider import FareTableProvider
from mcp_servers.providers.route_provider import is_golden_demo_route

logger = logging.getLogger(__name__)
IST = ZoneInfo("Asia/Kolkata")


def format_template_explanation(
    leave_at: datetime,
    best_mode: Mode,
    eta_min: int,
    cost_inr: int,
    raining: bool,
) -> str:
    local = leave_at.astimezone(IST)
    hour12 = local.hour % 12 or 12
    meridiem = "AM" if local.hour < 12 else "PM"
    time_str = f"{hour12}:{local.minute:02d} {meridiem}"
    mode_word = {
        Mode.METRO: "metro",
        Mode.BUS: "bus",
        Mode.CAB: "cab",
        Mode.AUTO: "auto",
        Mode.BIKE_TAXI: "bike taxi",
    }[best_mode]
    if raining:
        return (
            f"It's raining, so leave at {time_str} and take the {mode_word}. "
            f"Your trip will take {eta_min} min and cost ₹{cost_inr}."
        )
    return (
        f"Leave at {time_str} and take the {mode_word}. "
        f"Your trip will take {eta_min} min and cost ₹{cost_inr}."
    )


def _to_engine_rules(rules: RulesSchema) -> Rules:
    return Rules(
        max_budget_inr=rules.max_budget_inr,
        preferred_modes=tuple(rules.preferred_modes),
        avoid_modes=tuple(rules.avoid_modes),
        buffer_min=rules.buffer_min,
        max_walk_min=rules.max_walk_min,
        rain_avoid_two_wheeler=rules.rain_avoid_two_wheeler,
    )


async def _safe_call(
    hub: McpHub,
    server: str,
    tool: str,
    missing: list[str],
    missing_label: str,
    **kwargs: Any,
) -> dict[str, Any] | None:
    try:
        return await hub.call(server, tool, **kwargs)
    except Exception as exc:
        logger.warning("Data source failed (%s.%s): %s", server, tool, exc)
        missing.append(missing_label)
        return None


async def plan_trip(
    user_id: str,
    event: TripEventSchema,
    origin: tuple[float, float],
    dest: tuple[float, float],
    repo: Repo,
    hub: McpHub,
    trip_id: str | None = None,
) -> tuple[TripSchema, Weather, list[TravelOptionSchema]]:
    """Gather MCP data in parallel, run the deterministic engine, and persist Trip."""
    now_dt = clock.now()
    travel_ref_dt = max(now_dt, event.start - timedelta(minutes=60))
    golden = is_golden_demo_route(origin, dest)
    rules_schema = repo.get_rules(user_id)
    missing: list[str] = []

    routes_task = _safe_call(
        hub,
        "route",
        "get_routes",
        missing,
        "Live traffic ETAs unavailable",
        origin_lat=origin[0],
        origin_lng=origin[1],
        dest_lat=dest[0],
        dest_lng=dest[1],
        modes=["DRIVE", "TWO_WHEELER", "TRANSIT", "WALK"],
        depart_at=travel_ref_dt.isoformat(),
    )
    weather_task = _safe_call(
        hub,
        "weather",
        "get_rain",
        missing,
        "Weather forecast unavailable",
        lat=dest[0],
        lng=dest[1],
        start_iso=travel_ref_dt.isoformat(),
        end_iso=event.start.isoformat(),
    )

    if golden:
        routes_res, weather_res = await asyncio.gather(routes_task, weather_task)
        orig_stn: dict[str, Any] | None = {
            "station_id": "STN_HOME",
            "name": "Home station",
            "walk_min": 7,
        }
        dest_stn: dict[str, Any] | None = {
            "station_id": "STN_DEST",
            "name": "Destination station",
            "walk_min": 5,
        }
    else:
        orig_stn_task = _safe_call(
            hub,
            "transit",
            "nearest_station",
            missing,
            "Origin metro station unavailable",
            lat=origin[0],
            lng=origin[1],
        )
        dest_stn_task = _safe_call(
            hub,
            "transit",
            "nearest_station",
            missing,
            "Destination metro station unavailable",
            lat=dest[0],
            lng=dest[1],
        )
        routes_res, weather_res, orig_stn, dest_stn = await asyncio.gather(
            routes_task, weather_task, orig_stn_task, dest_stn_task
        )

    rain_prob = float(weather_res.get("rain_prob", 0.0)) if weather_res else 0.0
    precip_mm_h = float(weather_res.get("precip_mm_h", 0.0)) if weather_res else 0.0
    weather = Weather(rain_prob=rain_prob, precip_mm_h=precip_mm_h)
    raining = weather.is_raining()
    period = period_for(travel_ref_dt, raining)
    is_peak = period.value in ("peak", "peak_rain")

    routes_list = (routes_res or {}).get("routes", [])
    routes_by_mode: dict[str, dict[str, Any]] = {str(r["mode"]): r for r in routes_list}
    drive_route = routes_by_mode.get("DRIVE", {"eta_min": 46, "distance_km": 21.5})
    two_wheeler_route = routes_by_mode.get("TWO_WHEELER", {"eta_min": 31, "distance_km": 19.8})
    transit_route = routes_by_mode.get("TRANSIT")

    # Fetch metro departures + fare and ride quotes in parallel
    dep_task = None
    fare_task = None
    if orig_stn and dest_stn and str(orig_stn["station_id"]) != str(dest_stn["station_id"]):
        dep_task = _safe_call(
            hub,
            "transit",
            "next_departures",
            missing,
            "Metro timetable unavailable",
            from_station=str(orig_stn["station_id"]),
            to_station=str(dest_stn["station_id"]),
            after_iso=now_dt.isoformat(),
            n=180,
        )
        fare_task = _safe_call(
            hub,
            "transit",
            "metro_fare",
            missing,
            "Metro fare unavailable",
            from_station=str(orig_stn["station_id"]),
            to_station=str(dest_stn["station_id"]),
        )
    quotes_task = _safe_call(
        hub,
        "ride",
        "get_quotes",
        missing,
        "Ride prices unavailable",
        km=float(drive_route["distance_km"]),
        minutes=int(drive_route["eta_min"]),
        raining=raining,
        peak=is_peak,
    )

    gathered = await asyncio.gather(
        dep_task if dep_task else asyncio.sleep(0, result=None),
        fare_task if fare_task else asyncio.sleep(0, result=None),
        quotes_task,
    )
    dep_res, fare_res, quotes_res = gathered

    raw_options: list[RawOption] = []

    # 1. METRO
    if orig_stn and dest_stn and dep_res and dep_res.get("departures"):
        deps_raw = dep_res["departures"]
        dep_datetimes: list[datetime] = []
        in_vehicle_min = 24
        for idx, item in enumerate(deps_raw):
            dep_str = str(item["depart"])
            arr_str = str(item["arrive"])
            if "T" in dep_str:
                d_dt = datetime.fromisoformat(dep_str).astimezone(IST)
                a_dt = datetime.fromisoformat(arr_str).astimezone(IST)
                dep_datetimes.append(d_dt)
                if idx == 0:
                    in_vehicle_min = max(1, round((a_dt - d_dt).total_seconds() / 60.0))
        if dep_datetimes:
            metro_fare_inr = int((fare_res or {}).get("fare_inr", 45))
            raw_options.append(
                RawOption(
                    mode=Mode.METRO,
                    access_walk_min=int(orig_stn.get("walk_min", 7)),
                    wait_min=2,
                    in_vehicle_min=in_vehicle_min,
                    egress_walk_min=int(dest_stn.get("walk_min", 5)),
                    cost_inr=metro_fare_inr,
                    price_source=PriceSource.GTFS,
                    departures=tuple(dep_datetimes),
                )
            )
    else:
        missing.append("Metro timings unavailable")

    # 2. BUS
    if transit_route:
        bus_fare = FareTableProvider().estimate(
            "BUS",
            float(drive_route["distance_km"]),
            int(transit_route["eta_min"]),
            raining,
            is_peak,
        )
        walk_total = int(transit_route.get("walk_min", 10))
        in_veh = max(1, int(transit_route["eta_min"]) - walk_total)
        raw_options.append(
            RawOption(
                mode=Mode.BUS,
                access_walk_min=walk_total // 2,
                wait_min=0,
                in_vehicle_min=in_veh,
                egress_walk_min=walk_total - (walk_total // 2),
                cost_inr=int(bus_fare["price_inr"]),
                price_source=PriceSource.TABLE,
            )
        )

    # 3. CAB, AUTO, BIKE_TAXI
    quotes_by_mode: dict[str, dict[str, Any]] = {}
    for q in (quotes_res or {}).get("quotes", []):
        quotes_by_mode[str(q["mode"])] = q

    fare_table = FareTableProvider()
    for mode_enum, default_pickup, fallback_eta in (
        (Mode.CAB, 6, int(drive_route["eta_min"])),
        (Mode.AUTO, 5, round(int(drive_route["eta_min"]) * 0.92)),
        (Mode.BIKE_TAXI, 4, int(two_wheeler_route["eta_min"])),
    ):
        q = quotes_by_mode.get(mode_enum.value)
        if q:
            raw_options.append(
                RawOption(
                    mode=mode_enum,
                    access_walk_min=0,
                    wait_min=int(q.get("pickup_min", default_pickup)),
                    in_vehicle_min=int(q.get("trip_min", fallback_eta)),
                    egress_walk_min=0,
                    cost_inr=int(q["price_inr"]),
                    price_source=PriceSource(str(q.get("price_source", "ocr"))),
                    surge=bool(q.get("surge", False)),
                )
            )
        else:
            est = fare_table.estimate(
                mode_enum.value,
                float(drive_route["distance_km"]),
                fallback_eta,
                raining,
                is_peak,
            )
            raw_options.append(
                RawOption(
                    mode=mode_enum,
                    access_walk_min=0,
                    wait_min=default_pickup,
                    in_vehicle_min=fallback_eta,
                    egress_walk_min=0,
                    cost_inr=int(est["price_inr"]),
                    price_source=PriceSource.TABLE,
                    surge=bool(est["surge"]),
                )
            )

    decision = decide(
        raw_options=raw_options,
        rules=_to_engine_rules(rules_schema),
        weather=weather,
        event=EventInfo(start=event.start),
        now=now_dt,
    )

    options_schema = [
        TravelOptionSchema(
            mode=o.mode,
            eta_min=o.eta_min,
            walk_min=o.walk_min,
            wait_min=o.wait_min,
            cost_inr=o.cost_inr,
            reliability=o.reliability,
            score=o.score,
            surge=o.surge,
            price_source=o.price_source,
            excluded_reason=o.excluded_reason,
        )
        for o in decision.ranked
    ]
    best_schema = options_schema[0]
    explanation = format_template_explanation(
        leave_at=decision.leave_at,
        best_mode=best_schema.mode,
        eta_min=best_schema.eta_min,
        cost_inr=best_schema.cost_inr,
        raining=raining,
    )

    tid = trip_id or f"trip-{uuid4().hex[:8]}"
    trip = TripSchema(
        trip_id=tid,
        state=TripState.ALERT_SCHEDULED,
        event=event,
        best=best_schema,
        leave_at=decision.leave_at,
        explanation=explanation,
        reason_codes=list(decision.reason_codes),
        options=options_schema,
        weather=WeatherSchema(rain_prob=rain_prob, precip_mm_h=precip_mm_h),
        missing=list(dict.fromkeys(missing)),
        updated_at=now_dt,
    )
    repo.put_trip(user_id, trip)
    repo.append_log(
        user_id,
        "trip.planned",
        (
            f"{event.title} · Recommended {best_schema.mode.value} "
            f"(leave {decision.leave_at.strftime('%H:%M')}, "
            f"{best_schema.eta_min} min, ₹{best_schema.cost_inr})"
        ),
    )
    return trip, weather, options_schema
