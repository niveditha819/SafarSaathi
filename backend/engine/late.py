import math
from datetime import datetime, timedelta

from engine.types import EventInfo


def is_late(
    now: datetime,
    eta_remaining_min: int,
    event: EventInfo,
    grace_min: int = 2,
) -> tuple[bool, int]:
    """Check if projected arrival exceeds event start + grace. Rounds minutes late UP to next 5."""
    projected_arrival = now + timedelta(minutes=eta_remaining_min)
    if projected_arrival <= event.start + timedelta(minutes=grace_min):
        return False, 0

    raw_late_min = (projected_arrival - event.start).total_seconds() / 60.0
    rounded = int(math.ceil(raw_late_min / 5.0) * 5)
    return True, max(5, rounded)
