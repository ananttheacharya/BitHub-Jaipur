// The Express routers, called over real HTTP (supertest) with in-memory repos on the real timetable.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import request from "supertest";
import { describe, it, expect } from "vitest";
import { buildAliasIndex, parseAliasCsv } from "../src/logic/aliases";
import { prepareEntries, type RawRow } from "../src/logic/entries";
import * as h from "../src/handlers";
import { v2Router } from "../src/http/routers";
import { errorResponse } from "../src/contracts/rooms";
import { parseCsv, repoFile } from "./helpers";

const fx = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "test", "fixtures", "rooms", f), "utf8"));
const index = buildAliasIndex(parseAliasCsv(repoFile("tools", "timetable", "data", "venue_aliases.csv")));
const raw = parseCsv(repoFile("tools", "timetable", "data", "processed", "master_timetable.csv")) as unknown as RawRow[];
const free = fx("free.json");

function makeApp(opts: { broken?: boolean; customRequireUser?: boolean } = {}) {
  const errors: unknown[] = [];
  const rooms = h.memoryRoomsRepo({
    term: { id: "T", name: free.term, updatedAt: free.timetableUpdatedAt }, rooms: fx("rooms.json").rooms,
    entries: prepareEntries(raw, index, "T"), calendar: fx("calendar.json").days,
  });
  if (opts.broken) rooms.listRooms = async () => { throw new Error("database is down"); };
  const faculty = h.memoryFacultyRepo([{
    person: { facultyCode: "AAA", name: "Alice Visible", department: "Test", verified: true },
    email: "alice@example.com", userId: "u-AAA", away: [],
    consent: { status: "granted", visibility: "status_only", grantedAt: null, revokedAt: null, consentTextVersion: "v1" },
  }, {
    person: { facultyCode: "ABTh", name: "Mixed Case Faculty", department: "EEE", verified: true },
    email: "abth@example.com", userId: "u-ABTh", away: [],
    consent: { status: "granted", visibility: "status_only", grantedAt: null, revokedAt: null, consentTextVersion: "v1" },
  }, {
    person: { facultyCode: "BBB", name: "Bob Optedout", department: "Test", verified: true },
    email: "bob@example.com", userId: "u-BBB", away: [], consent: null,
  }]);
  const ctx: h.Ctx = { now: () => new Date("2026-12-08T09:45:00Z"), audit: () => {} };
  // tests pretend to be M0's requireUser: the signed-in person is sent in a header
  const getUser = (req: express.Request) => {
    const v = req.header("x-test-user");
    return v ? (JSON.parse(v) as h.User) : null;
  };
  const requireUser: express.RequestHandler | undefined = opts.customRequireUser
    ? (req, res, next) => {
        if (!getUser(req)) { res.status(401).json({ error: { code: "NO_SESSION", message: "M0 auth required." } }); return; }
        next();
      }
    : undefined;
  const app = express();
  app.use("/v2", v2Router({ rooms, faculty, ctx, getUser, requireUser, onError: (e) => errors.push(e) }));
  return { app, errors };
}
const bob = JSON.stringify({ userId: "u-BBB", role: "faculty", facultyCode: "BBB" });
const student = JSON.stringify({ userId: "u-STU", role: "student" });

describe("rooms over HTTP", () => {
  const { app } = makeApp();
  it("GET /v2/rooms/free returns the example response", async () => {
    const r = await request(app).get("/v2/rooms/free").query({ at: "2026-12-08T15:15:00+05:30", minutes: 50 });
    expect(r.status).toBe(200);
    expect(r.headers["content-type"]).toMatch(/json/);
    expect(r.body).toEqual(free);
  });
  it("every public M3 route answers without authentication (even when requireUser is configured)", async () => {
    const strictApp = makeApp({ customRequireUser: true }).app;
    for (const url of ["/v2/rooms", "/v2/rooms/grid?date=2026-12-08", "/v2/rooms/CR-01/day?date=2026-12-08",
      "/v2/timetable/cohorts", "/v2/timetable?course=B.Tech%20CSE&semester=5&section=A", "/v2/calendar?from=2026-12-01&to=2026-12-31"]) {
      expect((await request(strictApp).get(url)).status, url).toBe(200);
    }
  });
  it("composite venue blocks its named classroom (OD/CR 04 excludes CR-04 on Monday 15:15)", async () => {
    const r = await request(app).get("/v2/rooms/free").query({ at: "2026-12-07T15:15:00+05:30", minutes: 50 });
    expect(r.status).toBe(200);
    expect(r.body.rooms.map((x: { classroomId: string }) => x.classroomId)).not.toContain("CR-04");
  });
  it("bad input -> 400 in the contract's error shape", async () => {
    const r = await request(app).get("/v2/rooms/free").query({ minutes: 999 });
    expect(r.status).toBe(400);
    expect(errorResponse.safeParse(r.body).success).toBe(true);
  });
  it("unknown route -> 404 in the error shape", async () => {
    const r = await request(app).get("/v2/nope");
    expect(r.status).toBe(404);
    expect(errorResponse.safeParse(r.body).success).toBe(true);
  });
});

describe("faculty over HTTP", () => {
  const { app } = makeApp();
  it("unauthenticated requests to protected faculty routes are rejected with 401", async () => {
    for (const [method, url] of [
      ["get", "/v2/faculty"],
      ["get", "/v2/faculty/AAA/status"],
      ["get", "/v2/faculty/me"],
      ["put", "/v2/faculty/me/consent"],
      ["post", "/v2/faculty/me/away"],
      ["delete", "/v2/faculty/me/away/1"],
    ] as const) {
      const r = await request(app)[method](url);
      expect(r.status, `${method} ${url}`).toBe(401);
      expect(errorResponse.safeParse(r.body).success).toBe(true);
    }
  });
  it("list shows only the teacher who opted in", async () => {
    const r = await request(app).get("/v2/faculty").set("x-test-user", student);
    expect(r.status).toBe(200);
    expect(r.body.items.map((i: { facultyCode: string }) => i.facultyCode)).toEqual(["AAA", "ABTh"]);
  });
  it("mixed-case faculty codes resolve consistently across ABTh, ABTH, and abth", async () => {
    for (const c of ["ABTh", "ABTH", "abth"]) {
      const r = await request(app).get(`/v2/faculty/${c}/status`).set("x-test-user", student);
      expect(r.status, c).toBe(200);
      expect(r.body.facultyCode).toBe("ABTh");
    }
  });
  it("a teacher who has not opted in looks the same as one that does not exist", async () => {
    const a = await request(app).get("/v2/faculty/BBB/status").set("x-test-user", student);
    const b = await request(app).get("/v2/faculty/ZZZ/status").set("x-test-user", student);
    expect(a.status).toBe(404);
    expect(a.body).toEqual(b.body);
  });
  it("own screens need a signed-in faculty user", async () => {
    expect((await request(app).get("/v2/faculty/me")).status).toBe(401);
    expect((await request(app).get("/v2/faculty/me").set("x-test-user", student)).status).toBe(403);
    const me = await request(app).get("/v2/faculty/me").set("x-test-user", bob);
    expect(me.status).toBe(200);
    expect(me.body.consent.status).toBe("none");
  });
  it("opt in, see yourself in the list, add and delete an away note", async () => {
    const put = await request(app).put("/v2/faculty/me/consent").set("x-test-user", bob).send({ status: "granted", visibility: "status_only" });
    expect(put.status).toBe(200);
    expect((await request(app).get("/v2/faculty/BBB/status").set("x-test-user", student)).status).toBe(200);
    const add = await request(app).post("/v2/faculty/me/away").set("x-test-user", bob)
      .send({ fromAt: "2026-12-08T09:00:00+05:30", untilAt: "2026-12-08T17:00:00+05:30", note: "Meeting" });
    expect(add.status).toBe(201);
    const del = await request(app).delete(`/v2/faculty/me/away/${add.body.id}`).set("x-test-user", bob);
    expect(del.status).toBe(204);
    expect(del.text).toBe("");
    expect((await request(app).delete(`/v2/faculty/me/away/${add.body.id}`).set("x-test-user", bob)).status).toBe(404);
  });
  it("a body that is not JSON -> 400, too large -> 413", async () => {
    const bad = await request(app).put("/v2/faculty/me/consent").set("x-test-user", bob).set("content-type", "application/json").send("{nope");
    expect(bad.status).toBe(400);
    expect(errorResponse.safeParse(bad.body).success).toBe(true);
    const big = await request(app).post("/v2/faculty/me/away").set("x-test-user", bob).send({ note: "x".repeat(20000) });
    expect(big.status).toBe(413);
  });
});

describe("unexpected errors", () => {
  it("answer 500 without leaking details, and are reported", async () => {
    const { app, errors } = makeApp({ broken: true });
    const r = await request(app).get("/v2/rooms");
    expect(r.status).toBe(500);
    expect(r.body).toEqual({ error: { code: "INTERNAL", message: "Something went wrong." } });
    expect(JSON.stringify(r.body)).not.toMatch(/database is down/);
    expect(errors).toHaveLength(1);
  });
});
