// The MySQL repos, run against a fake connection that records the SQL and returns no rows.
// This checks the SQL text and the empty-result paths. It is NOT a replacement for a run against real MySQL.
import { describe, it, expect } from "vitest";
import { drizzle } from "drizzle-orm/mysql2";
import {
  drizzleFacultyRepo, drizzleRoomsRepo, hhmmOf, isoOf,
  MYSQL_TIMEZONE, mysqlPoolConfig, rowToEntry,
} from "../src/db/repos";
import { facultyAway } from "../src/db/schema/faculty";
import type { timetableEntries } from "../src/db/schema/rooms";

function fakeDb(handlers: Array<(sql: string, values: unknown[]) => unknown[] | null> = []) {
  const sqls: string[] = [];
  const params: unknown[][] = [];
  const run = async (q: { sql: string }, values?: unknown[]) => {
    const v = values ?? [];
    sqls.push(q.sql); params.push(v);
    for (const h of handlers) {
      const res = h(q.sql, v);
      if (res !== null) return [res, []];
    }
    return [[], []];
  };
  const pool = {
    query: run,
    execute: run,
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { db: drizzle(pool as any), sqls, params };
}

type Row = typeof timetableEntries.$inferSelect;
const row = (o: Partial<Row> = {}): Row => ({
  id: 1, termId: 7, course: "B.Tech CSE", semester: 5, section: null, day: "Tuesday", timeRaw: "9:00–9:50",
  startTime: "09:00:00", endTime: "09:50:00", timeValidationStatus: "INFERRED", subject: "Maths", facultyCodeRaw: "NIS/RJA",
  venueRaw: "OD/CR 04", classroomId: "CR-04", sourceFile: "x.csv", sourceRow: 2, importBatchId: null,
  createdAt: new Date(), updatedAt: new Date(), ...o,
});

describe("row -> entry", () => {
  it("maps times, codes and the room", () => {
    expect(rowToEntry(row())).toEqual({
      termId: "7", course: "B.Tech CSE", semester: 5, section: null, day: "Tuesday", start: "09:00", end: "09:50",
      status: "INFERRED", subject: "Maths", facultyCodes: ["NIS", "RJA"], venueRaw: "OD/CR 04", roomIds: ["CR-04"],
    });
  });
  it("an unreadable row has no times; a lab has no room", () => {
    const e = rowToEntry(row({ timeValidationStatus: "UNVALIDATED", classroomId: null }));
    expect(e).toMatchObject({ start: null, end: null, status: "UNVALIDATED", roomIds: [] });
  });
  it("uses faculty junction links and multiple roomIds when provided", () => {
    const e = rowToEntry(row({ facultyCodeRaw: "RAW1", venueRaw: "CR-04 / CR-05", classroomId: "CR-04" }), {
      facultyCodes: ["PRI", "COT"],
      roomIds: ["CR-04", "CR-05"],
    });
    expect(e.facultyCodes).toEqual(["PRI", "COT"]);
    expect(e.roomIds).toEqual(["CR-04", "CR-05"]);
  });
  it("hhmmOf", () => { expect([hhmmOf("09:50:00"), hhmmOf(null)]).toEqual(["09:50", null]); });
});

describe("rooms repo SQL", () => {
  it("no current term -> null, and it asks for the current term only", async () => {
    const { db, sqls } = fakeDb();
    expect(await drizzleRoomsRepo(db).getActiveTerm()).toBeNull();
    expect(sqls[0]).toMatch(/from `terms` where `terms`.`is_current` = \?/i);
  });
  it("entries are filtered by term", async () => {
    const { db, sqls, params } = fakeDb();
    expect(await drizzleRoomsRepo(db).listEntries("7")).toEqual([]);
    expect(sqls[0]).toMatch(/from `timetable_entries` where `timetable_entries`.`term_id` = \?/i);
    expect(params[0]).toContain(7);
  });
  it("rooms list only schedulable classrooms; getRoom can fetch labs for room-day", async () => {
    const { db, sqls } = fakeDb();
    await drizzleRoomsRepo(db).listRooms();
    expect(sqls[0]).toMatch(/`is_schedulable_classroom` = \?/);
    await drizzleRoomsRepo(db).getRoom!("CL-2");
    expect(sqls[1]).toMatch(/from `classrooms` where `classrooms`.`classroom_id` = \?/i);
    expect(sqls[1]).not.toMatch(/where.*`is_schedulable_classroom`/i);
  });
  it("listEntries reconstructs multiple faculty associations from timetable_entry_faculty and multiple rooms", async () => {
    // Drizzle mysql2 reads positional column arrays (rowsAsArray: true) per table column order in schema/rooms.ts
    const nowStr = "2026-12-08 00:00:00";
    const { db, sqls } = fakeDb([
      (s) => /from `timetable_entries`/i.test(s)
        ? [[42, 7, "B.Tech CSE", 5, "A", "Tuesday", "9:00–9:50", "09:00:00", "09:50:00", "INFERRED", "Lab", "RAW", "CR-01 / CR-02", "CR-01", "x.csv", 2, null, nowStr, nowStr]]
        : null,
      (s) => /from `timetable_entry_faculty`/i.test(s)
        ? [[42, "BETA", "CO_TEACHER"], [42, "ALPHA", "PRIMARY"]]
        : null,
      (s) => /from `venue_aliases`/i.test(s)
        ? [["CR-01", "CR-01", nowStr, nowStr], ["CR-02", "CR-02", nowStr, nowStr]]
        : null,
    ]);
    const list = await drizzleRoomsRepo(db).listEntries("7");
    expect(sqls.some((s) => /from `timetable_entry_faculty`/i.test(s))).toBe(true);
    expect(list).toHaveLength(1);
    expect(list[0].facultyCodes).toEqual(["ALPHA", "BETA"]);
    expect(list[0].roomIds).toEqual(["CR-01", "CR-02"]);
  });
});

describe("faculty repo SQL", () => {
  it("unknown code -> null; only away notes that have not ended are loaded", async () => {
    const { db, sqls } = fakeDb();
    expect(await drizzleFacultyRepo(db).getByCode("ZZZ")).toBeNull();
    expect(sqls.some((s) => /from `faculty` where `faculty`.`faculty_code` = \?/i.test(s))).toBe(true);
    expect(sqls.some((s) => /from `faculty_away` where `faculty_away`.`until_at` > \?/i.test(s))).toBe(true);
  });
  it("removing an away note that is not yours deletes nothing", async () => {
    const { db, sqls } = fakeDb();
    expect(await drizzleFacultyRepo(db).removeAway("AAA", "5")).toBe(false);
    expect(sqls.some((s) => /^delete/i.test(s))).toBe(false);
    expect(sqls[0]).toMatch(/`faculty_away`.`id` = \? and `faculty_away`.`faculty_code` = \?/i);
  });
  it("non-numeric or invalid away ids never hit MariaDB", async () => {
    for (const bad of ["abc", "NaN", "0", "-5", "1.5", "12abc", "", "99999999999999999999999"]) {
      const { db, sqls } = fakeDb();
      expect(await drizzleFacultyRepo(db).removeAway("AAA", bad), bad).toBe(false);
      expect(sqls, bad).toEqual([]);
    }
  });
  it("MySQL pool timezone is explicitly UTC ('Z') and Drizzle DATETIME round-trips cleanly", () => {
    const cfg = mysqlPoolConfig({ host: "localhost", database: "bithub", timezone: "local" });
    expect(MYSQL_TIMEZONE).toBe("Z");
    expect(cfg.timezone).toBe("Z");
    const utcStr = "2026-12-08T19:00:00.000Z";
    const d = new Date(utcStr);
    const driverVal = facultyAway.untilAt.mapToDriverValue(d);
    expect(driverVal).toBe("2026-12-08 19:00:00.000");
    const roundTripped = facultyAway.untilAt.mapFromDriverValue(driverVal as string);
    expect(roundTripped instanceof Date ? roundTripped.toISOString() : String(roundTripped)).toBe(utcStr);
    // Bare MySQL DATETIME string without offset must still be parsed as UTC, never host local (IST)
    expect(isoOf("2026-12-08 19:00:00")).toBe("2026-12-08T19:00:00.000Z");
    expect(isoOf(d)).toBe(utcStr);
  });
  it("saving consent is an upsert", async () => {
    const { db, sqls } = fakeDb();
    await drizzleFacultyRepo(db).saveConsent("AAA", { status: "granted", visibility: "status_only",
      grantedAt: "2026-12-08T04:00:00.000Z", revokedAt: null, consentTextVersion: "v1" });
    expect(sqls[0]).toMatch(/insert into `faculty_consent`.*on duplicate key update/is);
  });
});
