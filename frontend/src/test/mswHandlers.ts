import { http, HttpResponse } from "msw";
import {
  MOCK_HISTORY,
  MOCK_LATE_MESSAGE,
  MOCK_OPTIONS,
  MOCK_RULES,
  MOCK_TODAY_EVENTS,
  MOCK_TRIP,
} from "@/mocks/trip";
import type { ActiveAlert, LateMessage, Rules } from "@/lib/types";

let currentRules: Rules = { ...MOCK_RULES };
let currentPending: LateMessage | null = null;
let currentAlert: ActiveAlert | null = null;

export function resetMswState(): void {
  currentRules = { ...MOCK_RULES };
  currentPending = null;
  currentAlert = null;
}

export function setMswPending(msg: LateMessage | null): void {
  currentPending = msg;
}

export function setMswAlert(alert: ActiveAlert | null): void {
  currentAlert = alert;
}

export const handlers = [
  http.get("/api/health", () =>
    HttpResponse.json({
      status: "ok",
      demoMode: true,
      providers: { route: "mock", weather: "mock", transit: "mock", ride: "mock", mail: "mock" },
    }),
  ),
  http.get("/api/trips/next", () => HttpResponse.json(MOCK_TRIP)),
  http.get("/api/events/today", () => HttpResponse.json(MOCK_TODAY_EVENTS)),
  http.post("/api/trips/ask", async ({ request }) => {
    const body = (await request.json()) as { text: string };
    return HttpResponse.json({
      ...MOCK_TRIP,
      tripId: "trip-ask-1",
      event: { ...MOCK_TRIP.event, title: `Trip to ${body.text}` },
    });
  }),
  http.post("/api/trips/:id/left", () =>
    HttpResponse.json({ ...MOCK_TRIP, state: "EN_ROUTE" }),
  ),
  http.post("/api/trips/:id/simulate-late", () => {
    currentPending = { ...MOCK_LATE_MESSAGE };
    currentAlert = { type: "LATE", tripId: MOCK_TRIP.tripId, firedAt: MOCK_TRIP.updatedAt };
    return HttpResponse.json(currentPending);
  }),
  http.get("/api/rules", () => HttpResponse.json(currentRules)),
  http.put("/api/rules", async ({ request }) => {
    currentRules = (await request.json()) as Rules;
    return HttpResponse.json(currentRules);
  }),
  http.get("/api/messages/pending", () => HttpResponse.json(currentPending)),
  http.patch("/api/messages/:id", async ({ request }) => {
    const { body } = (await request.json()) as { body: string };
    currentPending = { ...(currentPending ?? MOCK_LATE_MESSAGE), body };
    return HttpResponse.json(currentPending);
  }),
  http.post("/api/messages/:id/approve", () => {
    const sent = { ...(currentPending ?? MOCK_LATE_MESSAGE), status: "SENT" as const };
    currentPending = null;
    currentAlert = null;
    return HttpResponse.json(sent);
  }),
  http.post("/api/messages/:id/cancel", () => {
    const cancelled = { ...(currentPending ?? MOCK_LATE_MESSAGE), status: "CANCELLED" as const };
    currentPending = null;
    currentAlert = null;
    return HttpResponse.json(cancelled);
  }),
  http.get("/api/history", () => HttpResponse.json(MOCK_HISTORY)),
  http.post("/api/rides/screenshot", () => HttpResponse.json(MOCK_OPTIONS)),
  http.get("/api/rides/links", () =>
    HttpResponse.json({
      uber: { label: "opens app", url: "https://m.uber.com/ul/" },
      ola: { label: "opens app", url: "https://book.olacabs.com/" },
      rapido: { label: "opens app", url: "https://www.rapido.bike/" },
    }),
  ),
  http.get("/api/rides/quotes", () =>
    HttpResponse.json([
      {
        app: "Uber",
        product: "Uber Go",
        mode: "CAB",
        priceInr: 320,
        pickupMin: 6,
        tripMin: 46,
        surge: true,
        surgeMultiplier: 1.62,
        priceSource: "ocr",
        url: "https://m.uber.com/ul/",
      },
      {
        app: "Ola",
        product: "Ola Auto",
        mode: "AUTO",
        priceInr: 180,
        pickupMin: 5,
        tripMin: 42,
        surge: false,
        surgeMultiplier: 1.16,
        priceSource: "ocr",
        url: "https://book.olacabs.com/",
      },
      {
        app: "Rapido",
        product: "Rapido Bike",
        mode: "BIKE_TAXI",
        priceInr: 110,
        pickupMin: 4,
        tripMin: 31,
        surge: false,
        surgeMultiplier: 1.16,
        priceSource: "ocr",
        url: "https://www.rapido.bike/",
      },
    ]),
  ),
  http.get("/api/voice/alert/:id", () =>
    HttpResponse.json({ audioUrl: null, text: `Time to leave. ${MOCK_TRIP.explanation}` }),
  ),
  http.get("/api/alerts/active", () => HttpResponse.json(currentAlert)),
  http.post("/api/alerts/:id/snooze", () => {
    currentAlert = null;
    return HttpResponse.json(MOCK_TRIP);
  }),
  http.post("/api/demo/fast-forward", () => {
    currentAlert = { type: "LEAVE_NOW", tripId: MOCK_TRIP.tripId, firedAt: MOCK_TRIP.updatedAt };
    return HttpResponse.json({ now: MOCK_TRIP.leaveAt });
  }),
  http.post("/api/demo/reset", () => {
    resetMswState();
    return HttpResponse.json({ ok: true });
  }),
];
