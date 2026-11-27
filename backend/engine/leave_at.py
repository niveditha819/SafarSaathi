from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from engine.options import door_to_door
from engine.types import EventInfo, Mode, RawOption, Rules

IST = ZoneInfo("Asia/Kolkata")


def compute_leave_at(option: RawOption, event: EventInfo, rules: Rules) -> datetime | None:
    """Compute departure time in IST. Returns None for METRO if no train arrives in time."""
    deadline = event.start.astimezone(IST) - timedelta(minutes=rules.buffer_min)
    if option.mode == Mode.METRO:
        trip_min = option.in_vehicle_min + option.egress_walk_min
        feasible = [
            dep.astimezone(IST)
            for dep in sorted(option.departures)
            if dep.astimezone(IST) + timedelta(minutes=trip_min) <= deadline
        ]
        if not feasible:
            return None
        chosen_train = feasible[-1]
        return chosen_train - timedelta(minutes=option.access_walk_min + 2)

    eta = door_to_door(option)
    return deadline - timedelta(minutes=eta)
