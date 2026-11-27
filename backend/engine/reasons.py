from engine.config import EngineConfig
from engine.types import RawOption, ReasonCode, Rules, ScoredOption, Weather


def build_reason_codes(
    best: ScoredOption,
    survivors: list[ScoredOption],
    all_raw: list[RawOption],
    rules: Rules,
    weather: Weather,
    over_budget: bool,
    config: EngineConfig,
) -> tuple[ReasonCode, ...]:
    """Compute applicable reason codes in context.md §7 exact order."""
    codes: list[ReasonCode] = []
    min_eta = min(opt.eta_min for opt in survivors)
    min_cost = min(opt.cost_inr for opt in survivors)
    max_rel = max(opt.reliability for opt in survivors)

    if best.eta_min == min_eta:
        codes.append(ReasonCode.FASTEST)
    if best.cost_inr == min_cost:
        codes.append(ReasonCode.CHEAPEST)
    if weather.is_raining() and config.rain_exposure[best.mode] <= 0.2:
        codes.append(ReasonCode.RAIN_SAFE)
    if not best.surge and any(opt.surge for opt in all_raw):
        codes.append(ReasonCode.SURGE_AVOIDED)
    if best.reliability == max_rel:
        codes.append(ReasonCode.MOST_RELIABLE)
    if best.mode in rules.preferred_modes:
        codes.append(ReasonCode.PREFERRED_MODE)
    if over_budget:
        codes.append(ReasonCode.OVER_BUDGET)

    return tuple(codes)
