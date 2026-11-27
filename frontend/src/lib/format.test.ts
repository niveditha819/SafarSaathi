import { describe, expect, it } from "vitest";
import {
  formatInr,
  formatMinutes,
  formatTime,
  minutesUntil,
  modeLabel,
  priceSourceLabel,
  reasonText,
} from "./format";

describe("format utilities", () => {
  it("formats IST times in 12-hour uppercase AM/PM without leading zero", () => {
    expect(formatTime("2026-11-27T09:05:00+05:30")).toBe("9:05 AM");
    expect(formatTime("2026-11-27T14:30:00+05:30")).toBe("2:30 PM");
    expect(formatTime("2026-11-27T03:35:00Z")).toBe("9:05 AM");
  });

  it("formats INR with Indian grouping and no decimals", () => {
    expect(formatInr(45)).toBe("₹45");
    expect(formatInr(1200)).toBe("₹1,200");
    expect(formatInr(123456)).toBe("₹1,23,456");
  });

  it("formats minutes", () => {
    expect(formatMinutes(38)).toBe("38 min");
    expect(formatMinutes(38.4)).toBe("38 min");
  });

  it("computes minutesUntil relative to a reference time", () => {
    const now = new Date("2026-11-27T08:40:00+05:30");
    expect(minutesUntil("2026-11-27T09:05:00+05:30", now)).toBe(25);
    expect(minutesUntil("2026-11-27T08:35:00+05:30", now)).toBe(-5);
  });

  it("returns readable mode labels, price source labels, and reason descriptions", () => {
    expect(modeLabel("METRO")).toBe("Metro");
    expect(modeLabel("BIKE_TAXI")).toBe("Bike taxi");
    expect(priceSourceLabel("ocr")).toBe("Live price");
    expect(priceSourceLabel("gtfs")).toBe("Timetable");
    expect(priceSourceLabel("table")).toBe("Estimated");
    expect(reasonText("RAIN_SAFE")).toMatch(/rain/i);
    expect(reasonText("SURGE_AVOIDED")).toMatch(/surge/i);
  });
});
