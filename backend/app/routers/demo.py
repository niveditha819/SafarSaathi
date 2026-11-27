from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.deps import get_current_user_id, get_repository
from app.models import FastForwardRequest
from app.repo.base import Repo
from app.services import clock
from app.services.approval import reset_default_token_store
from app.services.scheduler import fast_forward_due_jobs, get_scheduler
from app.settings import get_settings
from mcp_servers.notify_server import clear_drafts
from mcp_servers.providers.mail_provider import OUTBOX
from mcp_servers.ride_server import clear_ocr_cache

router = APIRouter(tags=["demo"])


@router.post("/push/subscribe")
async def subscribe_push(
    subscription: dict[str, Any],
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> dict[str, bool]:
    repo.save_push_subscription(user_id, subscription)
    return {"ok": True}


@router.post("/demo/fast-forward")
async def demo_fast_forward(req: FastForwardRequest) -> dict[str, str]:
    if not get_settings().demo_mode:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Demo only"})
    new_now = await fast_forward_due_jobs(req.to)
    return {"now": new_now.isoformat(timespec="seconds")}


@router.post("/demo/reset")
async def demo_reset(
    repo: Repo = Depends(get_repository),
) -> dict[str, bool]:
    if not get_settings().demo_mode:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Demo only"})
    clock.reset_demo_clock()
    repo.reset_demo_state()
    reset_default_token_store()
    clear_drafts()
    clear_ocr_cache()
    OUTBOX.clear()
    sched = get_scheduler()
    latest = repo.get_latest_trip("demo-user")
    if latest:
        sched.clear_trip_jobs(latest.trip_id)
    return {"ok": True}
