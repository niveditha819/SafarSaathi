import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from mcp_servers.providers.mail_provider import OUTBOX


@pytest.fixture(autouse=True)
async def _reset_demo() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await client.post("/api/demo/reset")
    OUTBOX.clear()


async def test_golden_next_trip_and_camel_case_keys() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/trips/next")
        assert resp.status_code == 200
        data = resp.json()
        assert set(data.keys()) == {
            "tripId",
            "state",
            "event",
            "best",
            "leaveAt",
            "explanation",
            "reasonCodes",
            "options",
            "weather",
            "missing",
            "updatedAt",
        }
        assert data["best"]["mode"] == "METRO"
        assert data["best"]["etaMin"] == 38
        assert data["best"]["costInr"] == 45
        assert "T09:05:00+05:30" in data["leaveAt"]

        by_mode = {opt["mode"]: opt for opt in data["options"]}
        assert by_mode["BIKE_TAXI"]["excludedReason"] == "Hidden: raining"
        assert by_mode["BUS"]["excludedReason"] == "Walk over 15 min"


async def test_rules_change_recomputes_recommendation() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        rules_resp = await client.get("/api/rules")
        assert rules_resp.status_code == 200
        rules = rules_resp.json()
        rules["avoidModes"] = ["METRO"]
        put_resp = await client.put("/api/rules", json=rules)
        assert put_resp.status_code == 200

        refreshed = await client.get("/api/trips/next?refresh=true")
        assert refreshed.status_code == 200
        assert refreshed.json()["best"]["mode"] != "METRO"


async def test_late_approval_flow_and_double_approve_rejected() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        trip = (await client.get("/api/trips/next")).json()
        trip_id = trip["tripId"]

        late_resp = await client.post(f"/api/trips/{trip_id}/simulate-late")
        assert late_resp.status_code == 200
        msg = late_resp.json()
        assert msg["minutesLate"] == 10
        assert msg["status"] == "PENDING_APPROVAL"

        pending = (await client.get("/api/messages/pending")).json()
        assert pending["msgId"] == msg["msgId"]

        edited_body = "Hi Prof. Rao, stuck in rain, reaching in 10 min."
        patch_resp = await client.patch(f"/api/messages/{msg['msgId']}", json={"body": edited_body})
        assert patch_resp.status_code == 200
        assert patch_resp.json()["body"] == edited_body

        approve_resp = await client.post(f"/api/messages/{msg['msgId']}/approve")
        assert approve_resp.status_code == 200
        assert approve_resp.json()["status"] == "SENT"
        assert len(OUTBOX) == 1
        assert OUTBOX[0]["body"] == edited_body

        second_approve = await client.post(f"/api/messages/{msg['msgId']}/approve")
        assert second_approve.status_code == 409
        assert second_approve.json()["error"]["code"] == "INVALID_STATE"


async def test_cancel_message_sends_nothing_and_invalid_state_409() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        trip = (await client.get("/api/trips/next")).json()
        trip_id = trip["tripId"]

        msg = (await client.post(f"/api/trips/{trip_id}/simulate-late")).json()
        cancel_resp = await client.post(f"/api/messages/{msg['msgId']}/cancel")
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["status"] == "CANCELLED"
        assert len(OUTBOX) == 0

        arrived = await client.post(f"/api/trips/{trip_id}/arrived")
        assert arrived.status_code == 200
        bad_left = await client.post(f"/api/trips/{trip_id}/left")
        assert bad_left.status_code == 409
        assert bad_left.json()["error"]["code"] == "INVALID_STATE"


async def test_events_today_history_and_voice_endpoint() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        events = (await client.get("/api/events/today")).json()
        assert len(events) == 3
        trip = (await client.get("/api/trips/next")).json()
        voice = (await client.get(f"/api/voice/alert/{trip['tripId']}")).json()
        assert voice["audioUrl"] is None
        assert "Time to leave." in voice["text"]
        hi_voice = (await client.get(f"/api/voice/alert/{trip['tripId']}?lang=hi-IN")).json()
        assert hi_voice["lang"] == "hi-IN" and "मेट्रो" in hi_voice["text"]
        kn_voice = (await client.get(f"/api/voice/alert/{trip['tripId']}?lang=kn-IN")).json()
        assert kn_voice["lang"] == "kn-IN" and "ಮೆಟ್ರೋ" in kn_voice["text"]
        speak_res = (
            await client.post(
                "/api/voice/speak", json={"text": "Leave at 9:05 AM", "lang": "en-IN"}
            )
        ).json()
        assert speak_res["lang"] == "en-IN"
        hist = (await client.get("/api/history")).json()
        assert len(hist) >= 1
        links = (await client.get("/api/rides/links")).json()
        assert "uber" in links and "ola" in links and "rapido" in links
        app_quotes = (await client.get("/api/rides/quotes")).json()
        assert len(app_quotes) == 10
        assert {q["app"] for q in app_quotes} == {"Uber", "Ola", "Rapido"}


async def test_ask_different_destinations_produce_distinct_accurate_etas_and_fares() -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        wf = (
            await client.post("/api/trips/ask", json={"text": "how do i get to whitefield by 2 pm"})
        ).json()
        vj = (
            await client.post(
                "/api/trips/ask", json={"text": "how do i get to vijayanagar by 10:30 am"}
            )
        ).json()
        kia = (
            await client.post("/api/trips/ask", json={"text": "how do i get to airport by 4 pm"})
        ).json()

        assert wf["best"]["mode"] == "METRO"
        assert vj["best"]["mode"] == "METRO"
        assert wf["best"]["etaMin"] > vj["best"]["etaMin"] > 20
        assert wf["best"]["costInr"] > vj["best"]["costInr"]
        # Afternoon 2 PM trip should leave in afternoon (~12:xx), not 10:25 AM
        assert "T12:" in wf["leaveAt"]

        # Airport is far from Namma Metro so METRO is excluded due to walk limit
        kia_by_mode = {o["mode"]: o for o in kia["options"]}
        assert kia_by_mode["METRO"]["excludedReason"] is not None
        assert kia["best"]["mode"] != "METRO"
