import json
import time
from typing import Any

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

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


class DynamoRepo(Repo):
    """Single-table DynamoDB repository implementing PRD §14 PK/SK + GSI1 + TTL."""

    def __init__(self, table_name: str, region: str = "ap-south-1") -> None:
        self._ddb = boto3.resource("dynamodb", region_name=region)
        self._table = self._ddb.Table(table_name)

    def get_user(self, user_id: str) -> dict[str, Any]:
        resp = self._table.get_item(Key={"PK": f"USER#{user_id}", "SK": "PROFILE"})
        item = resp.get("Item")
        if item:
            return dict(json.loads(str(item["data"])))
        return dict(load_rainy_morning_fixture()["user"])

    def get_rules(self, user_id: str) -> RulesSchema:
        resp = self._table.get_item(Key={"PK": f"USER#{user_id}", "SK": "RULES"})
        item = resp.get("Item")
        if item:
            return RulesSchema.model_validate_json(str(item["data"]))
        fixture = load_rainy_morning_fixture()
        r = fixture["rules"]
        return RulesSchema(
            max_budget_inr=int(r["max_budget_inr"]),
            preferred_modes=[Mode(m) for m in r["preferred_modes"]],
            avoid_modes=[Mode(m) for m in r["avoid_modes"]],
            buffer_min=int(r["buffer_min"]),
            max_walk_min=int(r["max_walk_min"]),
            rain_avoid_two_wheeler=bool(r["rain_avoid_two_wheeler"]),
            voice_enabled=bool(r["voice_enabled"]),
            home_label=str(r.get("home_label", fixture["user"]["home"]["label"])),
        )

    def put_rules(self, user_id: str, rules: RulesSchema) -> RulesSchema:
        self._table.put_item(
            Item={
                "PK": f"USER#{user_id}",
                "SK": "RULES",
                "data": rules.model_dump_json(by_alias=True),
            }
        )
        return rules

    def put_trip(self, user_id: str, trip: TripSchema) -> TripSchema:
        ttl = int(time.time()) + 30 * 86400
        start_iso = trip.event.start.isoformat()
        self._table.put_item(
            Item={
                "PK": f"USER#{user_id}",
                "SK": f"TRIP#{start_iso}#{trip.trip_id}",
                "GSI1PK": f"TRIP#{trip.trip_id}",
                "GSI1SK": "META",
                "data": trip.model_dump_json(by_alias=True),
                "expiresAt": ttl,
            }
        )
        return trip

    def get_trip(self, trip_id: str) -> TripSchema | None:
        resp = self._table.query(
            IndexName="GSI1",
            KeyConditionExpression=Key("GSI1PK").eq(f"TRIP#{trip_id}") & Key("GSI1SK").eq("META"),
            Limit=1,
        )
        items = resp.get("Items", [])
        if not items:
            return None
        return TripSchema.model_validate_json(str(items[0]["data"]))

    def get_latest_trip(self, user_id: str) -> TripSchema | None:
        trips = self.list_trips(user_id)
        return trips[0] if trips else None

    def list_trips(self, user_id: str) -> list[TripSchema]:
        resp = self._table.query(
            KeyConditionExpression=Key("PK").eq(f"USER#{user_id}") & Key("SK").begins_with("TRIP#"),
            ScanIndexForward=False,
        )
        return [TripSchema.model_validate_json(str(item["data"])) for item in resp.get("Items", [])]

    def put_message(self, user_id: str, msg: LateMessageSchema) -> LateMessageSchema:
        ttl = int(time.time()) + 30 * 86400
        self._table.put_item(
            Item={
                "PK": f"USER#{user_id}",
                "SK": f"MSG#{msg.msg_id}",
                "GSI1PK": f"MSG#{msg.msg_id}",
                "GSI1SK": "META",
                "data": msg.model_dump_json(by_alias=True),
                "expiresAt": ttl,
            }
        )
        return msg

    def get_message(self, msg_id: str) -> LateMessageSchema | None:
        resp = self._table.query(
            IndexName="GSI1",
            KeyConditionExpression=Key("GSI1PK").eq(f"MSG#{msg_id}") & Key("GSI1SK").eq("META"),
            Limit=1,
        )
        items = resp.get("Items", [])
        if not items:
            return None
        return LateMessageSchema.model_validate_json(str(items[0]["data"]))

    def get_pending_message(self, user_id: str) -> LateMessageSchema | None:
        resp = self._table.query(
            KeyConditionExpression=Key("PK").eq(f"USER#{user_id}") & Key("SK").begins_with("MSG#"),
            ScanIndexForward=False,
        )
        for item in resp.get("Items", []):
            msg = LateMessageSchema.model_validate_json(str(item["data"]))
            if msg.status in (MessageStatus.DRAFTED, MessageStatus.PENDING_APPROVAL):
                return msg
        return None

    def mark_token_used(self, token: str) -> bool:
        ttl = int(time.time()) + 3600
        try:
            self._table.put_item(
                Item={"PK": f"TOKEN#{token}", "SK": "USED", "expiresAt": ttl},
                ConditionExpression="attribute_not_exists(PK)",
            )
            return True
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return False
            raise

    def append_log(self, user_id: str, action: str, detail: str) -> HistoryItemSchema:
        item = HistoryItemSchema(ts=clock.now(), action=action, detail=detail)
        ttl = int(time.time()) + 90 * 86400
        self._table.put_item(
            Item={
                "PK": f"USER#{user_id}",
                "SK": f"LOG#{item.ts.isoformat()}#{time.time_ns()}",
                "data": item.model_dump_json(by_alias=True),
                "expiresAt": ttl,
            }
        )
        return item

    def list_logs(self, user_id: str, limit: int = 50) -> list[HistoryItemSchema]:
        resp = self._table.query(
            KeyConditionExpression=Key("PK").eq(f"USER#{user_id}") & Key("SK").begins_with("LOG#"),
            ScanIndexForward=False,
            Limit=limit,
        )
        return [
            HistoryItemSchema.model_validate_json(str(item["data"]))
            for item in resp.get("Items", [])
        ]

    def save_push_subscription(self, user_id: str, sub: dict[str, Any]) -> None:
        self._table.put_item(
            Item={"PK": f"USER#{user_id}", "SK": "PUSHSUB", "data": json.dumps(sub)}
        )

    def get_push_subscription(self, user_id: str) -> dict[str, Any] | None:
        resp = self._table.get_item(Key={"PK": f"USER#{user_id}", "SK": "PUSHSUB"})
        item = resp.get("Item")
        return dict(json.loads(str(item["data"]))) if item else None

    def put_active_alert(self, user_id: str, alert: ActiveAlertSchema) -> None:
        ttl = int(time.time()) + 86400
        self._table.put_item(
            Item={
                "PK": f"USER#{user_id}",
                "SK": "ACTIVE_ALERT",
                "data": alert.model_dump_json(by_alias=True),
                "expiresAt": ttl,
            }
        )

    def get_active_alert(self, user_id: str) -> ActiveAlertSchema | None:
        resp = self._table.get_item(Key={"PK": f"USER#{user_id}", "SK": "ACTIVE_ALERT"})
        item = resp.get("Item")
        return ActiveAlertSchema.model_validate_json(str(item["data"])) if item else None

    def clear_active_alert(self, user_id: str) -> None:
        self._table.delete_item(Key={"PK": f"USER#{user_id}", "SK": "ACTIVE_ALERT"})

    def reset_demo_state(self) -> None:
        # Clear user items for demo-user
        resp = self._table.query(KeyConditionExpression=Key("PK").eq("USER#demo-user"))
        for item in resp.get("Items", []):
            self._table.delete_item(Key={"PK": item["PK"], "SK": item["SK"]})
