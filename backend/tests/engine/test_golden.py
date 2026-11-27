from datetime import datetime
from zoneinfo import ZoneInfo

from engine import EventInfo, Mode, PriceSource, RawOption, ReasonCode, Rules, Weather, decide

IST = ZoneInfo("Asia/Kolkata")


def test_golden_rainy_morning() -> None:
    now = datetime(2026, 11, 27, 8, 40, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    rules = Rules(
        max_budget_inr=500,
        preferred_modes=(Mode.METRO,),
        avoid_modes=(),
        buffer_min=5,
        max_walk_min=15,
        rain_avoid_two_wheeler=True,
    )
    weather = Weather(rain_prob=0.7, precip_mm_h=2.0)
    departures = (
        datetime(2026, 11, 27, 8, 54, tzinfo=IST),
        datetime(2026, 11, 27, 9, 4, tzinfo=IST),
        datetime(2026, 11, 27, 9, 14, tzinfo=IST),
        datetime(2026, 11, 27, 9, 24, tzinfo=IST),
        datetime(2026, 11, 27, 9, 34, tzinfo=IST),
    )
    options = [
        RawOption(
            mode=Mode.METRO,
            access_walk_min=8,
            wait_min=2,
            in_vehicle_min=23,
            egress_walk_min=5,
            cost_inr=45,
            price_source=PriceSource.GTFS,
            departures=departures,
        ),
        RawOption(
            mode=Mode.AUTO,
            access_walk_min=0,
            wait_min=5,
            in_vehicle_min=42,
            egress_walk_min=0,
            cost_inr=180,
            price_source=PriceSource.OCR,
        ),
        RawOption(
            mode=Mode.CAB,
            access_walk_min=0,
            wait_min=6,
            in_vehicle_min=46,
            egress_walk_min=0,
            cost_inr=320,
            price_source=PriceSource.OCR,
            surge=True,
        ),
        RawOption(
            mode=Mode.BIKE_TAXI,
            access_walk_min=0,
            wait_min=4,
            in_vehicle_min=31,
            egress_walk_min=0,
            cost_inr=110,
            price_source=PriceSource.OCR,
        ),
    ]

    decision = decide(options, rules, weather, event, now)
    by_mode = {opt.mode: opt for opt in decision.ranked}

    assert decision.best.mode == Mode.METRO
    assert by_mode[Mode.METRO].score == 0.0185
    assert by_mode[Mode.AUTO].score == 0.4939
    assert by_mode[Mode.CAB].score == 0.785
    assert by_mode[Mode.BIKE_TAXI].score is None
    assert by_mode[Mode.BIKE_TAXI].excluded_reason == "Hidden: raining"

    assert ReasonCode.RAIN_SAFE in decision.reason_codes
    assert ReasonCode.SURGE_AVOIDED in decision.reason_codes
    assert ReasonCode.CHEAPEST in decision.reason_codes
    assert decision.leave_at == datetime(2026, 11, 27, 9, 14, tzinfo=IST)


def test_demo_fixture_leave_at_0905() -> None:
    now = datetime(2026, 11, 27, 8, 40, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    rules = Rules(
        max_budget_inr=500,
        preferred_modes=(Mode.METRO,),
        avoid_modes=(),
        buffer_min=10,
        max_walk_min=15,
        rain_avoid_two_wheeler=True,
    )
    weather = Weather(rain_prob=0.7, precip_mm_h=2.0)
    departures = (
        datetime(2026, 11, 27, 8, 44, tzinfo=IST),
        datetime(2026, 11, 27, 8, 54, tzinfo=IST),
        datetime(2026, 11, 27, 9, 4, tzinfo=IST),
        datetime(2026, 11, 27, 9, 14, tzinfo=IST),
        datetime(2026, 11, 27, 9, 24, tzinfo=IST),
    )
    options = [
        RawOption(
            mode=Mode.METRO,
            access_walk_min=7,
            wait_min=2,
            in_vehicle_min=24,
            egress_walk_min=5,
            cost_inr=45,
            price_source=PriceSource.GTFS,
            departures=departures,
        ),
        RawOption(
            mode=Mode.CAB,
            access_walk_min=0,
            wait_min=6,
            in_vehicle_min=46,
            egress_walk_min=0,
            cost_inr=320,
            price_source=PriceSource.OCR,
            surge=True,
        ),
    ]

    decision = decide(options, rules, weather, event, now)
    assert decision.best.mode == Mode.METRO
    assert decision.best.eta_min == 38
    assert decision.best.cost_inr == 45
    assert decision.leave_at == datetime(2026, 11, 27, 9, 5, tzinfo=IST)
