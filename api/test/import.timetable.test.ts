import { describe, it, expect } from "vitest";
import { buildAliasIndex, parseAliasCsv } from "../src/logic/aliases";
import { diffTimetable, prepareTimetableImport, rowKey, type ImportRaw } from "../src/import/timetable";
import { parseCsv, repoFile } from "./helpers";

const index = buildAliasIndex(parseAliasCsv(repoFile("tools", "timetable", "data", "venue_aliases.csv")));
const raw = parseCsv(repoFile("tools", "timetable", "data", "processed", "master_timetable.csv")) as unknown as ImportRaw[];
const base = (o: Partial<ImportRaw> = {}): ImportRaw => ({ course: "BCA", semester: "1", section: "", day: "Tuesday",
  time: "10:00–10:50", subject: "Maths", faculty_code: "AAA", venue: "C3", ...o });

describe("import report on the real timetable", () => {
  const { rows, report } = prepareTimetableImport(raw, index, "T");
  it("matches the merge report: 711 rows, 393 confirmed, 318 inferred, none unreadable", () => {
    expect(report).toMatchObject({ rowsRead: 711, counted: 711, confirmed: 393, inferred: 318, unvalidated: 0, distinctFacultyCodes: 60 });
    expect(report.warnings).toEqual([]);
    expect(rows).toHaveLength(711);
  });
  it("counts rows in CR rooms, including 10 CL13 rows and 9 composite venues", () => {
    expect(report.compositeVenues).toBe(9);
    expect(report.withClassroom).toBe(521); // 502 plain + 10 (CL13 = CR-13) + 9 composite
  });
  it("lists the venues that are not classrooms, so missing aliases are easy to spot", () => {
    const names = report.nonClassroomVenues.map((v) => v.venue);
    expect(names).toContain("VFX Lab");
    expect(names).toContain("CL-2");
    expect(names).not.toContain("CL13");
    expect(report.nonClassroomVenues.reduce((n, v) => n + v.rows, 0)).toBe(711 - 521);
  });
});

describe("what the import reports for bad rows", () => {
  it("an unreadable time or day is kept, marked UNVALIDATED, and named in the warnings", () => {
    const { rows, report } = prepareTimetableImport([
      base({ time: "lunch", source_file: "a.csv", source_row: "7" }),
      base({ day: "Funday", source_file: "a.csv", source_row: "8" }),
      base(),
    ], index, "T");
    expect(report).toMatchObject({ rowsRead: 3, counted: 1, unvalidated: 2 });
    expect(report.warnings).toEqual(['a.csv:7: cannot read time "lunch"', 'a.csv:8: unknown day "Funday"']);
    expect(rows[0]).toMatchObject({ status: "UNVALIDATED", start: null, timeRaw: "lunch", sourceRow: 7 });
  });
  it("co-teachers are split into codes", () => {
    expect(prepareTimetableImport([base({ faculty_code: "NIS/RJA" })], index, "T").rows[0].facultyCodes).toEqual(["NIS", "RJA"]);
  });
});

describe("dry-run diff", () => {
  const first = prepareTimetableImport(raw, index, "T").rows;
  it("importing the same file twice changes nothing", () => {
    const again = prepareTimetableImport(raw, index, "T").rows;
    const d = diffTimetable(first, again);
    expect(d).toMatchObject({ added: 0, removed: 0, unchanged: 711, isNoop: true });
  });
  it("a corrected row shows as one removed and one added, with a sample of each", () => {
    const edited = raw.map((r, i) => (i === 5 ? { ...r, venue: "C9" } : r));
    const d = diffTimetable(first, prepareTimetableImport(edited, index, "T").rows);
    expect(d).toMatchObject({ added: 1, removed: 1, unchanged: 710, isNoop: false });
    expect(d.addedSamples[0]).toContain("C9");
    expect(d.removedSamples[0]).toBe(rowKey(first[5]));
  });
  it("an extra row and a missing row are counted", () => {
    const d = diffTimetable(first, [...first.slice(1), { ...first[0], subject: "Brand new" }]);
    expect(d).toMatchObject({ added: 1, removed: 1, unchanged: 710 });
  });
  it("identical rows inside one file are counted one by one, not merged", () => {
    const twice = [base(), base()];
    const rows = prepareTimetableImport(twice, index, "T").rows;
    expect(diffTimetable(rows, rows).unchanged).toBe(2);
    expect(diffTimetable(rows.slice(0, 1), rows)).toMatchObject({ added: 1, removed: 0 });
  });
  it("an empty term gets everything as added (next semester is a fresh import)", () => {
    expect(diffTimetable([], first)).toMatchObject({ added: 711, removed: 0, unchanged: 0 });
  });
});
