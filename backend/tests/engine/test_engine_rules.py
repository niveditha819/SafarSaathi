from datetime import datetime
from zoneinfo import ZoneInfo

import hypothesis.strategies as st
import pytest
from hypothesis import given

from engine import (
    EventInfo,
    Mode,
    Period,
    PriceSource,
    RawOption,
    ReasonCode,
    Rules,
    Weather,
    decide,
    is_late,
)
from engine.options import period_for
from engine.scoring import normalise

IST = ZoneInfo("Asia/Kolkata")


def _base_rules(**overrides: object) -> Rules:
    defaults: dict[str, object] = {
        "max_budget_inr": 500,
        "preferred_modes": (Mode.METRO,),
        "avoid_modes": (),
        "buffer_min": 5,
        "max_walk_min": 15,
        "rain_avoid_two_wheeler": True,
    }
    defaults.update(overrides)
    return Rules(**defaults)  # type: ignore[arg-type]


def test_empty_input_raises_value_error() -> None:
    now = datetime(2026, 11, 27, 8, 40, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    with pytest.raises(ValueError, match="at least one"):
        decide([], _base_rules(), Weather(0.0, 0.0), event, now)


def test_avoid_mode_and_walk_filter() -> None:
    now = datetime(2026, 11, 27, 8, 40, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    options = [
        RawOption(Mode.CAB, 0, 5, 30, 0, 200, PriceSource.TABLE),
        RawOption(Mode.BUS, 10, 5, 30, 10, 30, PriceSource.TABLE),
        RawOption(Mode.AUTO, 0, 5, 30, 0, 150, PriceSource.TABLE),
    ]
    decision = decide(options, _base_rules(avoid_modes=(Mode.CAB,)), Weather(0.0, 0.0), event, now)
    by_mode = {opt.mode: opt for opt in decision.ranked}
    assert by_mode[Mode.CAB].excluded_reason == "You avoid this mode"
    assert by_mode[Mode.BUS].excluded_reason == "Walk over 15 min"
    assert decision.best.mode == Mode.AUTO


def test_budget_relaxation_picks_cheapest_and_flags_over_budget() -> None:
    now = datetime(2026, 11, 27, 8, 40, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    options = [
        RawOption(Mode.CAB, 0, 5, 30, 0, 400, PriceSource.TABLE),
        RawOption(Mode.AUTO, 0, 5, 30, 0, 220, PriceSource.TABLE),
    ]
    decision = decide(options, _base_rules(max_budget_inr=100), Weather(0.0, 0.0), event, now)
    assert decision.over_budget is True
    assert decision.best.mode == Mode.AUTO
    assert ReasonCode.OVER_BUDGET in decision.reason_codes


def test_no_feasible_metro_departure_dropped() -> None:
    now = datetime(2026, 11, 27, 9, 45, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    options = [
        RawOption(
            Mode.METRO,
            access_walk_min=8,
            wait_min=2,
            in_vehicle_min=25,
            egress_walk_min=5,
            cost_inr=45,
            price_source=PriceSource.GTFS,
            departures=(datetime(2026, 11, 27, 9, 50, tzinfo=IST),),
        ),
        RawOption(Mode.AUTO, 0, 3, 12, 0, 120, PriceSource.TABLE),
    ]
    decision = decide(options, _base_rules(), Weather(0.0, 0.0), event, now)
    by_mode = {opt.mode: opt for opt in decision.ranked}
    assert by_mode[Mode.METRO].excluded_reason == "No train arrives in time"
    assert decision.best.mode == Mode.AUTO


def test_already_late_keeps_options_and_leave_time_passed_filter() -> None:
    now = datetime(2026, 11, 27, 9, 50, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    options = [
        RawOption(Mode.CAB, 0, 5, 30, 0, 200, PriceSource.TABLE),
        RawOption(Mode.AUTO, 0, 5, 35, 0, 150, PriceSource.TABLE),
    ]
    decision = decide(options, _base_rules(), Weather(0.0, 0.0), event, now)
    assert len([o for o in decision.ranked if o.excluded_reason is None]) == 2


def test_leave_time_passed_drops_slower_option_when_faster_exists() -> None:
    now = datetime(2026, 11, 27, 9, 30, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    options = [
        RawOption(Mode.BIKE_TAXI, 0, 2, 18, 0, 90, PriceSource.TABLE),
        RawOption(Mode.BUS, 2, 5, 40, 3, 25, PriceSource.TABLE),
    ]
    decision = decide(options, _base_rules(), Weather(0.0, 0.0), event, now)
    by_mode = {opt.mode: opt for opt in decision.ranked}
    assert by_mode[Mode.BUS].excluded_reason == "Leave time already passed"
    assert decision.best.mode == Mode.BIKE_TAXI


def test_all_equal_normalisation_returns_zero() -> None:
    assert normalise(10.0, 10.0, 10.0) == 0.0


def test_period_boundaries() -> None:
    assert period_for(datetime(2026, 11, 27, 7, 59, tzinfo=IST), False) == Period.OFFPEAK
    assert period_for(datetime(2026, 11, 27, 8, 0, tzinfo=IST), False) == Period.PEAK
    assert period_for(datetime(2026, 11, 27, 10, 59, tzinfo=IST), True) == Period.PEAK_RAIN
    assert period_for(datetime(2026, 11, 27, 11, 0, tzinfo=IST), True) == Period.OFFPEAK
    assert period_for(datetime(2026, 11, 27, 17, 0, tzinfo=IST), False) == Period.PEAK
    assert period_for(datetime(2026, 11, 27, 21, 0, tzinfo=IST), True) == Period.OFFPEAK


def test_late_rounding() -> None:
    event = EventInfo(start=datetime(2026, 11, 27, 10, 0, tzinfo=IST))
    assert is_late(datetime(2026, 11, 27, 9, 50, tzinfo=IST), 12, event) == (False, 0)
    assert is_late(datetime(2026, 11, 27, 9, 50, tzinfo=IST), 13, event) == (True, 5)
    assert is_late(datetime(2026, 11, 27, 9, 50, tzinfo=IST), 15, event) == (True, 5)
    assert is_late(datetime(2026, 11, 27, 9, 50, tzinfo=IST), 16, event) == (True, 10)


def test_tie_break_and_determinism() -> None:
    now = datetime(2026, 11, 27, 12, 0, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 13, 0, tzinfo=IST))
    options = [
        RawOption(Mode.CAB, 0, 5, 25, 0, 100, PriceSource.TABLE),
        RawOption(Mode.AUTO, 0, 5, 25, 0, 100, PriceSource.TABLE),
    ]
    d1 = decide(options, _base_rules(preferred_modes=()), Weather(0.0, 0.0), event, now)
    d2 = decide(options, _base_rules(preferred_modes=()), Weather(0.0, 0.0), event, now)
    assert d1 == d2
    assert d1.best.mode == Mode.AUTO


@given(
    eta1=st.integers(min_value=10, max_value=60),
    eta2=st.integers(min_value=10, max_value=60),
    cost1=st.integers(min_value=20, max_value=400),
    cost2=st.integers(min_value=20, max_value=400),
    rain_prob=st.floats(min_value=0.0, max_value=1.0),
    precip=st.floats(min_value=0.0, max_value=10.0),
)
def test_property_scores_bounded_and_best_minimal(
    eta1: int,
    eta2: int,
    cost1: int,
    cost2: int,
    rain_prob: float,
    precip: float,
) -> None:
    now = datetime(2026, 11, 27, 8, 40, tzinfo=IST)
    event = EventInfo(start=datetime(2026, 11, 27, 10, 30, tzinfo=IST))
    options = [
        RawOption(Mode.AUTO, 0, 4, eta1, 0, cost1, PriceSource.TABLE),
        RawOption(Mode.CAB, 0, 4, eta2, 0, cost2, PriceSource.TABLE),
    ]
    decision = decide(options, _base_rules(), Weather(rain_prob, precip), event, now)
    survivor_scores = [o.score for o in decision.ranked if o.score is not None]
    assert all(0.0 <= s <= 1.05 for s in survivor_scores)
    assert decision.best.score is not None
    assert decision.best.score <= min(survivor_scores) + 0.02 + 1e-9
