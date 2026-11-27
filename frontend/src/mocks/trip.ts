import type { HistoryItem, LateMessage, Rules, TravelOption, Trip, TripEvent } from "@/lib/types";

function istTodayIso(timeHhMm: string, dayOffset = 0): string {
  const now = new Date();
  const istParts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Kolkata",
  }).formatToParts(new Date(now.getTime() + dayOffset * 86400000));
  const year = istParts.find((p) => p.type === "year")?.value ?? "2026";
  const month = istParts.find((p) => p.type === "month")?.value ?? "11";
  const day = istParts.find((p) => p.type === "day")?.value ?? "27";
  return `${year}-${month}-${day}T${timeHhMm}:00+05:30`;
}

export const MOCK_OPTIONS: TravelOption[] = [
  {
    mode: "METRO",
    etaMin: 38,
    walkMin: 12,
    waitMin: 2,
    costInr: 45,
    reliability: 0.93,
    score: 0.0185,
    surge: false,
    priceSource: "gtfs",
    excludedReason: null,
  },
  {
    mode: "AUTO",
    etaMin: 47,
    walkMin: 0,
    waitMin: 5,
    costInr: 180,
    reliability: 0.55,
    score: 0.4939,
    surge: false,
    priceSource: "ocr",
    excludedReason: null,
  },
  {
    mode: "CAB",
    etaMin: 52,
    walkMin: 0,
    waitMin: 6,
    costInr: 320,
    reliability: 0.5,
    score: 0.785,
    surge: true,
    priceSource: "ocr",
    excludedReason: null,
  },
  {
    mode: "BUS",
    etaMin: 55,
    walkMin: 18,
    waitMin: 6,
    costInr: 30,
    reliability: 0.5,
    score: null,
    surge: false,
    priceSource: "table",
    excludedReason: "Walk over 15 min",
  },
  {
    mode: "BIKE_TAXI",
    etaMin: 35,
    walkMin: 0,
    waitMin: 4,
    costInr: 110,
    reliability: 0.6,
    score: null,
    surge: false,
    priceSource: "ocr",
    excludedReason: "Hidden: raining",
  },
];

export const MOCK_TODAY_EVENTS: TripEvent[] = [
  {
    id: "evt-dbms",
    title: "DBMS class",
    start: istTodayIso("10:00"),
    location: "Koramangala, Bengaluru",
    organizerEmail: "prof.rao@example.edu",
  },
  {
    id: "evt-lab",
    title: "Project lab",
    start: istTodayIso("14:00"),
    location: "Indiranagar, Bengaluru",
    organizerEmail: "lab.coord@example.edu",
  },
  {
    id: "evt-gym",
    title: "Gym",
    start: istTodayIso("18:30"),
    location: "HSR Layout, Bengaluru",
    organizerEmail: null,
  },
];

export const MOCK_TRIP: Trip = {
  tripId: "trip-demo-1",
  state: "ALERT_SCHEDULED",
  event: MOCK_TODAY_EVENTS[0],
  best: MOCK_OPTIONS[0],
  leaveAt: istTodayIso("09:05"),
  explanation:
    "It's raining and cabs are surging, so leave at 9:05 AM and take the metro. Your trip will take 38 min and cost ₹45.",
  reasonCodes: ["RAIN_SAFE", "SURGE_AVOIDED", "CHEAPEST", "FASTEST"],
  options: MOCK_OPTIONS,
  weather: {
    rainProb: 0.7,
    precipMmH: 2.1,
  },
  missing: [],
  updatedAt: istTodayIso("08:40"),
};

export const MOCK_RULES: Rules = {
  maxBudgetInr: 500,
  preferredModes: ["METRO"],
  avoidModes: [],
  bufferMin: 10,
  maxWalkMin: 15,
  rainAvoidTwoWheeler: true,
  voiceEnabled: true,
  homeLabel: "Kengeri",
};

export const MOCK_LATE_MESSAGE: LateMessage = {
  msgId: "msg-demo-1",
  tripId: "trip-demo-1",
  to: "prof.rao@example.edu",
  subject: "Running late for DBMS class",
  body: "Hi Prof. Rao, I'm running about 10 minutes late for DBMS class due to heavy rain. Sorry for the delay — on my way.",
  status: "PENDING_APPROVAL",
  minutesLate: 10,
};

export const MOCK_HISTORY: HistoryItem[] = [
  {
    ts: istTodayIso("08:40"),
    action: "trip.planned",
    detail: "DBMS class · Recommended Metro (leave 9:05 AM, 38 min, ₹45)",
  },
  {
    ts: istTodayIso("08:35"),
    action: "weather.checked",
    detail: "Koramangala forecast: 70% rain, 2.1 mm/h",
  },
  {
    ts: istTodayIso("08:32"),
    action: "ride.ocr",
    detail: "Updated Cab (₹320 surge) and Auto (₹180) from ride screenshot",
  },
  {
    ts: istTodayIso("18:05", -1),
    action: "trip.arrived",
    detail: "Gym · Arrived on time via Metro (34 min, ₹40)",
  },
  {
    ts: istTodayIso("17:20", -1),
    action: "alert.leave_now",
    detail: "Spoke leave-now alert for Gym via voice",
  },
  {
    ts: istTodayIso("09:50", -1),
    action: "message.sent",
    detail: "Approved & sent late notice to prof.rao@example.edu",
  },
];
