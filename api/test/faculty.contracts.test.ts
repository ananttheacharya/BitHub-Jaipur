// Faculty finder: every example response must satisfy its contract, and the privacy rules
// must be enforceable by the contract itself.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import * as c from "../src/contracts/faculty";

const dir = join(process.cwd(), "test", "fixtures", "faculty");
const read = (f: string) => JSON.parse(readFileSync(join(dir, f), "utf8"));

const cases: Array<[string, { safeParse: (v: unknown) => { success: boolean } }]> = [
  ["status_status_only.json", c.facultyStatusResponse],
  ["status_status_and_room.json", c.facultyStatusResponse],
  ["status_full_timetable.json", c.facultyStatusResponse],
  ["status_no_class.json", c.facultyStatusResponse],
  ["status_away.json", c.facultyStatusResponse],
  ["list.json", c.facultyListResponse],
  ["me.json", c.facultyMeResponse],
];

describe("faculty fixtures match their contracts", () => {
  it.each(cases)("%s", (file, schema) => {
    expect(schema.safeParse(read(file)).success).toBe(true);
  });
});

describe("privacy and wording rules", () => {
  it("status_only shows no room or until (extra fields are rejected)", () => {
    const leaky = { ...read("status_status_only.json"), room: "CR-03", until: "09:50" };
    expect(c.facultyStatus.safeParse(leaky).success).toBe(false);
  });
  it("status_and_room shows no timetable", () => {
    const leaky = { ...read("status_status_and_room.json"), today: [] };
    expect(c.facultyStatus.safeParse(leaky).success).toBe(false);
  });
  it("labels never say free", () => {
    for (const f of ["status_no_class.json", "status_away.json", "status_status_and_room.json"]) {
      expect(read(f).label.toLowerCase()).not.toMatch(/\bfree\b/);
    }
  });
  it("granting consent needs a visibility level", () => {
    expect(c.consentBody.safeParse({ status: "granted" }).success).toBe(false);
    expect(c.consentBody.safeParse({ status: "granted", visibility: "status_only" }).success).toBe(true);
    expect(c.consentBody.safeParse({ status: "revoked" }).success).toBe(true);
  });
  it("away note is at most 80 characters and the window must be forward", () => {
    const ok = { fromAt: "2026-12-09T09:00:00+05:30", untilAt: "2026-12-09T15:00:00+05:30" };
    expect(c.awayBody.safeParse(ok).success).toBe(true);
    expect(c.awayBody.safeParse({ ...ok, note: "x".repeat(81) }).success).toBe(false);
    expect(c.awayBody.safeParse({ fromAt: ok.untilAt, untilAt: ok.fromAt }).success).toBe(false);
  });
});
