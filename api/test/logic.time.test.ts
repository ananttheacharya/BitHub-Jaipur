import { describe, it, expect } from "vitest";
import { parseTimeRange, overlaps, toMinutes } from "../src/logic/time";

describe("parseTimeRange", () => {
  it("no AM/PM: 9:00-9:50 is morning, INFERRED", () => {
    expect(parseTimeRange("9:00–9:50")).toEqual({ start: "09:00", end: "09:50", status: "INFERRED" });
  });
  it("no AM/PM: 1:00-1:50 is afternoon", () => {
    expect(parseTimeRange("1:00-1:50")).toEqual({ start: "13:00", end: "13:50", status: "INFERRED" });
  });
  it("no AM/PM: 11:00-12:00 crosses noon", () => {
    expect(parseTimeRange("11:00-12:00")).toEqual({ start: "11:00", end: "12:00", status: "INFERRED" });
  });
  it("no AM/PM: 12:00-12:50 is noon", () => {
    expect(parseTimeRange("12:00-12:50")).toEqual({ start: "12:00", end: "12:50", status: "INFERRED" });
  });
  it("no AM/PM: 7:00-7:50 is evening", () => {
    expect(parseTimeRange("7:00-7:50")).toEqual({ start: "19:00", end: "19:50", status: "INFERRED" });
  });
  it("explicit AM/PM is CONFIRMED", () => {
    expect(parseTimeRange("2:00 PM - 2:50 PM")).toEqual({ start: "14:00", end: "14:50", status: "CONFIRMED" });
    expect(parseTimeRange("12:00 AM-12:30 AM").status).toBe("CONFIRMED");
  });
  it("unreadable text is UNVALIDATED", () => {
    for (const bad of ["", "lunch", "9:00", "9:00-8:00", "9:61-10:00", "13:00-14:00", "0:30-1:30"]) {
      expect(parseTimeRange(bad).status, bad).toBe("UNVALIDATED");
    }
  });
});

describe("overlaps", () => {
  it("back-to-back does not overlap", () => {
    expect(overlaps(toMinutes("09:00"), toMinutes("09:50"), toMinutes("09:50"), toMinutes("10:40"))).toBe(false);
  });
  it("one minute of sharing overlaps", () => {
    expect(overlaps(toMinutes("09:00"), toMinutes("09:51"), toMinutes("09:50"), toMinutes("10:40"))).toBe(true);
  });
});
