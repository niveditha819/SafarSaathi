from typing import Any
from uuid import uuid4

from fastmcp import FastMCP

from app.services.approval import verify_token
from app.settings import get_settings
from mcp_servers.providers.mail_provider import get_mail_provider

mcp = FastMCP("notify")

_DRAFTS: dict[str, dict[str, str]] = {}


def clear_drafts() -> None:
    _DRAFTS.clear()


@mcp.tool()
async def draft_email(
    to: str,
    subject: str,
    body: str,
    msg_id: str | None = None,
    user_id: str = "demo-user",
) -> dict[str, object]:
    """Create or update an email draft. Never sends anything without an approval token."""
    draft_id = msg_id or f"draft-{uuid4().hex[:8]}"
    _DRAFTS[draft_id] = {
        "draft_id": draft_id,
        "user_id": user_id,
        "to": to,
        "subject": subject,
        "body": body,
    }
    return {"draft_id": draft_id, "to": to, "subject": subject, "body": body}


@mcp.tool()
async def send_email(
    draft_id: str,
    approval_token: str | None = None,
    user_id: str = "demo-user",
) -> dict[str, Any]:
    """Send a drafted email ONLY when accompanied by a valid, unused, body-bound approval token."""
    draft = _DRAFTS.get(draft_id)
    if not draft:
        return {"status": "FAILED", "error": "DRAFT_NOT_FOUND", "message": "Draft does not exist"}

    ok, reason = verify_token(
        token=approval_token,
        msg_id=draft_id,
        user_id=user_id,
        body=draft["body"],
    )
    if not ok:
        return {"status": "REJECTED", "error": "APPROVAL_REQUIRED", "message": reason}

    provider = get_mail_provider(get_settings())
    return await provider.send_email(draft["to"], draft["subject"], draft["body"])


if __name__ == "__main__":
    mcp.run(transport="http", port=8105)
