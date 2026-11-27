import json
from datetime import date

import pytest
from fastmcp import Client

from app.services.approval import issue_token, reset_default_token_store
from mcp_servers.notify_server import clear_drafts
from mcp_servers.notify_server import mcp as notify_mcp
from mcp_servers.providers.gtfs import get_gtfs_index, parse_gtfs_seconds
from mcp_servers.providers.mail_provider import OUTBOX
from mcp_servers.providers.ride_provider import FareTableProvider, OcrProvider, extract_prices
from mcp_servers.ride_server import clear_ocr_cache
from mcp_servers.ride_server import mcp as ride_mcp
from mcp_servers.transit_server import mcp as transit_mcp


def _tool_dict(result: object) -> dict[str, object]:
    data = getattr(result, "data", None)
    if isinstance(data, dict):
        return data
    content = getattr(result, "content", [])
    if content:
        text = getattr(content[0], "text", "{}")
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    raise AssertionError(f"Unexpected MCP result: {result!r}")


def test_gtfs_fixture_departures_and_rollover() -> None:
    idx = get_gtfs_index()
    deps = idx.departures("STN_HOME", "STN_DEST", date(2026, 11, 27), 8 * 3600 + 40 * 60, n=3)
    assert deps[0]["depart"] == "08:44:00"
    assert deps[0]["arrive"] == "09:08:00"
    assert parse_gtfs_seconds("24:10:00") == 24 * 3600 + 600
    late_deps = idx.departures("STN_HOME", "STN_DEST", date(2026, 11, 27), 24 * 3600, n=2)
    assert late_deps[0]["depart"] == "24:10:00"


async def test_transit_and_ride_mcp_tools() -> None:
    clear_ocr_cache()
    async with Client(transit_mcp) as t_client:
        dep_res = _tool_dict(
            await t_client.call_tool(
                "next_departures",
                {
                    "from_station": "STN_HOME",
                    "to_station": "STN_DEST",
                    "after_iso": "2026-11-27T08:40:00+05:30",
                    "n": 3,
                },
            )
        )
        assert len(dep_res["departures"]) == 3  # type: ignore[arg-type]
        fare_res = _tool_dict(
            await t_client.call_tool(
                "metro_fare", {"from_station": "STN_HOME", "to_station": "STN_DEST"}
            )
        )
        assert fare_res["fare_inr"] == 45

    async with Client(ride_mcp) as r_client:
        quotes_res = _tool_dict(
            await r_client.call_tool(
                "get_quotes", {"km": 21.5, "minutes": 46, "raining": True, "peak": True}
            )
        )
        by_mode = {q["mode"]: q for q in quotes_res["quotes"]}  # type: ignore[index]
        assert by_mode["CAB"]["price_inr"] == 320
        assert by_mode["CAB"]["surge"] is True
        assert by_mode["AUTO"]["price_inr"] == 180
        assert by_mode["BIKE_TAXI"]["price_inr"] == 110


def test_extract_prices_and_fare_table_and_ocr_no_key() -> None:
    assert extract_prices("Uber Go ₹320, Auto ₹ 180, Bike Rs. 110, XL INR 450") == [
        320,
        180,
        110,
        450,
    ]
    est = FareTableProvider().estimate("CAB", 10.0, 30, raining=True, peak=True)
    assert est["surge"] is True
    assert est["price_source"] == "table"


async def test_ocr_without_key_returns_empty() -> None:
    ocr = OcrProvider(api_key="", model="claude-sonnet-4-5")
    assert await ocr.parse_screenshot(b"fake-png", "image/png") == []


@pytest.mark.parametrize("bad_case", ["missing", "invalid", "reused", "edited", "expired"])
async def test_notify_approval_safety_gate(bad_case: str) -> None:
    reset_default_token_store()
    clear_drafts()
    OUTBOX.clear()

    async with Client(notify_mcp) as client:
        draft = _tool_dict(
            await client.call_tool(
                "draft_email",
                {
                    "to": "prof.rao@example.edu",
                    "subject": "Running late",
                    "body": "Running 10 min late.",
                    "msg_id": "msg-1",
                    "user_id": "demo-user",
                },
            )
        )
        draft_id = str(draft["draft_id"])
        token = issue_token(draft_id, "demo-user", "Running 10 min late.")

        if bad_case == "missing":
            res = _tool_dict(
                await client.call_tool("send_email", {"draft_id": draft_id, "approval_token": None})
            )
            assert res["error"] == "APPROVAL_REQUIRED"
        elif bad_case == "invalid":
            res = _tool_dict(
                await client.call_tool(
                    "send_email", {"draft_id": draft_id, "approval_token": "bogus.9999999999"}
                )
            )
            assert res["error"] == "APPROVAL_REQUIRED"
        elif bad_case == "expired":
            expired_tok = issue_token(draft_id, "demo-user", "Running 10 min late.", ttl=-10)
            res = _tool_dict(
                await client.call_tool(
                    "send_email", {"draft_id": draft_id, "approval_token": expired_tok}
                )
            )
            assert res["error"] == "APPROVAL_REQUIRED"
        elif bad_case == "edited":
            await client.call_tool(
                "draft_email",
                {
                    "to": "prof.rao@example.edu",
                    "subject": "Running late",
                    "body": "Changed text!",
                    "msg_id": "msg-1",
                    "user_id": "demo-user",
                },
            )
            res = _tool_dict(
                await client.call_tool(
                    "send_email", {"draft_id": draft_id, "approval_token": token}
                )
            )
            assert res["error"] == "APPROVAL_REQUIRED"
        elif bad_case == "reused":
            first = _tool_dict(
                await client.call_tool(
                    "send_email", {"draft_id": draft_id, "approval_token": token}
                )
            )
            assert first["status"] == "SENT"
            second = _tool_dict(
                await client.call_tool(
                    "send_email", {"draft_id": draft_id, "approval_token": token}
                )
            )
            assert second["error"] == "APPROVAL_REQUIRED"
            assert len(OUTBOX) == 1
