import { describe, it, expect } from "vitest";
import { facultyStatus, facultyList, clock12, type FacultyInput } from "../src/logic/faculty";
import { facultyStatus as contract, facultyListResponse } from "../src/contracts/faculty";
import { entry } from "./helpers";

// 2026-12-08 is a Tuesday.
const person = { facultyCode: "ABC", name: "Test Teacher", department: "Test Dept", verified: true };
const entries = [
  entry({ start: "09:00", end: "09:50", facultyCodes: ["ABC"], roomIds: ["CR-03"], venueRaw: "C3", subject: "Maths" }),
  entry({ start: "11:00", end: "11:50", facultyCodes: ["XYZ", "ABC"], roomIds: [], venueRaw: "Chem Lab", subject: "Lab" }),
  entry({ start: "09:00", end: "09:50", facultyCodes: ["OTHER"], roomIds: ["CR-01"], subject: "Not mine" }),
];
const inp = (o: Partial<FacultyInput> = {}): FacultyInput => ({
  person, consent: { status: "granted", visibility: "full_timetable" }, away: [], termId: "T1",
  entries, calendar: [], date: "2026-12-08", time: "09:20", ...o,
});
const vis = (v: "status_only" | "status_and_room" | "full_timetable") => ({ status: "granted" as const, visibility: v });

describe("privacy: who may appear at all", () => {
  it("no consent record, status none or revoked -> not shown", () => {
    expect(facultyStatus(inp({ consent: null }))).toBeNull();
    expect(facultyStatus(inp({ consent: { status: "none", visibility: null } }))).toBeNull();
    expect(facultyStatus(inp({ consent: { status: "revoked", visibility: "full_timetable" } }))).toBeNull();
  });
  it("granted but not verified -> not shown", () => {
    expect(facultyStatus(inp({ person: { ...person, verified: false } }))).toBeNull();
  });
  it("granted with no visibility chosen -> not shown", () => {
    expect(facultyStatus(inp({ consent: { status: "granted", visibility: null } }))).toBeNull();
  });
  it("the list drops everyone who fails the check", () => {
    const shared = { termId: "T1", entries, calendar: [], date: "2026-12-08", time: "09:20" };
    const list = facultyList([
      { person, consent: vis("status_only"), away: [] },
      { person: { ...person, facultyCode: "NO1" }, consent: null, away: [] },
      { person: { ...person, facultyCode: "NO2", verified: false }, consent: vis("full_timetable"), away: [] },
    ], shared);
    expect(list.map((x) => x.facultyCode)).toEqual(["ABC"]);
    expect(facultyListResponse.safeParse({ items: list }).success).toBe(true);
  });
  it("the list can be filtered by name, code and department", () => {
    const shared = { termId: "T1", entries, calendar: [], date: "2026-12-08", time: "09:20" };
    const people = [{ person, consent: vis("status_only"), away: [] }];
    expect(facultyList(people, shared, { q: "teach" })).toHaveLength(1);
    expect(facultyList(people, shared, { q: "abc" })).toHaveLength(1);
    expect(facultyList(people, shared, { q: "nobody" })).toHaveLength(0);
    expect(facultyList(people, shared, { dept: "other" })).toHaveLength(0);
    expect(facultyList(people, shared, { dept: "TEST DEPT" })).toHaveLength(1);
  });
});

describe("privacy: what a student sees", () => {
  it("status_only: no room, no time, anywhere in the response", () => {
    const s = facultyStatus(inp({ consent: vis("status_only") }))!;
    expect(s.state).toBe("in_class");
    expect(s.label).toBe("In class");
    expect(JSON.stringify(s)).not.toMatch(/CR-03|09:50|Maths|room|until|today/);
    expect(contract.safeParse(s).success).toBe(true);
  });
  it("status_and_room: room and until, but not the day's classes", () => {
    const s = facultyStatus(inp({ consent: vis("status_and_room") }))!;
    expect(s).toMatchObject({ state: "in_class", room: "CR-03", until: "09:50", label: "In class · CR-03 · till 09:50" });
    expect(s).not.toHaveProperty("today");
    expect(contract.safeParse(s).success).toBe(true);
  });
  it("full_timetable: today's classes, only this teacher's, in order", () => {
    const s = facultyStatus(inp())!;
    if (s.visibility !== "full_timetable") throw new Error("wrong visibility");
    expect(s.today.map((c) => c.subject)).toEqual(["Maths", "Lab"]);
    expect(s.today[1].room).toBe("Chem Lab"); // lab: raw venue text is shown
    expect(contract.safeParse(s).success).toBe(true);
  });
});

describe("state", () => {
  it("no class right now -> No class scheduled (never 'free')", () => {
    const s = facultyStatus(inp({ time: "10:00", consent: vis("status_and_room") }))!;
    expect(s).toMatchObject({ state: "no_class", label: "No class scheduled", room: null, until: null });
    expect(JSON.stringify(s)).not.toMatch(/\b(free|empty|vacant)\b/i);
  });
  it("back-to-back: at the minute a class ends, the teacher is not in it", () => {
    expect(facultyStatus(inp({ time: "09:50" }))!.state).toBe("no_class");
    expect(facultyStatus(inp({ time: "09:00" }))!.state).toBe("in_class");
  });
  it("a lab class shows the raw venue as the room", () => {
    const s = facultyStatus(inp({ time: "11:10", consent: vis("status_and_room") }))!;
    expect(s).toMatchObject({ state: "in_class", room: "Chem Lab", until: "11:50" });
  });
  it("away beats the timetable, same-day end time", () => {
    const away = [{ fromAt: "2026-12-08T09:00:00+05:30", untilAt: "2026-12-08T15:00:00+05:30", note: "private note" }];
    const s = facultyStatus(inp({ away, consent: vis("status_and_room") }))!;
    expect(s).toMatchObject({ state: "away", label: "Away · until 3 pm", room: null, until: "15:00" });
    expect(JSON.stringify(s)).not.toMatch(/private note/);
    expect(contract.safeParse(s).success).toBe(true);
  });
  it("a mixed-case faculty code matches entries case-insensitively", () => {
    const s = facultyStatus(inp({
      person: { ...person, facultyCode: "ABTh" },
      entries: [entry({ start: "09:00", end: "09:50", facultyCodes: ["ABTH"], roomIds: ["CR-03"], subject: "Circuits" })],
    }))!;
    expect(s).toMatchObject({ state: "in_class", facultyCode: "ABTh", room: "CR-03" });
  });
  it("UTC away timestamps convert to college time (IST), including after 18:30 UTC", () => {
    // 09:30 UTC == 15:00 IST on 2026-12-08
    const sameDayUtc = [{ fromAt: "2026-12-08T03:30:00.000Z", untilAt: "2026-12-08T09:30:00.000Z", note: null }];
    const s1 = facultyStatus(inp({ away: sameDayUtc, date: "2026-12-08", time: "09:20", consent: vis("status_and_room") }))!;
    expect(s1).toMatchObject({ state: "away", label: "Away · until 3 pm", until: "15:00" });

    // 19:00 UTC on Dec 8 == 00:30 IST on Dec 9 (date boundary!)
    const crossesMidnight = [{ fromAt: "2026-12-08T12:00:00.000Z", untilAt: "2026-12-08T19:00:00.000Z", note: null }];
    const sBefore = facultyStatus(inp({ away: crossesMidnight, date: "2026-12-08", time: "18:00", consent: vis("status_and_room") }))!;
    expect(sBefore).toMatchObject({ state: "away", label: "Away · until 2026-12-09", until: null });

    const sAfter = facultyStatus(inp({ away: crossesMidnight, date: "2026-12-09", time: "00:10", consent: vis("status_and_room") }))!;
    expect(sAfter).toMatchObject({ state: "away", label: "Away · until 12:30 am", until: "00:30" });
  });
  it("away for several days", () => {
    const away = [{ fromAt: "2026-12-07T00:00:00+05:30", untilAt: "2026-12-10T18:00:00+05:30", note: null }];
    const s = facultyStatus(inp({ away, consent: vis("status_and_room") }))!;
    expect(s).toMatchObject({ state: "away", label: "Away · until 2026-12-10", until: null });
  });
  it("an away note that already ended or has not started is ignored", () => {
    const past = [{ fromAt: "2026-12-07T09:00:00+05:30", untilAt: "2026-12-08T09:10:00+05:30", note: null }];
    const future = [{ fromAt: "2026-12-08T09:30:00+05:30", untilAt: "2026-12-08T12:00:00+05:30", note: null }];
    expect(facultyStatus(inp({ away: past }))!.state).toBe("in_class");
    expect(facultyStatus(inp({ away: future }))!.state).toBe("in_class");
  });
  it("outside college hours and on Sunday", () => {
    expect(facultyStatus(inp({ time: "20:00" }))!.state).toBe("outside_hours");
    expect(facultyStatus(inp({ time: "08:00" }))!.state).toBe("outside_hours");
    expect(facultyStatus(inp({ date: "2026-12-13" }))!.state).toBe("outside_hours");
  });
  it("holiday: not in class even though the weekday has one", () => {
    const calendar = [{ date: "2026-12-08", kind: "holiday" as const, label: "Test Holiday", followsDay: null }];
    const s = facultyStatus(inp({ calendar }))!;
    expect(s.state).toBe("no_class");
    expect(s.label).toBe("No class scheduled · Test Holiday");
    if (s.visibility === "full_timetable") expect(s.today).toEqual([]);
  });
  it("swapped day uses the other weekday's classes", () => {
    const calendar = [{ date: "2026-12-12", kind: "teaching" as const, label: null, followsDay: "Tuesday" as const }];
    expect(facultyStatus(inp({ calendar, date: "2026-12-12" }))!.state).toBe("in_class");
  });
  it("UNVALIDATED rows and other terms do not count", () => {
    const bad = [entry({ status: "UNVALIDATED", start: null, end: null }), entry({ termId: "OLD" })];
    expect(facultyStatus(inp({ entries: bad }))!.state).toBe("no_class");
  });
});

describe("clock12", () => {
  it("formats", () => {
    expect([clock12("15:00"), clock12("15:30"), clock12("00:05"), clock12("12:00"), clock12("09:00")])
      .toEqual(["3 pm", "3:30 pm", "12:05 am", "12 pm", "9 am"]);
  });
});
