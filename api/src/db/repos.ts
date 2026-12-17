// MySQL (Drizzle) versions of the repos the handlers use. Pass the app's database object:
//   const rooms = drizzleRoomsRepo(db);  const faculty = drizzleFacultyRepo(db);
// NOT yet run against a real MySQL (none exists until M0's skeleton and Aiven are set up).
// What IS tested: the row -> entry conversions and the SQL text the queries produce.
import { and, asc, desc, eq, gt } from "drizzle-orm";
import type { MySqlDatabase } from "drizzle-orm/mysql-core";
import { classrooms, calendarDays, faculty, roomOverrides, terms, timetableEntries } from "./schema/rooms";
import { facultyAway, facultyConsent } from "./schema/faculty";
import { splitFacultyCodes } from "../logic/entries";
import type { Entry, RoomOverride } from "../logic/types";
import type { CalendarRow } from "../logic/calendar";
import type { FacultyRecord, FacultyRepo, RoomsRepo, StoredConsent, TermInfo } from "../handlers/repo";
import type { RoomWithType } from "../handlers/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = MySqlDatabase<any, any, any>;

/** MySQL TIME "09:50:00" -> "09:50". */
export const hhmmOf = (t: string | null): string | null => (t ? t.slice(0, 5) : null);
/** DATETIME values are stored in UTC. */
export const isoOf = (d: Date | null): string | null => (d ? d.toISOString() : null);

type EntryRow = typeof timetableEntries.$inferSelect;

export function rowToEntry(r: EntryRow): Entry {
  const unreadable = r.timeValidationStatus === "UNVALIDATED";
  return {
    termId: String(r.termId), course: r.course, semester: r.semester, section: r.section, day: r.day,
    start: unreadable ? null : hhmmOf(r.startTime), end: unreadable ? null : hhmmOf(r.endTime),
    status: r.timeValidationStatus, subject: r.subject,
    facultyCodes: splitFacultyCodes(r.facultyCodeRaw ?? ""), venueRaw: r.venueRaw,
    // the import sets classroom_id to the room a venue names (also for composite venues like "OD/CR 04")
    roomIds: r.classroomId ? [r.classroomId] : [],
  };
}

export function drizzleRoomsRepo(db: Db): RoomsRepo {
  return {
    async getActiveTerm(): Promise<TermInfo | null> {
      const [t] = await db.select().from(terms).where(eq(terms.isCurrent, true)).orderBy(desc(terms.id)).limit(1);
      // terms.updated_at is touched by every import, so it doubles as "timetable updated at"
      return t ? { id: String(t.id), name: t.name, updatedAt: t.updatedAt.toISOString() } : null;
    },
    async listRooms(): Promise<RoomWithType[]> {
      const rows = await db.select().from(classrooms).where(eq(classrooms.isSchedulableClassroom, true)).orderBy(asc(classrooms.classroomId));
      return rows.map((c) => ({ classroomId: c.classroomId, displayName: c.displayName, building: c.building,
        floor: c.floor, capacity: c.capacity, venueType: c.venueType }));
    },
    async listEntries(termId: string): Promise<Entry[]> {
      const rows = await db.select().from(timetableEntries).where(eq(timetableEntries.termId, Number(termId))).orderBy(asc(timetableEntries.id));
      return rows.map(rowToEntry);
    },
    async listCalendar(): Promise<CalendarRow[]> {
      const rows = await db.select().from(calendarDays).orderBy(asc(calendarDays.date));
      return rows.map((r) => ({ date: r.date, kind: r.kind, label: r.label, followsDay: r.followsDay }));
    },
    async listOverrides(): Promise<RoomOverride[]> {
      const rows = await db.select().from(roomOverrides);
      return rows.map((r) => ({ classroomId: r.classroomId, date: r.date, start: hhmmOf(r.startTime)!,
        end: hhmmOf(r.endTime)!, kind: r.kind, reason: r.reason }));
    },
  };
}

export function drizzleFacultyRepo(db: Db): FacultyRepo {
  async function load(code?: string): Promise<FacultyRecord[]> {
    const people = await db.select().from(faculty).where(code ? eq(faculty.facultyCode, code) : undefined);
    const consents = await db.select().from(facultyConsent);
    // only away notes that have not ended yet matter
    const aways = await db.select().from(facultyAway).where(gt(facultyAway.untilAt, new Date()));
    return people.map((p) => {
      const c = consents.find((x) => x.facultyCode === p.facultyCode);
      const consent: StoredConsent | null = c ? { status: c.status, visibility: c.visibility,
        grantedAt: isoOf(c.grantedAt), revokedAt: isoOf(c.revokedAt), consentTextVersion: c.consentTextVersion } : null;
      return {
        person: { facultyCode: p.facultyCode, name: p.fullName ?? p.facultyCode, department: p.department, verified: p.isVerified },
        email: p.email, userId: p.userId === null ? null : String(p.userId), consent,
        away: aways.filter((a) => a.facultyCode === p.facultyCode)
          .map((a) => ({ id: String(a.id), fromAt: a.fromAt.toISOString(), untilAt: a.untilAt.toISOString(), note: a.note })),
      };
    });
  }
  return {
    listFaculty: () => load(),
    async getByCode(code) { return (await load(code))[0] ?? null; },
    async saveConsent(code, c) {
      const values = { facultyCode: code, status: c.status, visibility: c.visibility,
        grantedAt: c.grantedAt ? new Date(c.grantedAt) : null, revokedAt: c.revokedAt ? new Date(c.revokedAt) : null,
        consentTextVersion: c.consentTextVersion };
      await db.insert(facultyConsent).values(values).onDuplicateKeyUpdate({ set: values });
    },
    async addAway(code, a) {
      const res = await db.insert(facultyAway).values({ facultyCode: code, fromAt: new Date(a.fromAt),
        untilAt: new Date(a.untilAt), note: a.note });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return String((res as any)[0].insertId);
    },
    async removeAway(code, id) {
      if (!/^\d+$/.test(id)) return false;
      const [row] = await db.select().from(facultyAway)
        .where(and(eq(facultyAway.id, Number(id)), eq(facultyAway.facultyCode, code))).limit(1);
      if (!row) return false;
      await db.delete(facultyAway).where(eq(facultyAway.id, row.id));
      return true;
    },
  };
}
