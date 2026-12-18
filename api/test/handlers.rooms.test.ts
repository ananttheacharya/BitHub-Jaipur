// Rooms handlers, run on the REAL timetable. Each response must equal the example response
// (made independently by the Python script) and satisfy its contract.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { buildAliasIndex, parseAliasCsv } from "../src/logic/aliases";
import { prepareEntries, type RawRow } from "../src/logic/entries";
import * as h from "../src/handlers";
import * as c from "../src/contracts/rooms";
import type { z } from "zod";
import { parseCsv, repoFile, entry } from "./helpers";

const fx = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "test", "fixtures", "rooms", f), "utf8"));
const index = buildAliasIndex(parseAliasCsv(repoFile("tools", "timetable", "data", "venue_aliases.csv")));
const raw = parseCsv(repoFile("tools", "timetable", "data", "processed", "master_timetable.csv")) as unknown as RawRow[];
const freeFx = fx("free.json");
const term = { id: "T", name: freeFx.term as string, updatedAt: freeFx.timetableUpdatedAt as string };
const repo = h.memoryRoomsRepo({
  term, rooms: fx("rooms.json").rooms,
  entries: prepareEntries(raw, index, "T"), // unified rule: composite venues count as busy
  calendar: fx("calendar.json").days,
});
const ctx: h.Ctx = { now: () => new Date("2026-12-08T09:45:00Z"), audit: () => {} };
const isErr = (r: h.Result<unknown>) => "error" in (r.body as object);

describe("rooms handlers equal the example responses", () => {
  it("GET /v2/rooms", async () => {
    const r = await h.getRooms(repo);
    expect(r.body).toEqual(fx("rooms.json"));
    expect(c.roomsResponse.safeParse(r.body).success).toBe(true);
  });
  it("GET /v2/rooms/free (explicit time)", async () => {
    const r = await h.getFreeRooms(repo, { at: "2026-12-08T15:15:00+05:30", minutes: "50" }, ctx);
    expect(r.status).toBe(200);
    expect(r.body).toEqual(freeFx);
    expect(c.freeRoomsResponse.safeParse(r.body).success).toBe(true);
  });
  it("GET /v2/rooms/free (a UTC time is converted to college time)", async () => {
    const r = await h.getFreeRooms(repo, { at: "2026-12-08T09:45:00Z" }, ctx);
    expect(r.body).toEqual(freeFx);
  });
  it("GET /v2/rooms/free (no time given: uses 'now')", async () => {
    const r = await h.getFreeRooms(repo, {}, ctx); // ctx.now() is 15:15 college time
    expect(r.body).toEqual(freeFx);
  });
  it("GET /v2/rooms/:id/day", async () => {
    const d = fx("day.json");
    const r = await h.getRoomDay(repo, d.classroomId, { date: d.date });
    expect(r.body).toEqual(d);
    expect(c.roomDayResponse.safeParse(r.body).success).toBe(true);
  });
  it("GET /v2/rooms/grid", async () => {
    const g = fx("grid.json");
    const r = await h.getGrid(repo, { date: g.date });
    expect(r.body).toEqual(g);
    expect(c.gridResponse.safeParse(r.body).success).toBe(true);
  });
  it("GET /v2/timetable/cohorts", async () => {
    const r = await h.getCohorts(repo);
    expect(r.body).toEqual(fx("cohorts.json"));
  });
  it("GET /v2/timetable", async () => {
    const t = fx("timetable.json");
    const r = await h.getTimetable(repo, { course: t.course, semester: String(t.semester), ...(t.section ? { section: t.section } : {}) });
    expect(r.body).toEqual(t);
    expect(c.timetableResponse.safeParse(r.body).success).toBe(true);
  });
  it("GET /v2/calendar", async () => {
    const r = await h.getCalendar(repo, { from: "2026-12-01", to: "2026-12-31" });
    expect(r.body).toEqual(fx("calendar.json"));
    expect(c.calendarResponse.safeParse(r.body).success).toBe(true);
  });
});

describe("errors use the contract's error shape", () => {
  const check = (r: h.Result<unknown>, status: number, code: string) => {
    expect(r.status).toBe(status);
    expect(c.errorResponse.safeParse(r.body).success).toBe(true);
    expect((r.body as h.ErrBody).error.code).toBe(code);
  };
  it("bad query -> 400", async () => {
    check(await h.getFreeRooms(repo, { at: "yesterday" }, ctx), 400, "INVALID_REQUEST");
    check(await h.getFreeRooms(repo, { minutes: "0" }, ctx), 400, "INVALID_REQUEST");
    check(await h.getGrid(repo, { date: "8 Dec" }), 400, "INVALID_REQUEST");
    check(await h.getTimetable(repo, { course: "BBA" }), 400, "INVALID_REQUEST");
    check(await h.getCalendar(repo, { from: "2026-12-10", to: "2026-12-01" }), 400, "INVALID_REQUEST");
  });
  it("unknown room -> 404, unknown cohort -> 404", async () => {
    check(await h.getRoomDay(repo, "CR-99", { date: "2026-12-08" }), 404, "ROOM_NOT_FOUND");
    check(await h.getTimetable(repo, { course: "Nope", semester: "1" }), 404, "COHORT_NOT_FOUND");
  });
  it("no timetable imported yet -> 503", async () => {
    const empty = h.memoryRoomsRepo({ term: null, rooms: [], entries: [], calendar: [] });
    check(await h.getFreeRooms(empty, {}, ctx), 503, "TERM_NOT_LOADED");
    check(await h.getCohorts(empty), 503, "TERM_NOT_LOADED");
  });
});

describe("behaviour", () => {
  it("only the active term is used", async () => {
    const two = h.memoryRoomsRepo({ term: { id: "NEW", name: "Even semester 2027", updatedAt: term.updatedAt },
      rooms: fx("rooms.json").rooms, entries: prepareEntries(raw, index, "T"), calendar: [] });
    const r = (await h.getFreeRooms(two, { at: "2026-12-08T10:15:00+05:30" }, ctx)) as h.Ok<z.infer<typeof c.freeRoomsResponse>>;
    expect(r.body.rooms).toHaveLength(14); // no entries for the new term, so nothing is scheduled
    expect(r.body.term).toBe("Even semester 2027");
  });
  it("a one-off block shows in free rooms, the room day and the grid", async () => {
    const entries: ReturnType<typeof entry>[] = [];
    const blocked = h.memoryRoomsRepo({ term: { id: "T1", name: "t", updatedAt: term.updatedAt },
      rooms: fx("rooms.json").rooms, entries, calendar: [],
      overrides: [{ classroomId: "CR-02", date: "2026-12-08", start: "15:00", end: "16:00", reason: "Exam seating" }] });
    const free = (await h.getFreeRooms(blocked, { at: "2026-12-08T15:15:00+05:30" }, ctx)) as h.Ok<z.infer<typeof c.freeRoomsResponse>>;
    expect(free.body.rooms.map((x) => x.classroomId)).not.toContain("CR-02");
    const day = (await h.getRoomDay(blocked, "CR-02", { date: "2026-12-08" })) as h.Ok<{ gaps: unknown[] }>;
    expect(day.body.gaps).toEqual([{ start: "09:00", end: "15:00" }, { start: "16:00", end: "19:00" }]);
    const grid = (await h.getGrid(blocked, { date: "2026-12-08" })) as h.Ok<{ rooms: Array<{ classroomId: string; cells: Array<{ subject: string | null }> }> }>;
    expect(grid.body.rooms.find((x) => x.classroomId === "CR-02")!.cells[6].subject).toBe("Exam seating");
  });
  it("no response says empty or vacant", async () => {
    const bodies = [await h.getFreeRooms(repo, {}, ctx), await h.getGrid(repo, { date: "2026-12-08" })];
    expect(JSON.stringify(bodies)).not.toMatch(/\b(empty|vacant)\b/i);
  });
  it("labs are queryable via room-day while remaining excluded from free/list endpoints", async () => {
    const labRoom: h.RoomWithType = { classroomId: "CL-2", displayName: "Computer Lab 2", building: "Main", floor: "1st", capacity: 30, venueType: "COMPUTER_LAB" };
    const nonPhysical: h.RoomWithType = { classroomId: "Online", displayName: "Online", building: null, floor: null, capacity: null, venueType: "NON_PHYSICAL" };
    const labRepo = h.memoryRoomsRepo({
      term: { id: "T1", name: "Test term", updatedAt: term.updatedAt },
      rooms: fx("rooms.json").rooms,
      extraRooms: [labRoom, nonPhysical],
      entries: [entry({ start: "10:00", end: "10:50", roomIds: ["CL-2"], venueRaw: "CL-2", subject: "DSA Lab" })],
      calendar: fx("calendar.json").days,
    });
    const listed = await h.getRooms(labRepo) as h.Ok<{ rooms: Array<{ classroomId: string }> }>;
    expect(listed.body.rooms.map((r) => r.classroomId)).not.toContain("CL-2");
    const day = await h.getRoomDay(labRepo, "CL-2", { date: "2026-12-08" }) as h.Ok<z.infer<typeof c.roomDayResponse>>;
    expect(day.status).toBe(200);
    expect(day.body.classes.map((x) => x.subject)).toEqual(["DSA Lab"]);
    expect(c.roomDayResponse.safeParse(day.body).success).toBe(true);
    expect((await h.getRoomDay(labRepo, "Online", { date: "2026-12-08" })).status).toBe(404);
  });
  it("supports null and valid semester values consistently across cohorts and timetable queries", async () => {
    const nullSemEntry = entry({ course: "Workshop Cert", semester: null, section: null, day: "Monday", subject: "Orientation" });
    const nullRepo = h.memoryRoomsRepo({
      term: { id: "T1", name: "Test term", updatedAt: term.updatedAt },
      rooms: fx("rooms.json").rooms,
      entries: [nullSemEntry],
      calendar: fx("calendar.json").days,
    });
    const coh = await h.getCohorts(nullRepo) as h.Ok<z.infer<typeof c.cohortsResponse>>;
    expect(c.cohortsResponse.safeParse(coh.body).success).toBe(true);
    expect(coh.body.cohorts).toEqual([{ course: "Workshop Cert", semester: null, section: null }]);

    for (const semVal of [null, "null", ""]) {
      const tt = await h.getTimetable(nullRepo, { course: "Workshop Cert", semester: semVal }) as h.Ok<z.infer<typeof c.timetableResponse>>;
      expect(tt.status).toBe(200);
      expect(tt.body.semester).toBeNull();
      expect(c.timetableResponse.safeParse(tt.body).success).toBe(true);
    }
    expect((await h.getTimetable(nullRepo, { course: "Workshop Cert", semester: "0" })).status).toBe(400);
    expect((await h.getTimetable(nullRepo, { course: "Workshop Cert", semester: "13" })).status).toBe(400);
  });
});
