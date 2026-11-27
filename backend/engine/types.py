from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum


class Mode(StrEnum):
    METRO = "METRO"
    BUS = "BUS"
    CAB = "CAB"
    AUTO = "AUTO"
    BIKE_TAXI = "BIKE_TAXI"


class ReasonCode(StrEnum):
    FASTEST = "FASTEST"
    CHEAPEST = "CHEAPEST"
    RAIN_SAFE = "RAIN_SAFE"
    SURGE_AVOIDED = "SURGE_AVOIDED"
    MOST_RELIABLE = "MOST_RELIABLE"
    OVER_BUDGET = "OVER_BUDGET"
    PREFERRED_MODE = "PREFERRED_MODE"


class PriceSource(StrEnum):
    OCR = "ocr"
    TABLE = "table"
    GTFS = "gtfs"
    FIXTURE = "fixture"


class Period(StrEnum):
    OFFPEAK = "offpeak"
    PEAK = "peak"
    PEAK_RAIN = "peak_rain"


@dataclass(frozen=True)
class RawOption:
    mode: Mode
    access_walk_min: int
    wait_min: int
    in_vehicle_min: int
    egress_walk_min: int
    cost_inr: int
    price_source: PriceSource
    surge: bool = False
    departures: tuple[datetime, ...] = ()

    @property
    def effective_wait_min(self) -> int:
        return 2 if self.mode == Mode.METRO else self.wait_min

    @property
    def walk_min(self) -> int:
        return self.access_walk_min + self.egress_walk_min


@dataclass(frozen=True)
class Weather:
    rain_prob: float
    precip_mm_h: float

    def is_raining(self) -> bool:
        return self.rain_prob >= 0.4 and self.precip_mm_h > 0.0

    def intensity(self) -> float:
        if not self.is_raining():
            return 0.0
        return min(1.0, self.precip_mm_h / 5.0)


@dataclass(frozen=True)
class Rules:
    max_budget_inr: int
    preferred_modes: tuple[Mode, ...]
    avoid_modes: tuple[Mode, ...]
    buffer_min: int
    max_walk_min: int
    rain_avoid_two_wheeler: bool = True


@dataclass(frozen=True)
class EventInfo:
    start: datetime


@dataclass(frozen=True)
class ScoredOption:
    mode: Mode
    eta_min: int
    walk_min: int
    wait_min: int
    cost_inr: int
    reliability: float
    score: float | None
    surge: bool
    price_source: PriceSource
    excluded_reason: str | None = None


@dataclass(frozen=True)
class Decision:
    best: ScoredOption
    ranked: tuple[ScoredOption, ...]
    leave_at: datetime
    reason_codes: tuple[ReasonCode, ...]
    over_budget: bool
