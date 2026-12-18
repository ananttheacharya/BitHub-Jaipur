// M3 Classroom finder: request and response contracts (zod).
// Source of truth for /v2/rooms*, /v2/timetable* and /v2/calendar.
// Example responses live in api/test/fixtures/rooms/ and are checked against these schemas.
// Changing anything here needs the frontend owner (Harshita) to agree in the PR.
import { z } from "zod";

// ---------- shared building blocks ----------

/** "HH:MM", 24 hour, Asia/Kolkata. Timetable times are local by definition. */
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** "YYYY-MM-DD" */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** ISO 8601 with an offset, e.g. 2026-12-08T15:15:00+05:30 */
export const isoDateTime = z.string().datetime({ offset: true });

export const dayName = z.enum([
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
]);
export const timetableSemester = z.number().int().min(1).max(12).nullable();

/** teaching = normal day. Anything else comes from calendar_days. */
export const dayKind = z.enum(["teaching", "holiday", "exam", "no_class", "event"]);

/**
 * How sure we are about a time slot.
 *  CONFIRMED  : AM/PM was written in the source
 *  INFERRED   : no AM/PM, filled by the 8-11:59 AM / 12-7:59 PM rule
 *  UNVALIDATED: could not be read; never counted, only reported
 */
export const slotStatus = z.enum(["CONFIRMED", "INFERRED", "UNVALIDATED"]);

export const venueType = z.enum([
  "CLASSROOM", "COMPUTER_LAB", "SPECIALIZED_LAB", "WORKSHOP", "DRAWING_HALL",
  "SEMINAR_HALL", "SPORTS_OUTDOOR", "NON_PHYSICAL", "COMPOSITE_OTHER",
]);

export const room = z.object({
  classroomId: z.string(),               // "CR-03"
  displayName: z.string(),               // "Classroom 03"
  building: z.string().nullable(),
  floor: z.string().nullable(),
  capacity: z.number().int().positive().nullable(),
});
export type Room = z.infer<typeof room>;

/** Facts every availability answer must carry (honest data rule). */
const availabilityBasis = z.object({
  term: z.string(),                       // "Odd semester 2026"
  timetableUpdatedAt: isoDateTime,        // shown in the UI footer
  basis: z.object({
    countedSlots: z.number().int().nonnegative(),
    excludedUnvalidatedSlots: z.number().int().nonnegative(),
  }),
});

// ---------- GET /v2/rooms ----------
export const roomsResponse = z.object({
  rooms: z.array(room.extend({ venueType })),
});

// ---------- GET /v2/rooms/free?at=ISO&minutes=50 ----------
export const freeRoomsQuery = z.object({
  at: isoDateTime.optional(),             // default: now
  minutes: z.coerce.number().int().min(1).max(240).default(50),
});
export const freeRoomsResponse = availabilityBasis.extend({
  at: isoDateTime,
  day: dayName,                           // after applying "follows_day"
  dayKind,
  label: z.string().nullable(),           // holiday or event name when dayKind != teaching
  warning: z.string().nullable(),         // e.g. exam day: "Exams today, timetable may not apply"
  calendarKnown: z.boolean(),             // false = no calendar row, assumed a normal day
  rooms: z.array(room.extend({
    freeUntil: hhmm.nullable(),           // null = no further class today
  })),
});

// ---------- GET /v2/rooms/:classroomId/day?date= ----------
export const roomDayQuery = z.object({ date: isoDate });
export const roomDayResponse = z.object({
  classroomId: z.string(),
  date: isoDate,
  dayKind,
  label: z.string().nullable(),
  classes: z.array(z.object({
    start: hhmm,
    end: hhmm,
    subject: z.string(),
    course: z.string(),
    semester: timetableSemester,
    section: z.string().nullable(),
    facultyCodes: z.array(z.string()),
    status: z.enum(["CONFIRMED", "INFERRED"]),
  })),
  gaps: z.array(z.object({ start: hhmm, end: hhmm })), // no scheduled class, 09:00-19:00
});

// ---------- GET /v2/rooms/grid?date= ----------
export const gridQuery = z.object({ date: isoDate });
export const gridResponse = availabilityBasis.omit({ basis: true }).extend({
  date: isoDate,
  day: dayName,
  dayKind,
  label: z.string().nullable(),
  slots: z.array(z.object({ start: hhmm, end: hhmm })),
  rooms: z.array(z.object({
    classroomId: z.string(),
    displayName: z.string(),
    // one cell per slot, same order as `slots`
    cells: z.array(z.object({
      state: z.enum(["class", "no_class"]),
      subject: z.string().nullable(),
    })),
  })),
});

// ---------- GET /v2/timetable?course=&semester=&section= ----------
export const timetableQuery = z.object({
  course: z.string().min(1),
  semester: z.preprocess(
    (v) => (v === null || v === "null" || v === "" ? null : v),
    z.union([z.null(), z.coerce.number().int().min(1).max(12)]),
  ),
  section: z.string().optional(),
});
export const timetableResponse = z.object({
  course: z.string(),
  semester: timetableSemester,
  section: z.string().nullable(),
  term: z.string(),
  timetableUpdatedAt: isoDateTime,
  entries: z.array(z.object({
    day: dayName,
    start: hhmm.nullable(),               // null only when status is UNVALIDATED
    end: hhmm.nullable(),
    subject: z.string(),
    facultyCodes: z.array(z.string()),
    classroomId: z.string().nullable(),   // null for non-classroom venues
    venueRaw: z.string(),
    status: slotStatus,
  })),
});

// ---------- GET /v2/timetable/cohorts ----------
export const cohortsResponse = z.object({
  cohorts: z.array(z.object({
    course: z.string(),
    semester: timetableSemester,
    section: z.string().nullable(),
  })),
});

// ---------- GET /v2/calendar?from=&to= ----------
export const calendarQuery = z.object({ from: isoDate, to: isoDate });
export const calendarResponse = z.object({
  term: z.string(),
  days: z.array(z.object({
    date: isoDate,
    kind: dayKind,
    label: z.string().nullable(),
    followsDay: dayName.nullable(),       // "Saturday follows Wednesday"
  })),
});

// ---------- errors (all endpoints) ----------
export const errorResponse = z.object({
  error: z.object({
    code: z.string().regex(/^[A-Z0-9_]+$/),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
