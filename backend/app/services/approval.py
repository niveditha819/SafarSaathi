import base64
import hashlib
import hmac
import time
from typing import Protocol

from app.settings import get_settings


class UsedTokenStore(Protocol):
    def mark_token_used(self, token: str) -> bool:
        """Return True if token was unused and is now marked used; False if already used."""
        ...


class MemoryUsedTokenStore:
    def __init__(self) -> None:
        self._used: set[str] = set()

    def mark_token_used(self, token: str) -> bool:
        if token in self._used:
            return False
        self._used.add(token)
        return True

    def clear(self) -> None:
        self._used.clear()


_default_store = MemoryUsedTokenStore()
_active_store: UsedTokenStore = _default_store


def set_used_token_store(store: UsedTokenStore) -> None:
    global _active_store
    _active_store = store


def reset_default_token_store() -> None:
    global _active_store
    _default_store.clear()
    _active_store = _default_store


def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _sign(msg_id: str, user_id: str, body: str, expiry_epoch: int, secret: str) -> str:
    body_hash = hashlib.sha256(body.encode("utf-8")).hexdigest()
    payload = f"{msg_id}|{user_id}|{body_hash}|{expiry_epoch}".encode()
    digest = hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).digest()
    return _b64url(digest)


def issue_token(
    msg_id: str,
    user_id: str,
    body: str,
    ttl: int = 600,
    now_epoch: int | None = None,
) -> str:
    """Issue a one-time HMAC approval token bound to msg_id, user_id, and body."""
    settings = get_settings()
    base = now_epoch if now_epoch is not None else int(time.time())
    expiry_epoch = base + ttl
    sig = _sign(msg_id, user_id, body, expiry_epoch, settings.approval_secret)
    return f"{sig}.{expiry_epoch}"


def verify_token(
    token: str | None,
    msg_id: str,
    user_id: str,
    body: str,
    now_epoch: int | None = None,
    store: UsedTokenStore | None = None,
) -> tuple[bool, str]:
    """Verify HMAC signature, expiry, body binding, and single-use consumption."""
    if not token or "." not in token:
        return False, "Missing or malformed approval token"

    sig_part, exp_part = token.rsplit(".", 1)
    try:
        expiry_epoch = int(exp_part)
    except ValueError:
        return False, "Invalid approval token expiry"

    current = now_epoch if now_epoch is not None else int(time.time())
    if current > expiry_epoch:
        return False, "Approval token expired"

    settings = get_settings()
    expected = _sign(msg_id, user_id, body, expiry_epoch, settings.approval_secret)
    if not hmac.compare_digest(sig_part, expected):
        return False, "Approval token signature mismatch"

    token_store = store or _active_store
    if not token_store.mark_token_used(token):
        return False, "Approval token already used"

    return True, "ok"
