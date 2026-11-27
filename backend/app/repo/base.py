from abc import ABC, abstractmethod
from typing import Any

from app.models import (
    ActiveAlertSchema,
    HistoryItemSchema,
    LateMessageSchema,
    RulesSchema,
    TripSchema,
)


class Repo(ABC):
    @abstractmethod
    def get_user(self, user_id: str) -> dict[str, Any]: ...

    @abstractmethod
    def get_rules(self, user_id: str) -> RulesSchema: ...

    @abstractmethod
    def put_rules(self, user_id: str, rules: RulesSchema) -> RulesSchema: ...

    @abstractmethod
    def put_trip(self, user_id: str, trip: TripSchema) -> TripSchema: ...

    @abstractmethod
    def get_trip(self, trip_id: str) -> TripSchema | None: ...

    @abstractmethod
    def get_latest_trip(self, user_id: str) -> TripSchema | None: ...

    @abstractmethod
    def list_trips(self, user_id: str) -> list[TripSchema]: ...

    @abstractmethod
    def put_message(self, user_id: str, msg: LateMessageSchema) -> LateMessageSchema: ...

    @abstractmethod
    def get_message(self, msg_id: str) -> LateMessageSchema | None: ...

    @abstractmethod
    def get_pending_message(self, user_id: str) -> LateMessageSchema | None: ...

    @abstractmethod
    def mark_token_used(self, token: str) -> bool: ...

    @abstractmethod
    def append_log(self, user_id: str, action: str, detail: str) -> HistoryItemSchema: ...

    @abstractmethod
    def list_logs(self, user_id: str, limit: int = 50) -> list[HistoryItemSchema]: ...

    @abstractmethod
    def save_push_subscription(self, user_id: str, sub: dict[str, Any]) -> None: ...

    @abstractmethod
    def get_push_subscription(self, user_id: str) -> dict[str, Any] | None: ...

    @abstractmethod
    def put_active_alert(self, user_id: str, alert: ActiveAlertSchema) -> None: ...

    @abstractmethod
    def get_active_alert(self, user_id: str) -> ActiveAlertSchema | None: ...

    @abstractmethod
    def clear_active_alert(self, user_id: str) -> None: ...

    @abstractmethod
    def reset_demo_state(self) -> None: ...
