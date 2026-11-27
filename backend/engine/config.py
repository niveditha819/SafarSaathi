import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from engine.types import Mode, Period

DEFAULT_CONFIG_DIR = Path(__file__).resolve().parents[1] / "config"


@dataclass(frozen=True)
class Weights:
    t: float
    c: float
    r: float
    w: float
    p: float


@dataclass(frozen=True)
class EngineConfig:
    weights: Weights
    reliability: dict[Mode, dict[Period, float]]
    rain_exposure: dict[Mode, float]


@lru_cache(maxsize=4)
def load_config(config_dir: Path | None = None) -> EngineConfig:
    """Load scoring weights, reliability, and rain exposure tables from disk once."""
    base = config_dir or DEFAULT_CONFIG_DIR
    weights_raw = json.loads((base / "weights.json").read_text(encoding="utf-8"))
    rel_raw = json.loads((base / "reliability.json").read_text(encoding="utf-8"))
    rain_raw = json.loads((base / "rain_exposure.json").read_text(encoding="utf-8"))

    weights = Weights(
        t=float(weights_raw["t"]),
        c=float(weights_raw["c"]),
        r=float(weights_raw["r"]),
        w=float(weights_raw["w"]),
        p=float(weights_raw["p"]),
    )
    reliability: dict[Mode, dict[Period, float]] = {
        Mode(mode_str): {Period(p_str): float(val) for p_str, val in periods.items()}
        for mode_str, periods in rel_raw.items()
    }
    rain_exposure: dict[Mode, float] = {
        Mode(mode_str): float(val) for mode_str, val in rain_raw.items()
    }
    return EngineConfig(weights=weights, reliability=reliability, rain_exposure=rain_exposure)
