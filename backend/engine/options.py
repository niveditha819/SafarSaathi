from datetime import datetime
from zoneinfo import ZoneInfo

from engine.types import Period, RawOption

IST = ZoneInfo("Asia/Kolkata")


def door_to_door(raw: RawOption) -> int:
    """Compute door-to-door travel minutes for a raw option."""
    return (
        raw.access_walk_min
        + raw.effective_wait_min
        + raw.in_vehicle_min
        + raw.egress_walk_min
    )


def period_for(now: datetime, raining: bool) -> Period:
    """Determine traffic period from IST hour. Peak is 08:00-11:00 and 17:00-21:00."""
    local_now = now.astimezone(IST)
    hour = local_now.hour
    is_peak = (8 <= hour < 11) or (17 <= hour < 21)
    if is_peak and raining:
        return Period.PEAK_RAIN
    if is_peak:
        return Period.PEAK
    return Period.OFFPEAK
