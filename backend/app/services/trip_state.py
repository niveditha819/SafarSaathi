from app.models import TripState


class InvalidStateError(Exception):
    def __init__(self, current: TripState, target: TripState) -> None:
        self.current = current
        self.target = target
        super().__init__(f"Cannot transition trip from {current.value} to {target.value}")


ALLOWED_TRANSITIONS: dict[TripState, set[TripState]] = {
    TripState.PLANNED: {
        TripState.ALERT_SCHEDULED,
        TripState.EN_ROUTE,
        TripState.CANCELLED,
    },
    TripState.ALERT_SCHEDULED: {
        TripState.ALERT_SCHEDULED,
        TripState.ALERTED,
        TripState.EN_ROUTE,
        TripState.RUNNING_LATE,
        TripState.CANCELLED,
    },
    TripState.ALERTED: {
        TripState.ALERTED,
        TripState.EN_ROUTE,
        TripState.RUNNING_LATE,
        TripState.CANCELLED,
    },
    TripState.EN_ROUTE: {
        TripState.RUNNING_LATE,
        TripState.ARRIVED,
        TripState.CANCELLED,
    },
    TripState.RUNNING_LATE: {
        TripState.AWAITING_APPROVAL,
        TripState.EN_ROUTE,
        TripState.ARRIVED,
    },
    TripState.AWAITING_APPROVAL: {
        TripState.AWAITING_APPROVAL,
        TripState.EN_ROUTE,
        TripState.ARRIVED,
    },
    TripState.ARRIVED: set(),
    TripState.CANCELLED: set(),
}


def transition_trip(current: TripState, target: TripState) -> TripState:
    if target not in ALLOWED_TRANSITIONS.get(current, set()):
        raise InvalidStateError(current, target)
    return target
