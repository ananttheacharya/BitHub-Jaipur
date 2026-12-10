// Time helpers for the timetable. Pure functions, no database.
// Rule for times written WITHOUT AM/PM (decided December 2026):
//   8:00 to 11:59 = AM, 12:xx = PM (noon), 1:00 to 7:59 = PM.
// A slot is CONFIRMED when AM/PM is written in the source, INFERRED when the rule was used,
// UNVALIDATED when it cannot be read (never counted, only reported).

export type SlotStatus = "CONFIRMED" | "INFERRED" | "UNVALIDATED";

export interface ParsedRange {
  start: string | null; // "HH:MM" 24h
  end: string | null;
  status: SlotStatus;
}

const PART = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i;

/** Hour of day (24h) for a clock hour (1..12) written with no AM/PM. Null if it cannot be 8am-7:59pm. */
export function ruleHour(h: number): number | null {
  if (h >= 8 && h <= 11) return h;
  if (h === 12) return 12;
  if (h >= 1 && h <= 7) return h + 12;
  return null;
}

export function toMinutes(hhmm: string): number {
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
}

export function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** "9:00–9:50", "2:00 PM - 2:50 PM", "11:00-12:00" -> start, end, status. */
export function parseTimeRange(raw: string): ParsedRange {
  const bad: ParsedRange = { start: null, end: null, status: "UNVALIDATED" };
  const parts = raw.trim().split(/\s*[–-]\s*/);
  if (parts.length !== 2) return bad;
  const mins: number[] = [];
  for (const p of parts) {
    const m = PART.exec(p.trim());
    if (!m) return bad;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (min > 59) return bad;
    let hour: number | null;
    if (m[3]) {
      if (h < 1 || h > 12) return bad;
      hour = (h % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0);
    } else {
      hour = ruleHour(h);
    }
    if (hour === null) return bad;
    mins.push(hour * 60 + min);
  }
  if (mins[1] <= mins[0]) return bad;
  const explicit = /AM|PM/i.test(raw);
  return {
    start: fromMinutes(mins[0]),
    end: fromMinutes(mins[1]),
    status: explicit ? "CONFIRMED" : "INFERRED",
  };
}

/** True when [aStart, aEnd) and [bStart, bEnd) share any minute. Back-to-back does NOT overlap. */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export const COLLEGE_START = "09:00";
export const COLLEGE_END = "19:00";
