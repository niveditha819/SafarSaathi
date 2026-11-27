import json
import logging
from typing import Any

from pywebpush import WebPushException, webpush

from app.settings import get_settings

logger = logging.getLogger(__name__)
_logged_no_vapid = False


def send_web_push(subscription: dict[str, Any] | None, payload: dict[str, Any]) -> bool:
    """Send a Web Push notification via pywebpush. No-op if subscription or VAPID keys missing."""
    global _logged_no_vapid
    settings = get_settings()
    if not settings.vapid_private_key or not settings.vapid_public_key:
        if not _logged_no_vapid:
            logger.info("push provider=disabled (VAPID keys missing)")
            _logged_no_vapid = True
        return False
    if not subscription:
        return False

    try:
        webpush(
            subscription_info=subscription,
            data=json.dumps(payload),
            vapid_private_key=settings.vapid_private_key,
            vapid_claims={"sub": settings.vapid_subject},
        )
        return True
    except WebPushException as exc:
        logger.warning("Web push failed: %s", exc)
        return False
