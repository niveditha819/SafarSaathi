import base64
import json
import logging
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

from anthropic import AsyncAnthropic
from pydantic import BaseModel, ValidationError

from app.settings import Settings
from mcp_servers.providers.fixture_loader import load_rainy_morning_fixture

logger = logging.getLogger(__name__)
_logged_no_ocr_key = False
_logged_mock = False

FARES_PATH = Path(__file__).resolve().parents[2] / "config" / "fares_bengaluru.json"
PRICE_REGEX = re.compile(r"(?:₹|Rs\.?|INR)\s*(\d{2,5})", re.IGNORECASE)


@lru_cache(maxsize=1)
def _load_fares() -> dict[str, Any]:
    return dict(json.loads(FARES_PATH.read_text(encoding="utf-8")))


def extract_prices(text: str) -> list[int]:
    """Extract INR amounts from text like '₹320', '₹ 320', 'Rs. 320', or 'INR 320'."""
    return [int(match) for match in PRICE_REGEX.findall(text)]


def map_product_to_mode(product: str) -> str:
    p = product.strip().lower()
    if "auto" in p:
        return "AUTO"
    if "bike" in p or "moto" in p or "scoot" in p:
        return "BIKE_TAXI"
    return "CAB"


class OcrQuoteItem(BaseModel):
    app: str
    product: str
    price_inr: int
    pickup_min: int = 5
    trip_min: int = 40
    surge: bool = False


class MockRideProvider:
    async def get_quotes(
        self,
        km: float,
        minutes: int,
        raining: bool,
        peak: bool,
    ) -> list[dict[str, Any]]:
        # Preserve exact golden fixture numbers for the 21.5 km / 46 min DBMS class demo route
        if abs(km - 21.5) < 0.2 and minutes == 46:
            rides = load_rainy_morning_fixture()["rides"]
            return [
                {
                    "app": str(r["app"]),
                    "mode": str(r["mode"]),
                    "price_inr": int(r["price_inr"]),
                    "surge": bool(r["surge"]),
                    "pickup_min": int(r["pickup_min"]),
                    "trip_min": int(r["trip_min"]),
                    "price_source": "ocr",
                }
                for r in rides
            ]

        table = FareTableProvider()
        return [
            {
                "app": mode.title(),
                "mode": mode,
                "price_inr": est["price_inr"],
                "surge": est["surge"],
                "pickup_min": pickup,
                "trip_min": trip_min,
                "price_source": "table",
            }
            for mode, pickup, trip_min in (
                ("CAB", 6, minutes),
                ("AUTO", 5, max(10, round(minutes * 0.92))),
                ("BIKE_TAXI", 4, max(8, round(minutes * 0.68))),
            )
            for est in [table.estimate(mode, km, trip_min, raining, peak)]
        ]


class FareTableProvider:
    def _calc(
        self,
        cfg: dict[str, Any],
        km: float,
        minutes: int,
        raining: bool,
        peak: bool,
    ) -> tuple[int, bool, float]:
        base = float(cfg["base_inr"])
        extra_km = max(0.0, km - float(cfg["base_km"]))
        raw_price = base + extra_km * float(cfg["per_km_inr"]) + minutes * float(cfg["per_min_inr"])
        mult = 1.0
        if raining:
            mult *= float(cfg["rain_surge_multiplier"])
        if peak:
            mult *= float(cfg["peak_surge_multiplier"])
        return round(raw_price * mult), mult > 1.0, round(mult, 2)

    def estimate(
        self,
        mode: str,
        km: float,
        minutes: int,
        raining: bool,
        peak: bool,
    ) -> dict[str, Any]:
        fares = _load_fares()
        if mode == "BUS":
            for slab in fares["BUS_SLABS"]:
                if km <= float(slab["max_km"]):
                    return {
                        "price_inr": int(slab["fare_inr"]),
                        "surge": False,
                        "price_source": "table",
                    }
            return {"price_inr": 45, "surge": False, "price_source": "table"}

        price_inr, surge, _ = self._calc(fares[mode], km, minutes, raining, peak)
        return {
            "price_inr": price_inr,
            "surge": surge,
            "price_source": "table",
        }

    def estimate_all_apps(
        self,
        km: float,
        minutes: int,
        raining: bool,
        peak: bool,
    ) -> list[dict[str, Any]]:
        fares = _load_fares()
        apps: list[dict[str, Any]] = []
        for cfg in fares.get("APPS", []):
            mode = str(cfg["mode"])
            trip_min = (
                minutes
                if mode == "CAB"
                else max(8, round(minutes * 0.68))
                if mode == "BIKE_TAXI"
                else max(10, round(minutes * 0.92))
            )
            price_inr, surge, mult = self._calc(cfg, km, trip_min, raining, peak)
            apps.append(
                {
                    "app": str(cfg["app"]),
                    "product": str(cfg["product"]),
                    "mode": mode,
                    "price_inr": price_inr,
                    "pickup_min": int(cfg["pickup_min"]),
                    "trip_min": trip_min,
                    "surge": surge,
                    "surge_multiplier": mult,
                    "price_source": "table",
                }
            )
        return apps


class OcrProvider:
    def __init__(self, api_key: str, model: str) -> None:
        self._api_key = api_key
        self._model = model

    async def parse_screenshot(self, image_bytes: bytes, mime: str) -> list[dict[str, Any]]:
        global _logged_no_ocr_key
        if not self._api_key:
            if not _logged_no_ocr_key:
                logger.info("ocr provider=disabled (no ANTHROPIC_API_KEY)")
                _logged_no_ocr_key = True
            return []

        b64 = base64.standard_b64encode(image_bytes).decode("ascii")
        client = AsyncAnthropic(api_key=self._api_key, timeout=15.0)
        try:
            resp = await client.messages.create(
                model=self._model,
                max_tokens=400,
                temperature=0.0,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "image",
                                "source": {
                                    "type": "base64",
                                    "media_type": mime,  # type: ignore[typeddict-item]
                                    "data": b64,
                                },
                            },
                            {
                                "type": "text",
                                "text": (
                                    "Return ONLY a JSON array of ride quotes in this screenshot: "
                                    '[{"app":"Uber|Ola|Rapido","product":"...","price_inr":123,'
                                    '"pickup_min":5,"trip_min":35,"surge":false}]. No prose.'
                                ),
                            },
                        ],
                    }
                ],
            )
            text_blocks = [b.text for b in resp.content if getattr(b, "type", "") == "text"]
            raw_json = "\n".join(text_blocks).strip()
            raw_json = re.sub(r"^```(?:json)?|```$", "", raw_json, flags=re.MULTILINE).strip()
            items = json.loads(raw_json)
            if not isinstance(items, list):
                return []
            validated: list[dict[str, Any]] = []
            for item in items:
                parsed = OcrQuoteItem.model_validate(item)
                validated.append(
                    {
                        "app": parsed.app,
                        "mode": map_product_to_mode(parsed.product),
                        "price_inr": parsed.price_inr,
                        "pickup_min": parsed.pickup_min,
                        "trip_min": parsed.trip_min,
                        "surge": parsed.surge,
                        "price_source": "ocr",
                    }
                )
            return validated
        except (ValidationError, ValueError, Exception) as exc:
            logger.warning("OCR screenshot parsing failed: %s", exc)
            return []


def get_ride_provider(settings: Settings) -> MockRideProvider | FareTableProvider:
    global _logged_mock
    if settings.demo_mode:
        if not _logged_mock:
            logger.info("ride provider=mock")
            _logged_mock = True
        return MockRideProvider()
    return FareTableProvider()
