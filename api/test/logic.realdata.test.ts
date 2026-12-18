// Cross-check: the TypeScript logic, run on the real timetable, must agree with the Python script
// that produced the example responses (api/test/fixtures/rooms/*.json). Two independent
// implementations agreeing is the proof that neither has a bug in the time or room rules.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { buildAliasIndex, parseAliasCsv } from "../src/logic/aliases";
import { prepareEntries, type RawRow } from "../src/logic/entries";
import { freeRooms, roomDay } from "../src/logic/rooms";
import { facultyStatus } from "../src/logic/faculty";
import { parseCsv, repoFile } from "./helpers";

const index = buildAliasIndex(parseAliasCsv(repoFile("tools", "timetable", "data", "venue_aliases.csv")));
const raw = parseCsv(repoFile("tools", "timetable", "data", "processed", "master_timetable.csv")) as unknown as RawRow[];
const fx = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "test", "fixtures", "rooms", f), "utf8"));
const rooms = fx("rooms.json").rooms.map(({ venueType: _v, ...r }: { venueType: string }) => r);
// Unified rule: composite venues (e.g. "OD/CR 04") block the classrooms they name.
const entries = prepareEntries(raw, index, "T");
const withoutComposite = prepareEntries(raw, index, "T", { compositeCountsAsBusy: false });

describe("real timetable", () => {
  it("711 rows: 393 CONFIRMED, 318 INFERRED, none unreadable", () => {
    expect(entries).toHaveLength(711);
    expect(entries.filter((e) => e.status === "CONFIRMED")).toHaveLength(393);
    expect(entries.filter((e) => e.status === "INFERRED")).toHaveLength(318);
    expect(entries.filter((e) => e.status === "UNVALIDATED")).toHaveLength(0);
  });
  it("521 rows land in a CR room (502 plain + 10 CL13 as CR-13 + 9 composite)", () => {
    expect(entries.filter((e) => e.roomIds.length > 0)).toHaveLength(521);
  });
  it("free rooms Tuesday 15:15 for 50 min equals the example response", () => {
    const f = fx("free.json");
    const r = freeRooms({ termId: "T", termName: f.term, timetableUpdatedAt: f.timetableUpdatedAt, entries, rooms,
      calendar: [{ date: "2026-12-08", kind: "teaching", label: null, followsDay: null }],
      date: "2026-12-08", time: "15:15", minutes: 50 });
    expect(r).toEqual(f);
  });
  it("room day equals the example response", () => {
    const d = fx("day.json");
    const r = roomDay({ termId: "T", entries, calendar: [], classroomId: d.classroomId, date: d.date });
    expect(r).toEqual(d);
  });
  it("counting composite venues as busy blocks OD/CR 04 on Monday and only removes rooms from free list", () => {
    const mon = freeRooms({ termId: "T", termName: "t", timetableUpdatedAt: "2026-12-05T12:00:00+05:30", entries, rooms,
      calendar: [], date: "2026-12-07", time: "15:15", minutes: 50 }).rooms.map((x) => x.classroomId);
    expect(mon).not.toContain("CR-04");
    expect(mon).not.toContain("CR-05");
    for (const time of ["09:00", "10:15", "12:30", "15:15", "17:00"]) {
      for (const date of ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]) {
        const args = { termId: "T", termName: "t", timetableUpdatedAt: "2026-12-05T12:00:00+05:30", rooms,
          calendar: [], date, time, minutes: 50 };
        const loose = freeRooms({ ...args, entries: withoutComposite }).rooms.map((x) => x.classroomId);
        const strict = freeRooms({ ...args, entries }).rooms.map((x) => x.classroomId);
        expect(strict.every((id) => loose.includes(id))).toBe(true);
      }
    }
  });
  it("a teacher from the real data is in class at a real class time and absent without consent", () => {
    const first = entries.find((e) => e.facultyCodes.length > 0 && e.start && e.status !== "UNVALIDATED")!;
    const person = { facultyCode: first.facultyCodes[0], name: "Sample", department: null, verified: true };
    const args = { person, away: [], termId: "T", entries, calendar: [], date: "2026-12-08", time: first.start! };
    // use a date whose weekday matches the entry
    const dates: Record<string, string> = { Monday: "2026-12-07", Tuesday: "2026-12-08", Wednesday: "2026-12-09", Thursday: "2026-12-10", Friday: "2026-12-11" };
    const a = { ...args, date: dates[first.day] };
    expect(facultyStatus({ ...a, consent: { status: "granted", visibility: "status_only" } })?.state).toBe("in_class");
    expect(facultyStatus({ ...a, consent: null })).toBeNull();
  });
});
