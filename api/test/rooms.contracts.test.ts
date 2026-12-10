// Every example response must satisfy its contract. If you change a contract,
// regenerate or edit the fixture in the same PR (tools/timetable/scripts/make_rooms_fixtures.py).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import * as c from "../src/contracts/rooms";

const dir = join(process.cwd(), "test", "fixtures", "rooms");
const cases: Array<[string, { safeParse: (v: unknown) => { success: boolean } }]> = [
  ["rooms.json", c.roomsResponse],
  ["free.json", c.freeRoomsResponse],
  ["free_holiday.json", c.freeRoomsResponse],
  ["day.json", c.roomDayResponse],
  ["grid.json", c.gridResponse],
  ["cohorts.json", c.cohortsResponse],
  ["timetable.json", c.timetableResponse],
  ["calendar.json", c.calendarResponse],
];

describe("rooms fixtures match their contracts", () => {
  it.each(cases)("%s", (file, schema) => {
    const json = JSON.parse(readFileSync(join(dir, file), "utf8"));
    expect(schema.safeParse(json).success).toBe(true);
  });

  it("free-room wording never says empty or vacant", () => {
    const text = readFileSync(join(dir, "free.json"), "utf8").toLowerCase();
    expect(text).not.toMatch(/\bempty\b|\bvacant\b/);
  });
});
