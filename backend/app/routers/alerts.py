from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException

from app.deps import get_current_user_id, get_repository
from app.models import ActiveAlertSchema, SnoozeRequest, TripSchema, TripState
from app.repo.base import Repo
from app.services import clock
from app.services.scheduler import get_scheduler

router = APIRouter(tags=["alerts"])


@router.get("/alerts/active", response_model=ActiveAlertSchema | None, response_model_by_alias=True)
async def get_active_alert(
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> ActiveAlertSchema | None:
    return repo.get_active_alert(user_id)


@router.post("/alerts/{trip_id}/snooze", response_model=TripSchema, response_model_by_alias=True)
async def snooze_alert(
    trip_id: str,
    req: SnoozeRequest,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> TripSchema:
    trip = repo.get_trip(trip_id)
    if not trip:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Trip not found"}
        )
    new_fire = clock.now() + timedelta(minutes=req.minutes)
    updated = trip.model_copy(
        update={
            "state": TripState.ALERT_SCHEDULED,
            "leave_at": new_fire,
            "updated_at": clock.now(),
        }
    )
    repo.put_trip(user_id, updated)
    repo.clear_active_alert(user_id)
    get_scheduler().schedule_snooze(trip_id, new_fire)
    repo.append_log(user_id, "alert.snoozed", f"Snoozed leave-now alert by {req.minutes} min")
    return updated
