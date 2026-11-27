from fastapi import APIRouter, Depends, HTTPException

from app.agent.mcp_clients import McpHub
from app.deps import get_current_user_id, get_hub, get_repository
from app.models import LateMessageSchema, MessageStatus, PatchMessageRequest, TripState
from app.repo.base import Repo
from app.services import clock
from app.services.approval import issue_token

router = APIRouter(tags=["messages"])


@router.get(
    "/messages/pending", response_model=LateMessageSchema | None, response_model_by_alias=True
)
async def get_pending_message(
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> LateMessageSchema | None:
    return repo.get_pending_message(user_id)


@router.patch("/messages/{msg_id}", response_model=LateMessageSchema, response_model_by_alias=True)
async def patch_message(
    msg_id: str,
    req: PatchMessageRequest,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
    hub: McpHub = Depends(get_hub),
) -> LateMessageSchema:
    msg = repo.get_message(msg_id)
    if not msg:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Message not found"}
        )
    if msg.status not in (MessageStatus.DRAFTED, MessageStatus.PENDING_APPROVAL):
        raise HTTPException(
            status_code=409,
            detail={"code": "INVALID_STATE", "message": "Message can no longer be edited"},
        )
    updated = msg.model_copy(update={"body": req.body})
    repo.put_message(user_id, updated)
    await hub.call(
        "notify",
        "draft_email",
        to=updated.to,
        subject=updated.subject,
        body=updated.body,
        msg_id=updated.msg_id,
        user_id=user_id,
    )
    return updated


@router.post(
    "/messages/{msg_id}/approve", response_model=LateMessageSchema, response_model_by_alias=True
)
async def approve_message(
    msg_id: str,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
    hub: McpHub = Depends(get_hub),
) -> LateMessageSchema:
    msg = repo.get_message(msg_id)
    if not msg:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Message not found"}
        )
    if msg.status not in (MessageStatus.DRAFTED, MessageStatus.PENDING_APPROVAL):
        raise HTTPException(
            status_code=409,
            detail={"code": "INVALID_STATE", "message": f"Message already {msg.status.value}"},
        )

    await hub.call(
        "notify",
        "draft_email",
        to=msg.to,
        subject=msg.subject,
        body=msg.body,
        msg_id=msg.msg_id,
        user_id=user_id,
    )
    token = issue_token(msg_id=msg.msg_id, user_id=user_id, body=msg.body)
    res = await hub.call(
        "notify",
        "send_email",
        draft_id=msg.msg_id,
        approval_token=token,
        user_id=user_id,
    )
    status = MessageStatus.SENT if res.get("status") == "SENT" else MessageStatus.FAILED
    updated = msg.model_copy(update={"status": status})
    repo.put_message(user_id, updated)
    repo.clear_active_alert(user_id)

    trip = repo.get_trip(msg.trip_id)
    if trip and trip.state == TripState.AWAITING_APPROVAL:
        repo.put_trip(
            user_id,
            trip.model_copy(update={"state": TripState.EN_ROUTE, "updated_at": clock.now()}),
        )

    repo.append_log(
        user_id,
        "message.sent" if status == MessageStatus.SENT else "message.failed",
        f"Approved & sent late notice to {msg.to}"
        if status == MessageStatus.SENT
        else "Send failed",
    )
    return updated


@router.post(
    "/messages/{msg_id}/cancel", response_model=LateMessageSchema, response_model_by_alias=True
)
async def cancel_message(
    msg_id: str,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> LateMessageSchema:
    msg = repo.get_message(msg_id)
    if not msg:
        raise HTTPException(
            status_code=404, detail={"code": "NOT_FOUND", "message": "Message not found"}
        )
    if msg.status not in (MessageStatus.DRAFTED, MessageStatus.PENDING_APPROVAL):
        raise HTTPException(
            status_code=409,
            detail={"code": "INVALID_STATE", "message": f"Message already {msg.status.value}"},
        )
    updated = msg.model_copy(update={"status": MessageStatus.CANCELLED})
    repo.put_message(user_id, updated)
    repo.clear_active_alert(user_id)
    trip = repo.get_trip(msg.trip_id)
    if trip and trip.state == TripState.AWAITING_APPROVAL:
        repo.put_trip(
            user_id,
            trip.model_copy(update={"state": TripState.EN_ROUTE, "updated_at": clock.now()}),
        )
    repo.append_log(user_id, "message.cancelled", f"Cancelled draft to {msg.to}")
    return updated
