import threading
from typing import Any

from app.models import (
    ActiveAlertSchema,
    HistoryItemSchema,
    LateMessageSchema,
    MessageStatus,
    RulesSchema,
    TripSchema,
)
from app.repo.base import Repo
from app.services import clock
from engine.types import Mode
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture


class MemoryRepo(Repo):
    """Thread-safe in-memory repository seeded from the rainy_morning fixture."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._users: dict[str, dict[str, Any]] = {}
        self._rules: dict[str, RulesSchema] = {}
        self._trips: dict[str, TripSchema] = {}
        self._user_trips: dict[str, list[str]] = {}
        self._messages: dict[str, LateMessageSchema] = {}
        self._user_messages: dict[str, list[str]] = {}
        self._used_tokens: set[str] = set()
        self._logs: dict[str, list[HistoryItemSchema]] = {}
        self._push_subs: dict[str, dict[str, Any]] = {}
        self._active_alerts: dict[str, ActiveAlertSchema] = {}
        self._seed()

    def _seed(self) -> None:
        fixture = load_rainy_morning_fixture()
        u = fixture["user"]
        uid = str(u["id"])
        self._users[uid] = dict(u)
        r = fixture["rules"]
        self._rules[uid] = RulesSchema(
            max_budget_inr=int(r["max_budget_inr"]),
            preferred_modes=[Mode(m) for m in r["preferred_modes"]],
            avoid_modes=[Mode(m) for m in r["avoid_modes"]],
            buffer_min=int(r["buffer_min"]),
            max_walk_min=int(r["max_walk_min"]),
            rain_avoid_two_wheeler=bool(r["rain_avoid_two_wheeler"]),
            voice_enabled=bool(r["voice_enabled"]),
            home_label=str(r.get("home_label", u["home"]["label"])),
        )

    def reset_demo_state(self) -> None:
        with self._lock:
            self._trips.clear()
            self._user_trips.clear()
            self._messages.clear()
            self._user_messages.clear()
            self._used_tokens.clear()
            self._logs.clear()
            self._push_subs.clear()
            self._active_alerts.clear()
            self._seed()

    def get_user(self, user_id: str) -> dict[str, Any]:
        with self._lock:
            return dict(self._users.get(user_id) or self._users["demo-user"])

    def get_rules(self, user_id: str) -> RulesSchema:
        with self._lock:
            return self._rules.get(user_id) or self._rules["demo-user"]

    def put_rules(self, user_id: str, rules: RulesSchema) -> RulesSchema:
        with self._lock:
            self._rules[user_id] = rules
            return rules

    def put_trip(self, user_id: str, trip: TripSchema) -> TripSchema:
        with self._lock:
            self._trips[trip.trip_id] = trip
            ids = self._user_trips.setdefault(user_id, [])
            if trip.trip_id in ids:
                ids.remove(trip.trip_id)
            ids.append(trip.trip_id)
            return trip

    def get_trip(self, trip_id: str) -> TripSchema | None:
        with self._lock:
            return self._trips.get(trip_id)

    def get_latest_trip(self, user_id: str) -> TripSchema | None:
        with self._lock:
            ids = self._user_trips.get(user_id, [])
            if not ids:
                return None
            return self._trips.get(ids[-1])

    def list_trips(self, user_id: str) -> list[TripSchema]:
        with self._lock:
            ids = self._user_trips.get(user_id, [])
            return [self._trips[tid] for tid in reversed(ids) if tid in self._trips]

    def put_message(self, user_id: str, msg: LateMessageSchema) -> LateMessageSchema:
        with self._lock:
            self._messages[msg.msg_id] = msg
            ids = self._user_messages.setdefault(user_id, [])
            if msg.msg_id not in ids:
                ids.append(msg.msg_id)
            return msg

    def get_message(self, msg_id: str) -> LateMessageSchema | None:
        with self._lock:
            return self._messages.get(msg_id)

    def get_pending_message(self, user_id: str) -> LateMessageSchema | None:
        with self._lock:
            for msg_id in reversed(self._user_messages.get(user_id, [])):
                msg = self._messages.get(msg_id)
                if msg and msg.status in (MessageStatus.DRAFTED, MessageStatus.PENDING_APPROVAL):
                    return msg
            return None

    def mark_token_used(self, token: str) -> bool:
        with self._lock:
            if token in self._used_tokens:
                return False
            self._used_tokens.add(token)
            return True

    def append_log(self, user_id: str, action: str, detail: str) -> HistoryItemSchema:
        with self._lock:
            item = HistoryItemSchema(ts=clock.now(), action=action, detail=detail)
            self._logs.setdefault(user_id, []).append(item)
            return item

    def list_logs(self, user_id: str, limit: int = 50) -> list[HistoryItemSchema]:
        with self._lock:
            logs = self._logs.get(user_id, [])
            return list(reversed(logs))[:limit]

    def save_push_subscription(self, user_id: str, sub: dict[str, Any]) -> None:
        with self._lock:
            self._push_subs[user_id] = sub

    def get_push_subscription(self, user_id: str) -> dict[str, Any] | None:
        with self._lock:
            return self._push_subs.get(user_id)

    def put_active_alert(self, user_id: str, alert: ActiveAlertSchema) -> None:
        with self._lock:
            self._active_alerts[user_id] = alert

    def get_active_alert(self, user_id: str) -> ActiveAlertSchema | None:
        with self._lock:
            return self._active_alerts.get(user_id)

    def clear_active_alert(self, user_id: str) -> None:
        with self._lock:
            self._active_alerts.pop(user_id, None)
