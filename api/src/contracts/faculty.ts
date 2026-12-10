// M4 Faculty finder: request and response contracts (zod).
// Privacy rule: a teacher appears in NO response unless they verified AND opted in (consent = granted).
// What a student sees is limited by the teacher's chosen `visibility`. The union below makes that
// checkable: a status_only response has no room, a full_timetable response carries today's classes.
// Example responses: api/test/fixtures/faculty/. Changing anything needs Harshita to agree in the PR.
import { z } from "zod";
import { hhmm, isoDateTime, isoDate } from "./rooms";

export const visibility = z.enum(["status_only", "status_and_room", "full_timetable"]);
export const consentStatus = z.enum(["none", "granted", "revoked"]);

/**
 * in_class         : a CONFIRMED or INFERRED class overlaps the moment
 * away             : the teacher set an "away" note (overrides the timetable)
 * no_class         : no class scheduled. The wording is never "free".
 * outside_hours    : outside college hours (09:00 to 19:00, Mon to Sat)
 */
export const facultyState = z.enum(["in_class", "away", "no_class", "outside_hours"]);

const base = {
  facultyCode: z.string(),                // "JKC"
  name: z.string(),                       // verified full name
  department: z.string().nullable(),
  at: isoDateTime,
  state: facultyState,
  label: z.string(),                      // e.g. "In class · CR-03 · till 09:50", "No class scheduled"
};

export const statusOnly = z.object({ ...base, visibility: z.literal("status_only") }).strict();

export const statusAndRoom = z.object({
  ...base,
  visibility: z.literal("status_and_room"),
  room: z.string().nullable(),            // null unless in class
  until: hhmm.nullable(),                 // end of the current class, or end of the away note
}).strict();

export const fullTimetable = z.object({
  ...base,
  visibility: z.literal("full_timetable"),
  room: z.string().nullable(),
  until: hhmm.nullable(),
  today: z.array(z.object({              // the teacher's classes for that day
    start: hhmm,
    end: hhmm,
    subject: z.string(),
    room: z.string().nullable(),
    course: z.string(),
    semester: z.number().int().nullable(),
    section: z.string().nullable(),
  })),
}).strict();

export const facultyStatus = z.discriminatedUnion("visibility", [statusOnly, statusAndRoom, fullTimetable]);
export type FacultyStatus = z.infer<typeof facultyStatus>;

// ---------- GET /v2/faculty?q=&dept=  (signed-in students) ----------
export const facultyListQuery = z.object({
  q: z.string().trim().min(1).max(60).optional(),
  dept: z.string().trim().min(1).max(60).optional(),
  at: isoDateTime.optional(),             // default: now
});
export const facultyListResponse = z.object({
  items: z.array(facultyStatus),          // only teachers with consent = granted
});

// ---------- GET /v2/faculty/:facultyCode/status?at= ----------
export const facultyStatusQuery = z.object({ at: isoDateTime.optional() });
export const facultyStatusResponse = facultyStatus;

// ---------- teacher's own screens (role: faculty) ----------
export const consentRecord = z.object({
  status: consentStatus,
  visibility: visibility.nullable(),      // null until they choose
  grantedAt: isoDateTime.nullable(),
  revokedAt: isoDateTime.nullable(),
  consentTextVersion: z.string().nullable(), // which wording they agreed to
});

export const awayEntry = z.object({
  id: z.string(),                         // public id
  fromAt: isoDateTime,
  untilAt: isoDateTime,
  note: z.string().max(80).nullable(),    // "On leave", "In a meeting"
});

// GET /v2/faculty/me
export const facultyMeResponse = z.object({
  facultyCode: z.string(),
  fullName: z.string(),
  department: z.string().nullable(),
  email: z.string().email(),
  consent: consentRecord,
  away: z.array(awayEntry),
});

// PUT /v2/faculty/me/consent  (audited)
export const consentBody = z.object({
  status: z.enum(["granted", "revoked"]),
  visibility: visibility.optional(),      // required when status = granted
}).refine((b) => b.status === "revoked" || b.visibility !== undefined, {
  message: "visibility is required when granting consent",
  path: ["visibility"],
});
export const consentResponse = consentRecord;

// POST /v2/faculty/me/away   (DELETE /v2/faculty/me/away/:id returns 204)
export const awayBody = z.object({
  fromAt: isoDateTime,
  untilAt: isoDateTime,
  note: z.string().max(80).optional(),
}).refine((b) => Date.parse(b.untilAt) > Date.parse(b.fromAt), {
  message: "untilAt must be after fromAt",
  path: ["untilAt"],
});
export const awayResponse = awayEntry;

// ---------- POST /v2/admin/import/faculty  (admin; optional official directory) ----------
export const facultyDirectoryRow = z.object({
  faculty_code: z.string().min(2).max(16),
  full_name: z.string().min(1),
  email: z.string().email(),
  department: z.string().optional(),
});

export { isoDate };
