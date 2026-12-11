import { describe, it, expect } from "vitest";
import { parseCalendarCsv } from "../src/import/calendar";

const H = "date,kind,label,follows_day\n";
const msgs = (t: string) => parseCalendarCsv(t).problems.map((p) => `${p.line}: ${p.message}`);

describe("calendar.csv", () => {
  it("accepts holidays, exam days, events and swapped days", () => {
    const r = parseCalendarCsv(H + [
      "2026-12-25,holiday,Christmas,",
      "2026-12-14,exam,End semester exams,",
      "2026-12-20,event,Tech fest,",
      "2026-12-12,teaching,Saturday follows Wednesday,Wednesday",
      "2026-12-30,no_class,Winter break,",
    ].join("\n"));
    expect(r.problems).toEqual([]);
    expect(r.rows).toHaveLength(5);
    expect(r.rows[3]).toEqual({ date: "2026-12-12", kind: "teaching", label: "Saturday follows Wednesday", followsDay: "Wednesday" });
    expect(r.rows[0]).toEqual({ date: "2026-12-25", kind: "holiday", label: "Christmas", followsDay: null });
  });
  it("works with Windows line endings and a blank last line", () => {
    expect(parseCalendarCsv("date,kind,label,follows_day\r\n2026-12-25,holiday,Christmas,\r\n\r\n").rows).toHaveLength(1);
  });
  it("reports a missing column", () => {
    expect(msgs("date,kind,label\n2026-12-25,holiday,X")).toEqual(["1: missing column(s): follows_day"]);
  });
  it("reports every problem with its line number, not just the first", () => {
    expect(msgs(H + [
      "2026-02-30,holiday,Impossible date,",   // 2
      "25-12-2026,holiday,Wrong format,",      // 3
      "2026-12-25,holliday,Typo,",             // 4
      "2026-12-26,holiday,,",                  // 5 no label
      "2026-12-27,exam,Exams,Monday",          // 6 follows on a non-teaching day
      "2026-12-28,teaching,Swap,Funday",       // 7 bad weekday name
      "2026-12-09,teaching,Same day,Wednesday",// 8 2026-12-09 is a Wednesday
      "2026-12-29,teaching,,",                 // 9 pointless row
    ].join("\n"))).toEqual([
      '2: "2026-02-30" is not a real date (use YYYY-MM-DD)',
      '3: "25-12-2026" is not a real date (use YYYY-MM-DD)',
      '4: kind "holliday" must be one of: teaching, holiday, exam, no_class, event',
      "5: holiday needs a label (for example the holiday name)",
      "6: follows_day only makes sense for a teaching day, not exam",
      '7: follows_day "Funday" must be a weekday name like Wednesday',
      "8: 2026-12-09 is already a Wednesday; follows_day Wednesday changes nothing",
      "9: a plain teaching day needs no row; remove it, or add follows_day for a swapped day",
    ]);
  });
  it("rejects a date that appears twice", () => {
    expect(msgs(H + "2026-12-25,holiday,A,\n2026-12-25,holiday,B,")).toEqual(["3: 2026-12-25 appears twice (first on line 2)"]);
  });
  it("good rows survive next to bad ones", () => {
    const r = parseCalendarCsv(H + "2026-12-25,holiday,Christmas,\nbad,holiday,X,");
    expect(r.rows).toHaveLength(1);
    expect(r.problems).toHaveLength(1);
  });
});
