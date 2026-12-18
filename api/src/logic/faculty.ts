// Faculty status. PRIVACY: a teacher appears only if verified AND consent = granted, and a student
// sees only what the teacher's chosen visibility allows. Wording is "No class scheduled", never "free".
import { COLLEGE_END, COLLEGE_START, toMinutes } from "./time";
import { collegeClock } from "./clock";
import { resolveDay, type CalendarRow } from "./calendar";
import { countable } from "./rooms";
import type { Entry } from "./types";

export type Visibility = "status_only" | "status_and_room" | "full_timetable";
export type FacultyState = "in_class" | "away" | "no_class" | "outside_hours";

export interface FacultyPerson {
  facultyCode: string;
  name: string;                 // verified full name
  department: string | null;
  verified: boolean;            // linked to a verified faculty account
}
export interface Consent { status: "none" | "granted" | "revoked"; visibility: Visibility | null }
export interface Away { fromAt: string; untilAt: string; note: string | null }

export interface FacultyInput {
  person: FacultyPerson;
  consent: Consent | null;
  away: Away[];
  termId: string;
  entries: Entry[];
  calendar: CalendarRow[];
  date: string;
  time: string;
}

export type FacultyStatusOut =
  | { facultyCode: string; name: string; department: string | null; at: string; state: FacultyState;
      label: string; visibility: "status_only" }
  | { facultyCode: string; name: string; department: string | null; at: string; state: FacultyState;
      label: string; visibility: "status_and_room"; room: string | null; until: string | null }
  | { facultyCode: string; name: string; department: string | null; at: string; state: FacultyState;
      label: string; visibility: "full_timetable"; room: string | null; until: string | null;
      today: Array<{ start: string; end: string; subject: string; room: string | null; course: string;
        semester: number | null; section: string | null }> };

/** 15:00 -> "3 pm", 15:30 -> "3:30 pm" */
export function clock12(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  const m = hhmm.slice(3, 5);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === "00" ? `${h12} ${suffix}` : `${h12}:${m} ${suffix}`;
}

export function facultyStatus(inp: FacultyInput): FacultyStatusOut | null {
  const { person, consent } = inp;
  // 1. Not shown at all unless verified AND opted in AND a visibility was chosen.
  if (!person.verified || !consent || consent.status !== "granted" || consent.visibility === null) return null;
  const visibility = consent.visibility;
  const at = `${inp.date}T${inp.time}:00+05:30`;
  const nowMs = Date.parse(at);
  const t = toMinutes(inp.time);
  const d = resolveDay(inp.date, inp.calendar);
  const head = { facultyCode: person.facultyCode, name: person.name, department: person.department, at };

  const { counted } = countable(inp.entries, inp.termId);
  const codeKey = person.facultyCode.trim().toUpperCase();
  const mine = d.classesRun
    ? counted.filter((e) => e.day === d.day && e.facultyCodes.some((c) => c.trim().toUpperCase() === codeKey))
        .sort((a, b) => a.start.localeCompare(b.start))
    : [];
  const roomOf = (e: Entry) => e.roomIds[0] ?? (e.venueRaw || null);

  let state: FacultyState;
  let label: string;
  let room: string | null = null;
  let until: string | null = null;

  const away = inp.away.find((a) => Date.parse(a.fromAt) <= nowMs && nowMs < Date.parse(a.untilAt));
  const current = mine.find((e) => toMinutes(e.start) <= t && t < toMinutes(e.end));
  const inHours = t >= toMinutes(COLLEGE_START) && t < toMinutes(COLLEGE_END) && d.weekday !== "Sunday";

  if (away) {
    // the teacher's own note beats the timetable (convert UTC ISO -> IST via collegeClock)
    state = "away";
    const untilClock = collegeClock(new Date(away.untilAt));
    if (untilClock.date === inp.date) {
      until = untilClock.time;
      label = `Away · until ${clock12(until)}`;
    } else {
      label = `Away · until ${untilClock.date}`;
    }
  } else if (!inHours) {
    state = "outside_hours";
    label = "Outside college hours";
  } else if (current) {
    state = "in_class";
    room = roomOf(current);
    until = current.end;
    label = visibility === "status_only"
      ? "In class"
      : `In class${room ? ` · ${room}` : ""} · till ${current.end}`;
  } else {
    state = "no_class";
    label = d.classesRun ? "No class scheduled" : `No class scheduled${d.label ? ` · ${d.label}` : ""}`;
  }

  if (visibility === "status_only") return { ...head, state, label, visibility };
  if (visibility === "status_and_room") return { ...head, state, label, visibility, room, until };
  return {
    ...head, state, label, visibility, room, until,
    today: mine.map((e) => ({ start: e.start, end: e.end, subject: e.subject, room: roomOf(e),
      course: e.course, semester: e.semester, section: e.section })),
  };
}

/** The list endpoint: only teachers who pass the privacy check, optionally filtered by name/code/department. */
export function facultyList(people: Array<Omit<FacultyInput, "date" | "time" | "termId" | "entries" | "calendar">>,
  shared: Pick<FacultyInput, "date" | "time" | "termId" | "entries" | "calendar">,
  filter: { q?: string; dept?: string } = {}): FacultyStatusOut[] {
  const q = filter.q?.trim().toLowerCase();
  const dept = filter.dept?.trim().toLowerCase();
  const out: FacultyStatusOut[] = [];
  for (const p of people) {
    const s = facultyStatus({ ...p, ...shared });
    if (!s) continue;
    if (q && !(s.name.toLowerCase().includes(q) || s.facultyCode.toLowerCase().includes(q))) continue;
    if (dept && (s.department ?? "").toLowerCase() !== dept) continue;
    out.push(s);
  }
  return out;
}
