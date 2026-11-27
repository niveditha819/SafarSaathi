import type { Mode, PriceSource, ReasonCode } from "./types";

const IST_TIMEZONE = "Asia/Kolkata";

export function formatTime(iso: string): string {
  const date = new Date(iso);
  const formatted = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: IST_TIMEZONE,
  }).format(date);
  return formatted.replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
}

export function formatTimeParts(iso: string): { clock: string; meridiem: string } {
  const full = formatTime(iso);
  const parts = full.split(" ");
  return {
    clock: parts[0] ?? full,
    meridiem: parts[1] ?? "",
  };
}

export function formatInr(amount: number): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `₹${formatted}`;
}

export function formatMinutes(minutes: number): string {
  return `${Math.round(minutes)} min`;
}

export function minutesUntil(iso: string, now: Date = new Date()): number {
  const target = new Date(iso).getTime();
  return Math.round((target - now.getTime()) / 60000);
}

export function formatIstDateLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: IST_TIMEZONE,
  })
    .format(new Date(iso))
    .toUpperCase();
}

export function formatIstDayGroup(iso: string, now: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: IST_TIMEZONE,
  });
  const targetDay = fmt.format(new Date(iso));
  const todayDay = fmt.format(now);
  const yesterday = new Date(now.getTime() - 86400000);
  const yesterdayDay = fmt.format(yesterday);
  if (targetDay === todayDay) return "Today";
  if (targetDay === yesterdayDay) return "Yesterday";
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: IST_TIMEZONE,
  }).format(new Date(iso));
}

const MODE_LABELS: Record<Mode, string> = {
  METRO: "Metro",
  BUS: "Bus",
  CAB: "Cab",
  AUTO: "Auto",
  BIKE_TAXI: "Bike taxi",
};

export function modeLabel(mode: Mode): string {
  return MODE_LABELS[mode];
}

const PRICE_SOURCE_LABELS: Record<PriceSource, string> = {
  ocr: "Live price",
  table: "Estimated",
  gtfs: "Timetable",
  fixture: "Estimated",
};

export function priceSourceLabel(source: PriceSource): string {
  return PRICE_SOURCE_LABELS[source];
}

const REASON_TEXT: Record<ReasonCode, string> = {
  FASTEST: "Fastest available option after weather and walk filters.",
  CHEAPEST: "Lowest cost among feasible options.",
  RAIN_SAFE: "Keeps rain exposure low during wet weather.",
  SURGE_AVOIDED: "Avoids surge pricing on ride-hailing apps.",
  MOST_RELIABLE: "Highest on-time reliability for this time window.",
  OVER_BUDGET: "All options exceeded your budget cap, so the cheapest was chosen.",
  PREFERRED_MODE: "Matches one of your preferred travel modes.",
};

export function reasonText(code: ReasonCode): string {
  return REASON_TEXT[code];
}
