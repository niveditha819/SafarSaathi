from datetime import datetime

from engine.config import EngineConfig, load_config
from engine.filters import apply_filters
from engine.leave_at import compute_leave_at
from engine.options import period_for
from engine.reasons import build_reason_codes
from engine.scoring import make_excluded_scored, score_options
from engine.types import Decision, EventInfo, RawOption, Rules, Weather


def decide(
    raw_options: list[RawOption],
    rules: Rules,
    weather: Weather,
    event: EventInfo,
    now: datetime,
    config: EngineConfig | None = None,
) -> Decision:
    """Run deterministic filtering, scoring, leave-at calculation, and reason extraction."""
    if not raw_options:
        raise ValueError("Cannot decide without at least one travel option")

    cfg = config or load_config()
    raining = weather.is_raining()
    period = period_for(now, raining)

    survivors, excluded, over_budget = apply_filters(raw_options, rules, weather, event, now)
    if not survivors:
        raise ValueError("No feasible travel options remain after filtering")

    scored_survivors = score_options(survivors, rules, weather, period, cfg)
    best = scored_survivors[0]
    best_raw = next(opt for opt in survivors if opt.mode == best.mode)
    leave_at = compute_leave_at(best_raw, event, rules)
    if leave_at is None:
        raise ValueError("Selected option has no feasible departure time")

    excluded_scored = [
        make_excluded_scored(item.raw, item.reason, period, cfg) for item in excluded
    ]
    ranked = tuple(scored_survivors + excluded_scored)
    reason_codes = build_reason_codes(
        best=best,
        survivors=scored_survivors,
        all_raw=raw_options,
        rules=rules,
        weather=weather,
        over_budget=over_budget,
        config=cfg,
    )

    return Decision(
        best=best,
        ranked=ranked,
        leave_at=leave_at,
        reason_codes=reason_codes,
        over_budget=over_budget,
    )
