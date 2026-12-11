// Free-room and room-day calculations. Pure functions: give them rows, get answers.
// Honest-data rule: the output says "no scheduled class", never "empty" or "vacant".
import { COLLEGE_END, COLLEGE_START, fromMinutes, overlaps, toMinutes } from "./time";
import { resolveDay, type CalendarRow } from "./calendar";
import type { DayKind, DayName, Entry, RoomInfo, RoomOverride } from "./types";

export interface Counted extends Entry { start: string; end: string }

/** Entries that can be counted (CONFIRMED or INFERRED) for one term, and how many were left out. */
export function countable(entries: Entry[], termId: string) {
  const inTerm = entries.filter((e) => e.termId === termId);
  const counted = inTerm.filter((e): e is Counted => e.status !== "UNVALIDATED" && e.start !== null && e.end !== null);
  return { counted, excluded: inTerm.length - counted.length };
}

export interface FreeRoomsInput {
  termId: string;
  termName: string;
  timetableUpdatedAt: string;
  entries: Entry[];
  rooms: RoomInfo[];
  calendar: CalendarRow[];
  overrides?: RoomOverride[];
  date: string;           // "YYYY-MM-DD" (college local time)
  time: string;           // "HH:MM"
  minutes: number;
}

export interface FreeRoomsResult {
  at: string;
  day: DayName;
  dayKind: DayKind;
  label: string | null;
  warning: string | null;
  calendarKnown: boolean;
  term: string;
  timetableUpdatedAt: string;
  basis: { countedSlots: number; excludedUnvalidatedSlots: number };
  rooms: Array<RoomInfo & { freeUntil: string | null }>;
}

function blockedWindows(roomId: string, date: string, overrides: RoomOverride[]) {
  return overrides.filter((o) => o.classroomId === roomId && o.date === date)
    .map((o) => ({ start: toMinutes(o.start), end: toMinutes(o.end) }));
}

/** Rooms with no scheduled class during [time, time + minutes). Back-to-back classes do not clash. */
export function freeRooms(inp: FreeRoomsInput): FreeRoomsResult {
  const d = resolveDay(inp.date, inp.calendar);
  const { counted, excluded } = countable(inp.entries, inp.termId);
  const base = {
    at: `${inp.date}T${inp.time}:00+05:30`,
    day: d.day, dayKind: d.dayKind, label: d.label, calendarKnown: d.calendarKnown,
    term: inp.termName, timetableUpdatedAt: inp.timetableUpdatedAt,
    basis: { countedSlots: counted.length, excludedUnvalidatedSlots: excluded },
  };
  const w0 = toMinutes(inp.time);
  const w1 = w0 + inp.minutes;
  if (w0 < toMinutes(COLLEGE_START) || w0 >= toMinutes(COLLEGE_END)) {
    return { ...base, warning: `Outside college hours (${COLLEGE_START} to ${COLLEGE_END}).`, rooms: [] };
  }
  const todays = d.classesRun ? counted.filter((e) => e.day === d.day) : [];
  const out: FreeRoomsResult["rooms"] = [];
  for (const room of inp.rooms) {
    const mine = todays.filter((e) => e.roomIds.includes(room.classroomId))
      .map((e) => ({ start: toMinutes(e.start), end: toMinutes(e.end) }));
    const blocks = blockedWindows(room.classroomId, inp.date, inp.overrides ?? []);
    const all = [...mine, ...blocks];
    if (all.some((b) => overlaps(b.start, b.end, w0, w1))) continue;
    const later = all.map((b) => b.start).filter((s) => s >= w1).sort((a, b) => a - b);
    out.push({ ...room, freeUntil: later.length ? fromMinutes(later[0]) : null });
  }
  return { ...base, warning: d.warning, rooms: out };
}

export interface RoomDayInput {
  termId: string;
  entries: Entry[];
  calendar: CalendarRow[];
  overrides?: RoomOverride[];
  classroomId: string;
  date: string;
}

export interface RoomDayResult {
  classroomId: string;
  date: string;
  dayKind: DayKind;
  label: string | null;
  classes: Array<{ start: string; end: string; subject: string; course: string; semester: number | null;
    section: string | null; facultyCodes: string[]; status: "CONFIRMED" | "INFERRED" }>;
  gaps: Array<{ start: string; end: string }>;
}

/** All classes in one room on one date, plus the stretches of 09:00 to 19:00 with no scheduled class. */
export function roomDay(inp: RoomDayInput): RoomDayResult {
  const d = resolveDay(inp.date, inp.calendar);
  const { counted } = countable(inp.entries, inp.termId);
  const todays = d.classesRun
    ? counted.filter((e) => e.day === d.day && e.roomIds.includes(inp.classroomId))
    : [];
  const classes = todays
    .map((e) => ({ start: e.start, end: e.end, subject: e.subject, course: e.course, semester: e.semester,
      section: e.section, facultyCodes: e.facultyCodes, status: e.status as "CONFIRMED" | "INFERRED" }))
    .sort((a, b) => a.start.localeCompare(b.start));
  const busy = [
    ...classes.map((c) => ({ start: toMinutes(c.start), end: toMinutes(c.end) })),
    ...(inp.overrides ?? []).filter((o) => o.classroomId === inp.classroomId && o.date === inp.date)
      .map((o) => ({ start: toMinutes(o.start), end: toMinutes(o.end) })),
  ].sort((a, b) => a.start - b.start);
  const gaps: RoomDayResult["gaps"] = [];
  let cur = toMinutes(COLLEGE_START);
  const close = toMinutes(COLLEGE_END);
  for (const b of busy) {
    if (b.start > cur) gaps.push({ start: fromMinutes(cur), end: fromMinutes(Math.min(b.start, close)) });
    cur = Math.max(cur, b.end);
  }
  if (cur < close) gaps.push({ start: fromMinutes(cur), end: COLLEGE_END });
  return { classroomId: inp.classroomId, date: inp.date, dayKind: d.dayKind, label: d.label, classes, gaps };
}

export interface GridInput {
  termId: string;
  termName: string;
  timetableUpdatedAt: string;
  entries: Entry[];
  rooms: RoomInfo[];
  calendar: CalendarRow[];
  overrides?: RoomOverride[];
  date: string;
}

/** One row per room, one cell per hour from 09:00 to 19:00. A cell is "class" if any class touches that hour. */
export function roomGrid(inp: GridInput) {
  const d = resolveDay(inp.date, inp.calendar);
  const { counted } = countable(inp.entries, inp.termId);
  const todays = d.classesRun ? counted.filter((e) => e.day === d.day) : [];
  const first = toMinutes(COLLEGE_START) / 60;
  const last = toMinutes(COLLEGE_END) / 60;
  const hours: number[] = [];
  for (let h = first; h < last; h++) hours.push(h);
  const slots = hours.map((h) => ({ start: fromMinutes(h * 60), end: fromMinutes((h + 1) * 60) }));
  const blocks = (inp.overrides ?? []).filter((o) => o.date === inp.date);
  return {
    date: inp.date, day: d.day, dayKind: d.dayKind, label: d.label,
    term: inp.termName, timetableUpdatedAt: inp.timetableUpdatedAt, slots,
    rooms: inp.rooms.map((room) => ({
      classroomId: room.classroomId,
      displayName: room.displayName,
      cells: hours.map((h) => {
        const hit = todays.find((e) => e.roomIds.includes(room.classroomId)
          && overlaps(toMinutes(e.start), toMinutes(e.end), h * 60, (h + 1) * 60));
        if (hit) return { state: "class" as const, subject: hit.subject };
        const blk = blocks.find((o) => o.classroomId === room.classroomId
          && overlaps(toMinutes(o.start), toMinutes(o.end), h * 60, (h + 1) * 60));
        if (blk) return { state: "class" as const, subject: blk.reason ?? "Room not available" };
        return { state: "no_class" as const, subject: null };
      }),
    })),
  };
}
