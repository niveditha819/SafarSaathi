from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query

from app.agent.mcp_clients import McpHub
from app.agent.orchestrator import NoUpcomingEventError, Orchestrator
from app.deps import get_current_user_id, get_hub, get_orchestrator, get_repository
from app.models import (
    AskTripRequest,
    LateMessageSchema,
    TripEventSchema,
    TripSchema,
    TripState,
)
from app.repo.base import Repo
from app.services import clock
from app.services.scheduler import get_scheduler, trigger_late_check
from app.services.trip_state import transition_trip
from app.settings import get_settings

router = APIRouter(tags=["trips"])


@router.get("/events/today", response_model=list[TripEventSchema], response_model_by_alias=True)
async def list_today_events(
    orch: Orchestrator = Depends(get_orchestrator),
) -> list[TripEventSchema]:
    return await orch.list_today_events()


@router.get("/trips/next", response_model=TripSchema, response_model_by_alias=True)
async def get_next_trip(
    refresh: bool = Query(default=False),
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
    orch: Orchestrator = Depends(get_orchestrator),
) -> TripSchema:
    if not refresh:
        existing = repo.get_latest_trip(user_id)
        if existing and existing.state not in (TripState.ARRIVED, TripState.CANCELLED):
            return existing
    try:
        return await orch.plan_next(user_id=user_id)
    except NoUpcomingEventError as exc:
        raise HTTPException(
            status_code=404,
            detail={"code": "NO_UPCOMING_EVENT", "message": str(exc)},
        ) from exc


@router.post("/trips/ask", response_model=TripSchema, response_model_by_alias=True)
async def ask_trip(
    req: AskTripRequest,
    user_id: str = Depends(get_current_user_id),
    orch: Orchestrator = Depends(get_orchestrator),
) -> TripSchema:
    return await orch.ask(user_id=user_id, text=req.text)


@router.post("/trips/{trip_id}/left", response_model=TripSchema, response_model_by_alias=True)
async def mark_trip_left(
    trip_id: str,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> TripSchema:
    trip = repo.get_trip(trip_id)
    if not trip:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Trip not found"}
        )
    next_state = transition_trip(trip.state, TripState.EN_ROUTE)
    now_dt = clock.now()
    updated = trip.model_copy(update={"state": next_state, "updated_at": now_dt})
    repo.put_trip(user_id, updated)
    repo.clear_active_alert(user_id)
    repo.append_log(user_id, "trip.left", f"Left for {trip.event.title}")
    sched = get_scheduler()
    if hasattr(sched, "schedule_en_route_check"):
        sched.schedule_en_route_check(trip_id, now_dt + timedelta(minutes=5))
    return updated


@router.post("/trips/{trip_id}/arrived", response_model=TripSchema, response_model_by_alias=True)
async def mark_trip_arrived(
    trip_id: str,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> TripSchema:
    trip = repo.get_trip(trip_id)
    if not trip:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Trip not found"}
        )
    next_state = transition_trip(trip.state, TripState.ARRIVED)
    updated = trip.model_copy(update={"state": next_state, "updated_at": clock.now()})
    repo.put_trip(user_id, updated)
    repo.clear_active_alert(user_id)
    get_scheduler().clear_trip_jobs(trip_id)
    repo.append_log(user_id, "trip.arrived", f"Arrived at {trip.event.title}")
    return updated


@router.post(
    "/trips/{trip_id}/simulate-late",
    response_model=LateMessageSchema,
    response_model_by_alias=True,
)
async def simulate_late(
    trip_id: str,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
    hub: McpHub = Depends(get_hub),
) -> LateMessageSchema:
    if not get_settings().demo_mode:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Demo only"})
    trip = repo.get_trip(trip_id)
    if not trip:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Trip not found"}
        )

    # Fast-forward demo clock to 09:52 if still earlier so eta_remaining=18 yields minutesLate=10
    if clock.now() < trip.event.start - timedelta(minutes=8):
        clock.set_demo_clock("09:52")
    msg = await trigger_late_check(trip, repo, hub, user_id=user_id, eta_remaining_min=18)
    if not msg:
        raise HTTPException(
            status_code=409,
            detail={"code": "NOT_LATE", "message": "Trip is not projected late"},
        )
    return msg
