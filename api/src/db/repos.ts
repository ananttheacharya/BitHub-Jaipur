// MySQL (Drizzle) versions of the repos the handlers use. Pass the app's database object:
//   const rooms = drizzleRoomsRepo(db);  const faculty = drizzleFacultyRepo(db);
// NOT yet run against a real MySQL (none exists until M0's skeleton and Aiven are set up).
// What IS tested: the row -> entry conversions and the SQL text the queries produce.
import { and, asc, desc, eq, gt, inArray } from "drizzle-orm";
import { drizzle, type MySqlDatabase } from "drizzle-orm/mysql2";
import { createPool, type Pool, type PoolOptions } from "mysql2/promise";
import {
  classrooms, calendarDays, faculty, roomOverrides, terms,
  timetableEntries, timetableEntryFaculty, venueAliases,
} from "./schema/rooms";
import { facultyAway, facultyConsent } from "./schema/faculty";
import { buildAliasIndex, resolveVenue } from "../logic/aliases";
import { splitFacultyCodes } from "../logic/entries";
import type { Entry, RoomOverride } from "../logic/types";
import type { CalendarRow } from "../logic/calendar";
import type { FacultyRecord, FacultyRepo, RoomsRepo, StoredConsent, TermInfo } from "../handlers/repo";
import type { RoomWithType } from "../handlers/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = MySqlDatabase<any, any, any>;

export const MYSQL_TIMEZONE = "Z" as const;

/** Enforce UTC ("Z") on MySQL/MariaDB pools so DATETIME values are never shifted by the host OS timezone (e.g. IST). */
export function mysqlPoolConfig(options: PoolOptions): PoolOptions {
  return { ...options, timezone: MYSQL_TIMEZONE };
}

export function createMysqlPool(options: PoolOptions): Pool {
  return createPool(mysqlPoolConfig(options));
}

export function createMysqlDb(options: PoolOptions) {
  const pool = createMysqlPool(options);
  const db = drizzle(pool);
  return { pool, db };
}

/** MySQL TIME "09:50:00" -> "09:50". */
export const hhmmOf = (t: string | null): string | null => (t ? t.slice(0, 5) : null);
/** DATETIME values are stored in UTC. */
export const isoOf = (d: Date | string | null): string | null => {
  if (d === null) return null;
  if (d instanceof Date) return d.toISOString();
  const s = d.trim();
  if (!s) return null;
  const normalized = s.includes("T") ? s : s.replace(" ", "T");
  const withTz = /[zZ]|[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`;
  return new Date(withTz).toISOString();
};

type EntryRow = typeof timetableEntries.$inferSelect;

export interface EntryLinks {
  facultyCodes?: string[];
  roomIds?: string[];
}

export function rowToEntry(r: EntryRow, links?: EntryLinks): Entry {
  const unreadable = r.timeValidationStatus === "UNVALIDATED";
  const facultyCodes = links?.facultyCodes && links.facultyCodes.length > 0
    ? links.facultyCodes
    : splitFacultyCodes(r.facultyCodeRaw ?? "");
  const roomIds: string[] = [];
  if (r.classroomId) roomIds.push(r.classroomId);
  if (links?.roomIds) {
    for (const id of links.roomIds) {
      if (id && !roomIds.includes(id)) roomIds.push(id);
    }
  }
  return {
    termId: String(r.termId), course: r.course, semester: r.semester, section: r.section, day: r.day,
    start: unreadable ? null : hhmmOf(r.startTime), end: unreadable ? null : hhmmOf(r.endTime),
    status: r.timeValidationStatus, subject: r.subject,
    facultyCodes, venueRaw: r.venueRaw,
    roomIds,
  };
}

export function drizzleRoomsRepo(db: Db): RoomsRepo {
  return {
    async getActiveTerm(): Promise<TermInfo | null> {
      const [t] = await db.select().from(terms).where(eq(terms.isCurrent, true)).orderBy(desc(terms.id)).limit(1);
      // terms.updated_at is touched by every import, so it doubles as "timetable updated at"
      return t ? { id: String(t.id), name: t.name, updatedAt: isoOf(t.updatedAt)! } : null;
    },
    async listRooms(): Promise<RoomWithType[]> {
      const rows = await db.select().from(classrooms).where(eq(classrooms.isSchedulableClassroom, true)).orderBy(asc(classrooms.classroomId));
      return rows.map((c) => ({ classroomId: c.classroomId, displayName: c.displayName, building: c.building,
        floor: c.floor, capacity: c.capacity, venueType: c.venueType }));
    },
    async getRoom(classroomId: string): Promise<RoomWithType | null> {
      const [c] = await db.select().from(classrooms).where(eq(classrooms.classroomId, classroomId)).limit(1);
      return c ? { classroomId: c.classroomId, displayName: c.displayName, building: c.building,
        floor: c.floor, capacity: c.capacity, venueType: c.venueType } : null;
    },
    async listEntries(termId: string): Promise<Entry[]> {
      const rows = await db.select().from(timetableEntries).where(eq(timetableEntries.termId, Number(termId))).orderBy(asc(timetableEntries.id));
      if (rows.length === 0) return [];

      const entryIds = rows.map((r) => r.id);
      const facultyLinks = await db.select().from(timetableEntryFaculty)
        .where(inArray(timetableEntryFaculty.entryId, entryIds));
      const facultyByEntry = new Map<number, string[]>();
      const roleOrder: Record<string, number> = { PRIMARY: 0, CO_TEACHER: 1, LAB_ASSISTANT: 2 };
      facultyLinks
        .slice()
        .sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9) || a.facultyCode.localeCompare(b.facultyCode))
        .forEach((link) => {
          const list = facultyByEntry.get(link.entryId) ?? [];
          if (!list.includes(link.facultyCode)) list.push(link.facultyCode);
          facultyByEntry.set(link.entryId, list);
        });

      const needsAliasLookup = rows.some((r) => r.venueRaw.includes("/"));
      let aliasIndex: ReturnType<typeof buildAliasIndex> | null = null;
      if (needsAliasLookup) {
        const aliases = await db.select().from(venueAliases);
        if (aliases.length > 0) {
          aliasIndex = buildAliasIndex(
            aliases.map((a) => ({ alias_name: a.aliasName, canonical_classroom_id: a.canonicalClassroomId })),
          );
        }
      }

      return rows.map((r) => {
        const resolvedRooms = aliasIndex && r.venueRaw.includes("/")
          ? resolveVenue(r.venueRaw, aliasIndex).rooms
          : undefined;
        return rowToEntry(r, { facultyCodes: facultyByEntry.get(r.id), roomIds: resolvedRooms });
      });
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
          .map((a) => ({ id: String(a.id), fromAt: isoOf(a.fromAt)!, untilAt: isoOf(a.untilAt)!, note: a.note })),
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
      if (!/^[1-9]\d*$/.test(id)) return false;
      const numericId = Number(id);
      if (!Number.isSafeInteger(numericId) || numericId <= 0) return false;
      const [row] = await db.select().from(facultyAway)
        .where(and(eq(facultyAway.id, numericId), eq(facultyAway.facultyCode, code))).limit(1);
      if (!row) return false;
      await db.delete(facultyAway).where(eq(facultyAway.id, row.id));
      return true;
    },
  };
}
