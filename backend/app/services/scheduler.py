import json
import logging
from datetime import datetime, timedelta
from typing import Protocol
from uuid import uuid4

import boto3
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.agent.mcp_clients import McpHub, get_mcp_hub
from app.models import (
    ActiveAlertSchema,
    LateMessageSchema,
    MessageStatus,
    TripSchema,
    TripState,
)
from app.repo import get_repo
from app.repo.base import Repo
from app.services import clock
from app.services.planner import plan_trip
from app.services.push import send_web_push
from app.services.trip_state import InvalidStateError, transition_trip
from app.settings import Settings, get_settings
from engine import EventInfo, is_late
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture

logger = logging.getLogger(__name__)


class SchedulerBackend(Protocol):
    def start(self) -> None: ...
    def shutdown(self) -> None: ...
    def schedule_trip_jobs(self, trip: TripSchema) -> None: ...
    def schedule_snooze(self, trip_id: str, fire_at: datetime) -> None: ...
    def clear_trip_jobs(self, trip_id: str) -> None: ...


class LocalScheduler:
    """In-process APScheduler backend for local/demo mode, tracking due jobs for fast-forward."""

    def __init__(self) -> None:
        self._scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")
        self._started = False
        self._scheduled_jobs: list[tuple[str, str, datetime]] = []

    def start(self) -> None:
        if not self._started:
            self._scheduler.start()
            self._started = True

    def shutdown(self) -> None:
        if self._started:
            self._scheduler.shutdown(wait=False)
            self._started = False

    def clear_trip_jobs(self, trip_id: str) -> None:
        self._scheduled_jobs = [j for j in self._scheduled_jobs if j[0] != trip_id]
        if self._started:
            for job in self._scheduler.get_jobs():
                if job.id.startswith(f"{trip_id}:"):
                    job.remove()

    def schedule_trip_jobs(self, trip: TripSchema) -> None:
        self.clear_trip_jobs(trip.trip_id)
        leave_at = trip.leave_at
        self._register_job(trip.trip_id, "leave_now", leave_at)

        # Rescore every 10 minutes from start - 60 min until leave_at
        cursor = trip.event.start - timedelta(minutes=60)
        now_dt = clock.now()
        while cursor < leave_at:
            if cursor >= now_dt:
                self._register_job(trip.trip_id, "rescore", cursor)
            cursor += timedelta(minutes=10)

    def schedule_snooze(self, trip_id: str, fire_at: datetime) -> None:
        self._register_job(trip_id, "leave_now", fire_at)

    def schedule_en_route_check(self, trip_id: str, fire_at: datetime) -> None:
        self._register_job(trip_id, "late_check", fire_at)

    def _register_job(self, trip_id: str, job_type: str, run_at: datetime) -> None:
        self._scheduled_jobs.append((trip_id, job_type, run_at))
        if self._started:
            job_id = f"{trip_id}:{job_type}:{int(run_at.timestamp())}"
            self._scheduler.add_job(
                execute_job,
                trigger="date",
                run_date=run_at,
                id=job_id,
                replace_existing=True,
                kwargs={"trip_id": trip_id, "job_type": job_type},
            )

    def pop_due_jobs(self, current_time: datetime) -> list[tuple[str, str]]:
        due: list[tuple[str, str]] = []
        remaining: list[tuple[str, str, datetime]] = []
        for tid, jtype, run_at in self._scheduled_jobs:
            if run_at <= current_time:
                due.append((tid, jtype))
            else:
                remaining.append((tid, jtype, run_at))
        self._scheduled_jobs = remaining
        return due


class EventBridgeScheduler:
    """AWS EventBridge Scheduler backend used when APP_ENV=prod on Lambda."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client = boto3.client("scheduler", region_name=settings.aws_region)

    def start(self) -> None:
        return None

    def shutdown(self) -> None:
        return None

    def clear_trip_jobs(self, trip_id: str) -> None:
        for suffix in ("leave_now", "rescore", "late_check"):
            name = f"ss-{trip_id}-{suffix}"
            try:
                self._client.delete_schedule(Name=name, GroupName="safarsaathi")
            except Exception:
                pass

    def schedule_trip_jobs(self, trip: TripSchema) -> None:
        self._create_one_time(trip.trip_id, "leave_now", trip.leave_at)

    def schedule_snooze(self, trip_id: str, fire_at: datetime) -> None:
        self._create_one_time(trip_id, "leave_now", fire_at)

    def _create_one_time(self, trip_id: str, job_type: str, run_at: datetime) -> None:
        if not self._settings.scheduled_function_arn or not self._settings.scheduler_role_arn:
            return
        expr = f"at({run_at.strftime('%Y-%m-%dT%H:%M:%S')})"
        self._client.create_schedule(
            Name=f"ss-{trip_id}-{job_type}",
            GroupName="safarsaathi",
            ScheduleExpression=expr,
            ScheduleExpressionTimezone="Asia/Kolkata",
            FlexibleTimeWindow={"Mode": "OFF"},
            Target={
                "Arn": self._settings.scheduled_function_arn,
                "RoleArn": self._settings.scheduler_role_arn,
                "Input": json.dumps({"tripId": trip_id, "job": job_type}),
            },
            ActionAfterCompletion="DELETE",
        )


_local_scheduler = LocalScheduler()


def get_scheduler(settings: Settings | None = None) -> LocalScheduler | EventBridgeScheduler:
    cfg = settings or get_settings()
    if cfg.app_env == "prod":
        return EventBridgeScheduler(cfg)
    return _local_scheduler


async def trigger_late_check(
    trip: TripSchema,
    repo: Repo,
    hub: McpHub,
    user_id: str = "demo-user",
    eta_remaining_min: int | None = None,
) -> LateMessageSchema | None:
    """Check if the user is projected to arrive late and draft a single approval-gated message."""
    now_dt = clock.now()
    fixture = load_rainy_morning_fixture()
    eta_rem = (
        eta_remaining_min
        if eta_remaining_min is not None
        else int(fixture.get("en_route_eta_remaining_min", 18))
    )
    late, minutes_late = is_late(now_dt, eta_rem, EventInfo(start=trip.event.start))
    if not late:
        return None

    existing = repo.get_pending_message(user_id)
    if (
        existing
        and existing.trip_id == trip.trip_id
        and (minutes_late - existing.minutes_late) < 10
    ):
        return existing

    # Transition state
    try:
        next_state = transition_trip(trip.state, TripState.RUNNING_LATE)
        trip = trip.model_copy(update={"state": next_state, "updated_at": now_dt})
    except InvalidStateError:
        pass

    organizer_email = trip.event.organizer_email or "organizer@example.edu"
    organizer_name = organizer_email.split("@")[0].replace(".", " ").title()
    reason = "heavy rain" if trip.weather.rain_prob >= 0.4 else "traffic"
    body = (
        f"Hi {organizer_name}, I'm running about {minutes_late} minutes late for "
        f"{trip.event.title} due to {reason}. Sorry for the delay — on my way."
    )
    subject = f"Running late for {trip.event.title}"
    msg_id = f"msg-{uuid4().hex[:8]}"

    await hub.call(
        "notify",
        "draft_email",
        to=organizer_email,
        subject=subject,
        body=body,
        msg_id=msg_id,
        user_id=user_id,
    )

    msg = LateMessageSchema(
        msg_id=msg_id,
        trip_id=trip.trip_id,
        to=organizer_email,
        subject=subject,
        body=body,
        status=MessageStatus.PENDING_APPROVAL,
        minutes_late=minutes_late,
    )
    repo.put_message(user_id, msg)

    try:
        awaiting = transition_trip(trip.state, TripState.AWAITING_APPROVAL)
        trip = trip.model_copy(update={"state": awaiting, "updated_at": now_dt})
    except InvalidStateError:
        pass
    repo.put_trip(user_id, trip)

    alert = ActiveAlertSchema(type="LATE", trip_id=trip.trip_id, fired_at=now_dt)
    repo.put_active_alert(user_id, alert)
    repo.append_log(
        user_id,
        "message.drafted",
        f"Drafted late apology (~{minutes_late} min) for {trip.event.title}",
    )
    send_web_push(
        repo.get_push_subscription(user_id),
        {
            "title": "Running late",
            "body": f"Review apology draft for {trip.event.title}",
            "tripId": trip.trip_id,
        },
    )
    return msg


async def execute_job(
    trip_id: str,
    job_type: str,
    repo: Repo | None = None,
    hub: McpHub | None = None,
) -> dict[str, object]:
    """Execute a scheduled rescore, leave_now, or late_check job."""
    r = repo or get_repo()
    h = hub or get_mcp_hub()
    user_id = "demo-user"
    trip = r.get_trip(trip_id)
    if not trip:
        return {"ok": False, "reason": "trip_not_found"}

    now_dt = clock.now()
    if job_type == "leave_now":
        try:
            new_state = transition_trip(trip.state, TripState.ALERTED)
        except InvalidStateError:
            new_state = TripState.ALERTED
        updated = trip.model_copy(update={"state": new_state, "updated_at": now_dt})
        r.put_trip(user_id, updated)
        r.put_active_alert(
            user_id, ActiveAlertSchema(type="LEAVE_NOW", trip_id=trip.trip_id, fired_at=now_dt)
        )
        r.append_log(user_id, "alert.leave_now", f"Leave-now alert fired for {trip.event.title}")
        send_web_push(
            r.get_push_subscription(user_id),
            {
                "title": "Time to leave",
                "body": trip.explanation,
                "tripId": trip.trip_id,
            },
        )
        return {"ok": True}

    if job_type == "rescore":
        user = r.get_user(user_id)
        home = user["home"]
        geo = await h.call("route", "geocode", query=trip.event.location)
        new_trip, _, _ = await plan_trip(
            user_id=user_id,
            event=trip.event,
            origin=(float(home["lat"]), float(home["lng"])),
            dest=(float(geo["lat"]), float(geo["lng"])),
            repo=r,
            hub=h,
            trip_id=trip.trip_id,
        )
        leave_delta_min = abs((new_trip.leave_at - trip.leave_at).total_seconds()) / 60.0
        if new_trip.best.mode != trip.best.mode or leave_delta_min >= 3.0:
            r.append_log(
                user_id,
                "trip.updated",
                f"Re-scored {trip.event.title}: {new_trip.best.mode.value} at "
                f"{new_trip.leave_at.strftime('%H:%M')}",
            )
            if leave_delta_min >= 5.0:
                send_web_push(
                    r.get_push_subscription(user_id),
                    {"title": "Trip updated", "body": new_trip.explanation, "tripId": trip.trip_id},
                )
        return {"ok": True}

    if job_type == "late_check":
        await trigger_late_check(trip, r, h, user_id=user_id)
        return {"ok": True}

    return {"ok": False, "reason": "unknown_job"}


async def fast_forward_due_jobs(
    to_hhmm: str,
    repo: Repo | None = None,
    hub: McpHub | None = None,
) -> datetime:
    """Move demo clock to HH:MM and run due scheduled jobs or late-check if en route."""
    clock.set_demo_clock(to_hhmm)
    now_dt = clock.now()
    r = repo or get_repo()
    h = hub or get_mcp_hub()

    due = _local_scheduler.pop_due_jobs(now_dt)
    for tid, jtype in due:
        await execute_job(tid, jtype, repo=r, hub=h)

    # Also evaluate en-route late check when fast-forwarding while EN_ROUTE
    latest = r.get_latest_trip("demo-user")
    if latest:
        if latest.state == TripState.ALERT_SCHEDULED and now_dt >= latest.leave_at:
            await execute_job(latest.trip_id, "leave_now", repo=r, hub=h)
        elif latest.state in (TripState.EN_ROUTE, TripState.ALERTED) and now_dt > latest.leave_at:
            # If user already left (EN_ROUTE) or event is near, check late status
            if latest.state == TripState.EN_ROUTE:
                await trigger_late_check(latest, r, h, user_id="demo-user")

    return now_dt
