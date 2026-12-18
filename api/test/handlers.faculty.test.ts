import { describe, it, expect } from "vitest";
import * as h from "../src/handlers";
import * as f from "../src/contracts/faculty";
import { errorResponse } from "../src/contracts/rooms";
import { entry } from "./helpers";

// 2026-12-08 is a Tuesday. "now" = 09:20 college time.
const NOW = "2026-12-08T09:20:00+05:30";
const events: Array<{ actor: string; action: string; target: string; detail?: unknown }> = [];
const ctx: h.Ctx = { now: () => new Date(NOW), audit: (e) => events.push(e) };

const rooms = h.memoryRoomsRepo({
  term: { id: "T1", name: "Test term", updatedAt: "2026-12-05T12:00:00+05:30" }, rooms: [], calendar: [],
  entries: [
    entry({ start: "09:00", end: "09:50", facultyCodes: ["AAA"], roomIds: ["CR-03"], venueRaw: "C3", subject: "Maths" }),
    entry({ start: "09:00", end: "09:50", facultyCodes: ["BBB"], roomIds: ["CR-04"], subject: "Physics" }),
    entry({ start: "09:00", end: "09:50", facultyCodes: ["CCC"], roomIds: ["CR-05"], subject: "Chem" }),
  ],
});

const rec = (code: string, name: string, over: Partial<h.FacultyRecord> = {}): h.FacultyRecord => ({
  person: { facultyCode: code, name, department: "Test Dept", verified: true },
  email: `${code.toLowerCase()}@example.com`, userId: `u-${code}`, consent: null, away: [], ...over,
});
const granted = (visibility: "status_only" | "status_and_room" | "full_timetable"): h.StoredConsent =>
  ({ status: "granted", visibility, grantedAt: "2026-12-01T10:00:00+05:30", revokedAt: null, consentTextVersion: "v1" });

const fresh = () => h.memoryFacultyRepo([
  rec("AAA", "Alice Visible", { consent: granted("status_and_room") }),
  rec("BBB", "Bob Optedout"),                                   // verified, never opted in
  rec("CCC", "Carol Unverified", { consent: granted("full_timetable"),
    person: { facultyCode: "CCC", name: "Carol Unverified", department: "Test Dept", verified: false } }),
]);
const asFaculty = (code: string): h.User => ({ userId: `u-${code}`, role: "faculty", facultyCode: code });
const errCode = (r: h.Result<unknown>) => (r.body as h.ErrBody).error.code;

describe("privacy", () => {
  it("the list shows only verified teachers who opted in", async () => {
    const r = (await h.getFacultyList(rooms, fresh(), {}, ctx)) as h.Ok<{ items: Array<{ facultyCode: string }> }>;
    expect(r.body.items.map((i) => i.facultyCode)).toEqual(["AAA"]);
    expect(f.facultyListResponse.safeParse(r.body).success).toBe(true);
  });
  it("unknown, not-opted-in and unverified teachers all get the identical 404", async () => {
    const repo = fresh();
    const answers = await Promise.all(["ZZZ", "BBB", "CCC"].map((c) => h.getFacultyStatus(rooms, repo, c, {}, ctx)));
    for (const a of answers) {
      expect(a.status).toBe(404);
      expect(errorResponse.safeParse(a.body).success).toBe(true);
    }
    expect(answers[1].body).toEqual(answers[0].body);
    expect(answers[2].body).toEqual(answers[0].body);
  });
  it("a visible teacher's status follows the chosen visibility; the code is case-insensitive (ABTh, ABTH, abth)", async () => {
    const r = await h.getFacultyStatus(rooms, fresh(), "aaa", {}, ctx);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ state: "in_class", room: "CR-03", until: "09:50", visibility: "status_and_room" });
    expect(f.facultyStatusResponse.safeParse(r.body).success).toBe(true);

    const mixedRepo = h.memoryFacultyRepo([rec("ABTh", "Mixed Case", { consent: granted("status_only") })]);
    for (const c of ["ABTh", "ABTH", "abth"]) {
      const m = await h.getFacultyStatus(rooms, mixedRepo, c, {}, ctx);
      expect(m.status, c).toBe(200);
      expect(m.body).toMatchObject({ facultyCode: "ABTh", state: "no_class" });
    }
    const me = await h.getMe(mixedRepo, { userId: "u-ABTh", role: "faculty", facultyCode: "abth" }, ctx);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ facultyCode: "ABTh" });
  });
  it("list filters by name and department", async () => {
    const repo = fresh();
    const none = (await h.getFacultyList(rooms, repo, { q: "zzz" }, ctx)) as h.Ok<{ items: unknown[] }>;
    expect(none.body.items).toHaveLength(0);
    const one = (await h.getFacultyList(rooms, repo, { q: "alice", dept: "Test Dept" }, ctx)) as h.Ok<{ items: unknown[] }>;
    expect(one.body.items).toHaveLength(1);
  });
  it("bad query -> 400; no timetable -> 503", async () => {
    expect((await h.getFacultyList(rooms, fresh(), { at: "later" }, ctx)).status).toBe(400);
    const empty = h.memoryRoomsRepo({ term: null, rooms: [], entries: [], calendar: [] });
    expect((await h.getFacultyStatus(empty, fresh(), "AAA", {}, ctx)).status).toBe(503);
  });
});

describe("a teacher's own screens", () => {
  it("only a verified faculty user can use them, and only for their own record", async () => {
    const repo = fresh();
    for (const user of [null, { userId: "s1", role: "student" } as h.User, asFaculty("AAA") && { userId: "someone-else", role: "faculty", facultyCode: "AAA" } as h.User]) {
      expect((await h.getMe(repo, user, ctx)).status).toBe(403);
      expect((await h.putConsent(repo, user, { status: "revoked" }, ctx)).status).toBe(403);
      expect((await h.postAway(repo, user, { fromAt: NOW, untilAt: "2026-12-08T12:00:00+05:30" }, ctx)).status).toBe(403);
      expect((await h.deleteAway(repo, user, "x", ctx)).status).toBe(403);
    }
  });
  it("GET me: consent 'none' before choosing, contract-valid", async () => {
    const r = await h.getMe(fresh(), asFaculty("BBB"), ctx);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ facultyCode: "BBB", fullName: "Bob Optedout", consent: { status: "none", visibility: null } });
    expect(f.facultyMeResponse.safeParse(r.body).success).toBe(true);
  });
  it("granting needs a visibility", async () => {
    const r = await h.putConsent(fresh(), asFaculty("BBB"), { status: "granted" }, ctx);
    expect(r.status).toBe(400);
  });
  it("grant -> now visible and audited; revoke -> gone again and audited", async () => {
    events.length = 0;
    const repo = fresh();
    const g = await h.putConsent(repo, asFaculty("BBB"), { status: "granted", visibility: "status_only" }, ctx);
    expect(g.status).toBe(200);
    expect(g.body).toMatchObject({ status: "granted", visibility: "status_only", revokedAt: null, consentTextVersion: "v1" });
    expect(f.consentRecord.safeParse(g.body).success).toBe(true);
    const seen = await h.getFacultyStatus(rooms, repo, "BBB", {}, ctx);
    expect(seen.body).toMatchObject({ state: "in_class", label: "In class", visibility: "status_only" });
    expect(JSON.stringify(seen.body)).not.toMatch(/CR-04|Physics|09:50/);

    const rv = await h.putConsent(repo, asFaculty("BBB"), { status: "revoked" }, ctx);
    expect(rv.body).toMatchObject({ status: "revoked", visibility: null });
    expect((await h.getFacultyStatus(rooms, repo, "BBB", {}, ctx)).status).toBe(404);
    expect(events.map((e) => e.action)).toEqual(["faculty.consent.granted", "faculty.consent.revoked"]);
    expect(events[0]).toMatchObject({ actor: "u-BBB", target: "BBB" });
  });
  it("away: add -> status shows away without the note; delete -> back to the timetable", async () => {
    events.length = 0;
    const repo = fresh();
    const add = await h.postAway(repo, asFaculty("AAA"), { fromAt: "2026-12-08T09:00:00+05:30", untilAt: "2026-12-08T15:00:00+05:30", note: "Private reason" }, ctx);
    expect(add.status).toBe(201);
    expect(f.awayEntry.safeParse(add.body).success).toBe(true);
    const st = await h.getFacultyStatus(rooms, repo, "AAA", {}, ctx);
    expect(st.body).toMatchObject({ state: "away", label: "Away · until 3 pm" });
    expect(JSON.stringify(st.body)).not.toMatch(/Private reason/);
    const me = (await h.getMe(repo, asFaculty("AAA"), ctx)) as h.Ok<{ away: Array<{ note: string }> }>;
    expect(me.body.away[0].note).toBe("Private reason"); // the teacher sees their own note

    const id = (add.body as { id: string }).id;
    expect((await h.deleteAway(repo, asFaculty("AAA"), id, ctx)).status).toBe(204);
    expect((await h.deleteAway(repo, asFaculty("AAA"), id, ctx)).status).toBe(404);
    expect((await h.getFacultyStatus(rooms, repo, "AAA", {}, ctx)).body).toMatchObject({ state: "in_class" });
    expect(events.map((e) => e.action)).toEqual(["faculty.away.added", "faculty.away.removed"]);
  });
  it("away: bad range and past ranges are rejected", async () => {
    const repo = fresh();
    expect((await h.postAway(repo, asFaculty("AAA"), { fromAt: NOW, untilAt: "2026-12-08T08:00:00+05:30" }, ctx)).status).toBe(400);
    const past = await h.postAway(repo, asFaculty("AAA"), { fromAt: "2026-12-07T09:00:00+05:30", untilAt: "2026-12-07T15:00:00+05:30" }, ctx);
    expect(errCode(past)).toBe("AWAY_IN_PAST");
    const long = await h.postAway(repo, asFaculty("AAA"), { fromAt: NOW, untilAt: "2026-12-08T12:00:00+05:30", note: "x".repeat(81) }, ctx);
    expect(long.status).toBe(400);
  });
  it("one teacher cannot delete another's away entry; invalid/non-numeric away ids are rejected safely", async () => {
    const repo = fresh();
    const add = await h.postAway(repo, asFaculty("AAA"), { fromAt: NOW, untilAt: "2026-12-08T12:00:00+05:30" }, ctx);
    const id = (add.body as { id: string }).id;
    const r = await h.deleteAway(repo, asFaculty("BBB"), id, ctx);
    expect(r.status).toBe(404);
    expect((await h.getMe(repo, asFaculty("AAA"), ctx) as h.Ok<{ away: unknown[] }>).body.away).toHaveLength(1);
    expect((await h.deleteAway(repo, asFaculty("AAA"), "   ", ctx)).status).toBe(400);
    expect((await h.deleteAway(repo, asFaculty("AAA"), "bad!id", ctx)).status).toBe(400);
    expect((await h.deleteAway(repo, asFaculty("AAA"), "abc", ctx)).status).toBe(404);
  });
});
