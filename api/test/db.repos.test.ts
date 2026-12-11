// The MySQL repos, run against a fake connection that records the SQL and returns no rows.
// This checks the SQL text and the empty-result paths. It is NOT a replacement for a run against real MySQL.
import { describe, it, expect } from "vitest";
import { drizzle } from "drizzle-orm/mysql2";
import { drizzleFacultyRepo, drizzleRoomsRepo, hhmmOf, rowToEntry } from "../src/db/repos";
import type { timetableEntries } from "../src/db/schema/rooms";

function fakeDb() {
  const sqls: string[] = [];
  const params: unknown[][] = [];
  const pool = {
    query: async (q: { sql: string; rowsAsArray?: boolean }, values?: unknown[]) => {
      sqls.push(q.sql); params.push(values ?? []);
      return [[], []];
    },
    execute: async (q: { sql: string }, values?: unknown[]) => { sqls.push(q.sql); params.push(values ?? []); return [[], []]; },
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
  it("rooms list only schedulable classrooms", async () => {
    const { db, sqls } = fakeDb();
    await drizzleRoomsRepo(db).listRooms();
    expect(sqls[0]).toMatch(/`is_schedulable_classroom` = \?/);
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
  it("saving consent is an upsert", async () => {
    const { db, sqls } = fakeDb();
    await drizzleFacultyRepo(db).saveConsent("AAA", { status: "granted", visibility: "status_only",
      grantedAt: "2026-12-08T04:00:00.000Z", revokedAt: null, consentTextVersion: "v1" });
    expect(sqls[0]).toMatch(/insert into `faculty_consent`.*on duplicate key update/is);
  });
});
