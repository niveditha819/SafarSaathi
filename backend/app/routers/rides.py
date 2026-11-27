import base64

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.agent.mcp_clients import McpHub
from app.agent.orchestrator import Orchestrator
from app.deps import get_current_user_id, get_hub, get_orchestrator, get_repository
from app.models import TravelOptionSchema
from app.repo.base import Repo

router = APIRouter(tags=["rides"])

MAX_BYTES = 5 * 1024 * 1024
ALLOWED_MIMES = {"image/png", "image/jpeg", "image/webp"}


@router.get("/rides/links")
async def get_ride_links(
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
    hub: McpHub = Depends(get_hub),
) -> dict[str, object]:
    user = repo.get_user(user_id)
    home = user["home"]
    trip = repo.get_latest_trip(user_id)
    dest_query = trip.event.location if trip else "Koramangala, Bengaluru"
    geo = await hub.call("route", "geocode", query=dest_query)
    return await hub.call(
        "ride",
        "deep_links",
        origin_lat=float(home["lat"]),
        origin_lng=float(home["lng"]),
        dest_lat=float(geo["lat"]),
        dest_lng=float(geo["lng"]),
    )


@router.post(
    "/rides/screenshot",
    response_model=list[TravelOptionSchema],
    response_model_by_alias=True,
)
async def upload_ride_screenshot(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
    hub: McpHub = Depends(get_hub),
    orch: Orchestrator = Depends(get_orchestrator),
) -> list[TravelOptionSchema]:
    content_type = file.content_type or ""
    if content_type not in ALLOWED_MIMES:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "INVALID_FILE_TYPE",
                "message": "Only PNG, JPEG, or WebP screenshots are accepted",
            },
        )
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(
            status_code=422,
            detail={"code": "FILE_TOO_LARGE", "message": "Screenshot must be under 5 MB"},
        )

    b64 = base64.b64encode(data).decode("ascii")
    res = await hub.call("ride", "prices_from_screenshot", image_b64=b64, mime=content_type)
    quotes = res.get("quotes", [])
    repo.append_log(
        user_id,
        "ride.ocr",
        f"Processed ride screenshot ({len(quotes)} quotes extracted)",
    )
    trip = await orch.plan_next(user_id=user_id)
    return trip.options
