from datetime import datetime
from enum import StrEnum
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel, ConfigDict, Field, field_serializer
from pydantic.alias_generators import to_camel

from engine.types import Mode, PriceSource, ReasonCode

IST = ZoneInfo("Asia/Kolkata")


class TripState(StrEnum):
    PLANNED = "PLANNED"
    ALERT_SCHEDULED = "ALERT_SCHEDULED"
    ALERTED = "ALERTED"
    EN_ROUTE = "EN_ROUTE"
    RUNNING_LATE = "RUNNING_LATE"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    ARRIVED = "ARRIVED"
    CANCELLED = "CANCELLED"


class MessageStatus(StrEnum):
    DRAFTED = "DRAFTED"
    PENDING_APPROVAL = "PENDING_APPROVAL"
    APPROVED = "APPROVED"
    SENT = "SENT"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
    )

    @field_serializer("*", check_fields=False)
    def _serialize_dt(self, value: object) -> object:
        if isinstance(value, datetime):
            dt = value.astimezone(IST) if value.tzinfo else value.replace(tzinfo=IST)
            return dt.isoformat(timespec="seconds")
        return value


class TravelOptionSchema(CamelModel):
    mode: Mode
    eta_min: int
    walk_min: int
    wait_min: int
    cost_inr: int
    reliability: float
    score: float | None
    surge: bool
    price_source: PriceSource
    excluded_reason: str | None = None


class TripEventSchema(CamelModel):
    id: str
    title: str
    start: datetime
    location: str
    organizer_email: str | None = None


class WeatherSchema(CamelModel):
    rain_prob: float
    precip_mm_h: float


class TripSchema(CamelModel):
    trip_id: str
    state: TripState
    event: TripEventSchema
    best: TravelOptionSchema
    leave_at: datetime
    explanation: str
    reason_codes: list[ReasonCode]
    options: list[TravelOptionSchema]
    weather: WeatherSchema
    missing: list[str]
    updated_at: datetime


VoiceLanguage = Literal["en-IN", "hi-IN", "kn-IN"]


class RulesSchema(CamelModel):
    max_budget_inr: int = Field(ge=50, le=5000)
    preferred_modes: list[Mode]
    avoid_modes: list[Mode]
    buffer_min: int = Field(ge=0, le=30)
    max_walk_min: int = Field(ge=3, le=30)
    rain_avoid_two_wheeler: bool
    voice_enabled: bool
    voice_language: VoiceLanguage = "en-IN"
    home_label: str = Field(min_length=1, max_length=120)


class VoiceSpeakRequest(CamelModel):
    text: str = Field(min_length=1, max_length=600)
    lang: VoiceLanguage = "en-IN"


class LateMessageSchema(CamelModel):
    msg_id: str
    trip_id: str
    to: str
    subject: str
    body: str
    status: MessageStatus
    minutes_late: int


class HistoryItemSchema(CamelModel):
    ts: datetime
    action: str
    detail: str


class ActiveAlertSchema(CamelModel):
    type: Literal["LEAVE_NOW", "LATE"]
    trip_id: str
    fired_at: datetime


class AskTripRequest(CamelModel):
    text: str = Field(min_length=1, max_length=300)


class PatchMessageRequest(CamelModel):
    body: str = Field(min_length=1, max_length=1000)


class SnoozeRequest(CamelModel):
    minutes: int = Field(default=5, ge=1, le=30)


class JobRunRequest(CamelModel):
    trip_id: str
    job: Literal["rescore", "leave_now", "late_check"]


class FastForwardRequest(CamelModel):
    to: str = Field(pattern=r"^\d{2}:\d{2}$")
