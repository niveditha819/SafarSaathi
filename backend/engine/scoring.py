from engine.config import EngineConfig
from engine.options import door_to_door
from engine.types import Mode, Period, PriceSource, RawOption, Rules, ScoredOption, Weather

TIE_BREAK_ORDER: dict[Mode, int] = {
    Mode.METRO: 0,
    Mode.BUS: 1,
    Mode.AUTO: 2,
    Mode.BIKE_TAXI: 3,
    Mode.CAB: 4,
}


def normalise(value: float, low: float, high: float) -> float:
    """Min-max normalise to [0, 1], returning 0.0 when all values are equal."""
    if high == low:
        return 0.0
    return (value - low) / (high - low)


def score_options(
    survivors: list[RawOption],
    rules: Rules,
    weather: Weather,
    period: Period,
    config: EngineConfig,
) -> list[ScoredOption]:
    """Score surviving options and sort with deterministic tie-breaking."""
    if not survivors:
        return []

    etas = [door_to_door(opt) for opt in survivors]
    costs = [opt.cost_inr for opt in survivors]
    eta_lo, eta_hi = min(etas), max(etas)
    cost_lo, cost_hi = min(costs), max(costs)
    rain_intensity = weather.intensity()
    w = config.weights

    scored: list[ScoredOption] = []
    for opt, eta in zip(survivors, etas, strict=True):
        t_term = normalise(float(eta), float(eta_lo), float(eta_hi))
        c_term = normalise(float(opt.cost_inr), float(cost_lo), float(cost_hi))
        reliability = config.reliability[opt.mode][period]
        r_term = 1.0 - reliability
        w_term = config.rain_exposure[opt.mode] * rain_intensity
        p_term = 0.0 if opt.mode in rules.preferred_modes else 0.2
        total = round(w.t * t_term + w.c * c_term + w.r * r_term + w.w * w_term + w.p * p_term, 4)

        scored.append(
            ScoredOption(
                mode=opt.mode,
                eta_min=eta,
                walk_min=opt.walk_min,
                wait_min=opt.effective_wait_min,
                cost_inr=opt.cost_inr,
                reliability=reliability,
                score=total,
                surge=opt.surge,
                price_source=opt.price_source,
                excluded_reason=None,
            )
        )

    return rank_options(scored)


def rank_options(options: list[ScoredOption]) -> list[ScoredOption]:
    """Sort scored options by lowest score, applying the 0.02 tie-break window."""
    if len(options) <= 1:
        return list(options)

    remaining = list(options)
    ordered: list[ScoredOption] = []
    while remaining:
        min_score = min(opt.score if opt.score is not None else 999.0 for opt in remaining)
        band = [
            opt
            for opt in remaining
            if opt.score is not None and abs(opt.score - min_score) <= 0.02 + 1e-9
        ]
        band.sort(
            key=lambda o: (
                o.eta_min,
                o.cost_inr,
                -o.reliability,
                TIE_BREAK_ORDER[o.mode],
            )
        )
        winner = band[0]
        ordered.append(winner)
        remaining.remove(winner)
    return ordered


def make_excluded_scored(
    raw: RawOption,
    reason: str,
    period: Period,
    config: EngineConfig,
) -> ScoredOption:
    return ScoredOption(
        mode=raw.mode,
        eta_min=door_to_door(raw),
        walk_min=raw.walk_min,
        wait_min=raw.effective_wait_min,
        cost_inr=raw.cost_inr,
        reliability=config.reliability[raw.mode][period],
        score=None,
        surge=raw.surge,
        price_source=PriceSource(raw.price_source),
        excluded_reason=reason,
    )
