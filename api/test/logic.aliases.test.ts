import { describe, it, expect } from "vitest";
import { buildAliasIndex, parseAliasCsv, resolveVenue } from "../src/logic/aliases";
import { repoFile } from "./helpers";

const index = buildAliasIndex(parseAliasCsv(repoFile("tools", "timetable", "data", "venue_aliases.csv")));

describe("room name matching", () => {
  it("every spelling of room 3 is CR-03", () => {
    for (const s of ["C3", "C 3", "CR3", "CR 3", "CR 03", "CR-03", "cr-03", "  CR   03 "]) {
      expect(resolveVenue(s, index).rooms, s).toEqual(["CR-03"]);
    }
  });
  it("different rooms stay different", () => {
    expect(resolveVenue("C1", index).rooms).toEqual(["CR-01"]);
    expect(resolveVenue("C10", index).rooms).toEqual(["CR-10"]);
    expect(resolveVenue("C14", index).rooms).toEqual(["CR-14"]);
  });
  it("CL13 is read as CR-13 (a typo of CR13; lecture subjects, not a lab)", () => {
    for (const s of ["CL13", "CL 13", "CL-13"]) expect(resolveVenue(s, index).rooms, s).toEqual(["CR-13"]);
  });
  it("labs, gym and unknown names are not classrooms", () => {
    for (const s of ["VFX Lab", "CL-2", "CL-3", "CLab1", "A&M CR", "Chem Lab / Mech. Ws", "Online", "Campus", ""]) {
      expect(resolveVenue(s, index).rooms, s).toEqual([]);
    }
  });
  it("composite venues name the classroom among other places", () => {
    expect(resolveVenue("OD/CR 04", index)).toEqual({ rooms: ["CR-04"], composite: true });
    expect(resolveVenue("OD/GYM/CR04", index).rooms).toEqual(["CR-04"]);
    expect(resolveVenue("OD/C10", index).rooms).toEqual(["CR-10"]);
    expect(resolveVenue("GYM / OD1 / OD2 / CR 01", index).rooms).toEqual(["CR-01"]);
    expect(resolveVenue("GYM / Outdoor / OD2 / CR 05", index).rooms).toEqual(["CR-05"]);
  });
  it("only CR-01 to CR-14 exist in the alias file", () => {
    const ids = new Set([...index.exact.values()]);
    expect(ids.size).toBe(14);
  });
  it("a spelling that points to two rooms is rejected", () => {
    expect(() => buildAliasIndex([
      { alias_name: "X1", canonical_classroom_id: "CR-01" },
      { alias_name: "X-1", canonical_classroom_id: "CR-02" },
    ])).toThrow();
  });
});
