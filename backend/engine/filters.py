from dataclasses import dataclass
from datetime import datetime

from engine.leave_at import compute_leave_at
from engine.types import EventInfo, Mode, RawOption, Rules, Weather


@dataclass(frozen=True)
class ExcludedOption:
    raw: RawOption
    reason: str


def apply_filters(
    options: list[RawOption],
    rules: Rules,
    weather: Weather,
    event: EventInfo,
    now: datetime,
) -> tuple[list[RawOption], list[ExcludedOption], bool]:
    """Apply the 5 hard filters in exact spec order; return survivors, excluded, over_budget."""
    excluded: list[ExcludedOption] = []
    stage1_3: list[RawOption] = []
    raining = weather.is_raining()

    for opt in options:
        if opt.mode in rules.avoid_modes:
            excluded.append(ExcludedOption(opt, "You avoid this mode"))
            continue
        if opt.mode == Mode.BIKE_TAXI and raining and rules.rain_avoid_two_wheeler:
            excluded.append(ExcludedOption(opt, "Hidden: raining"))
            continue
        if opt.walk_min > rules.max_walk_min:
            excluded.append(ExcludedOption(opt, f"Walk over {rules.max_walk_min} min"))
            continue
        stage1_3.append(opt)

    over_budget = False
    budget_survivors: list[RawOption] = []
    budget_dropped: list[ExcludedOption] = []
    for opt in stage1_3:
        if opt.cost_inr > rules.max_budget_inr:
            budget_dropped.append(ExcludedOption(opt, f"Over your ₹{rules.max_budget_inr} budget"))
        else:
            budget_survivors.append(opt)

    if not budget_survivors and stage1_3:
        over_budget = True
        stage4 = list(stage1_3)
    else:
        stage4 = budget_survivors
        excluded.extend(budget_dropped)

    # Filter 5: On-time + feasible metro departures
    with_leave: list[tuple[RawOption, datetime]] = []
    for opt in stage4:
        leave_at = compute_leave_at(opt, event, rules)
        if leave_at is None:
            excluded.append(ExcludedOption(opt, "No train arrives in time"))
            continue
        with_leave.append((opt, leave_at))

    on_time = [(opt, la) for opt, la in with_leave if la >= now]
    if on_time:
        for opt, la in with_leave:
            if la < now:
                excluded.append(ExcludedOption(opt, "Leave time already passed"))
        survivors = [opt for opt, _ in on_time]
    else:
        # Already late: keep all options that still had a leave_at computed
        survivors = [opt for opt, _ in with_leave]

    return survivors, excluded, over_budget
