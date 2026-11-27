import base64
import logging
from email.message import EmailMessage
from typing import Any, Protocol

import httpx

from app.settings import Settings
from mcp_servers.providers.errors import ProviderError
from mcp_servers.providers.google_auth import refresh_google_access_token

logger = logging.getLogger(__name__)
_logged_mock = False

OUTBOX: list[dict[str, Any]] = []


class MailProvider(Protocol):
    async def send_email(self, to: str, subject: str, body: str) -> dict[str, Any]: ...


class MockMailProvider:
    async def send_email(self, to: str, subject: str, body: str) -> dict[str, Any]:
        entry = {"to": to, "subject": subject, "body": body}
        OUTBOX.append(entry)
        return {"status": "SENT", "provider": "mock", "message_id": f"mock-{len(OUTBOX)}"}


class GmailProvider:
    def __init__(self, client_id: str, client_secret: str, refresh_token: str) -> None:
        self._client_id = client_id
        self._client_secret = client_secret
        self._refresh_token = refresh_token

    async def send_email(self, to: str, subject: str, body: str) -> dict[str, Any]:
        access_token = await refresh_google_access_token(
            self._client_id, self._client_secret, self._refresh_token
        )
        msg = EmailMessage()
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content(body)
        raw = base64.urlsafe_b64encode(msg.as_bytes()).decode("ascii")

        url = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
        headers = {"Authorization": f"Bearer {access_token}"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(url, headers=headers, json={"raw": raw})
        if resp.status_code >= 400:
            raise ProviderError("gmail", f"Send failed: HTTP {resp.status_code}")
        data = resp.json()
        return {"status": "SENT", "provider": "gmail", "message_id": str(data.get("id", ""))}


def get_mail_provider(settings: Settings) -> MailProvider:
    global _logged_mock
    has_oauth = bool(
        settings.google_client_id
        and settings.google_client_secret
        and settings.google_refresh_token
    )
    if not settings.demo_mode and has_oauth:
        return GmailProvider(
            settings.google_client_id,
            settings.google_client_secret,
            settings.google_refresh_token,
        )
    if not _logged_mock:
        logger.info("mail provider=mock")
        _logged_mock = True
    return MockMailProvider()
