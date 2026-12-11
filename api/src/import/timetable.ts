// The timetable import, minus the database: read the merged CSV rows, check them, report, and compare with
// what is already stored. M0's runImport (dry run, apply, rollback) calls these and does the writing.
import { parseTimeRange } from "../logic/time";
import { resolveVenue, type AliasIndex } from "../logic/aliases";
import { splitFacultyCodes } from "../logic/entries";
import { DAY_NAMES, type DayName, type Entry } from "../logic/types";

export interface ImportRaw {
  course: string; semester: string; section: string; day: string; time: string; subject: string;
  faculty_code: string; venue: string; source_file?: string; source_row?: string;
}

/** An Entry plus what the database also keeps. */
export interface ImportRow extends Entry {
  timeRaw: string;
  sourceFile: string | null;
  sourceRow: number | null;
}

export interface ImportReport {
  rowsRead: number;
  counted: number;              // CONFIRMED + INFERRED
  confirmed: number;
  inferred: number;
  unvalidated: number;          // unreadable time or day: stored, never counted
  withClassroom: number;        // rows that occupy a CR room
  compositeVenues: number;      // rows like "OD/CR 04"
  distinctFacultyCodes: number;
  /** Venues that are not a CR room (labs, gym, online...), with how many rows. Look here for missing aliases. */
  nonClassroomVenues: Array<{ venue: string; rows: number }>;
  warnings: string[];
}

export interface PreparedImport { rows: ImportRow[]; report: ImportReport }

export function prepareTimetableImport(raw: ImportRaw[], index: AliasIndex, termId: string): PreparedImport {
  const warnings: string[] = [];
  const venues = new Map<string, number>();
  const codes = new Set<string>();
  let composite = 0;
  const rows: ImportRow[] = raw.map((r, i) => {
    const t = parseTimeRange(r.time);
    const v = resolveVenue(r.venue, index);
    const dayOk = (DAY_NAMES as readonly string[]).includes(r.day);
    const where = `${r.source_file ?? "row " + (i + 1)}${r.source_row ? ":" + r.source_row : ""}`;
    if (t.status === "UNVALIDATED") warnings.push(`${where}: cannot read time "${r.time}"`);
    if (!dayOk) warnings.push(`${where}: unknown day "${r.day}"`);
    if (v.composite) composite++;
    if (v.rooms.length === 0) venues.set(r.venue, (venues.get(r.venue) ?? 0) + 1);
    const facultyCodes = splitFacultyCodes(r.faculty_code);
    facultyCodes.forEach((c) => codes.add(c));
    return {
      termId, course: r.course, semester: /^\d+$/.test(r.semester) ? Number(r.semester) : null,
      section: r.section || null, day: (dayOk ? r.day : "Monday") as DayName,
      start: dayOk ? t.start : null, end: dayOk ? t.end : null, status: dayOk ? t.status : "UNVALIDATED",
      subject: r.subject, facultyCodes, venueRaw: r.venue,
      // a composite venue names its classroom among other places: that classroom counts as busy
      roomIds: v.rooms, timeRaw: r.time, sourceFile: r.source_file ?? null,
      sourceRow: r.source_row && /^\d+$/.test(r.source_row) ? Number(r.source_row) : null,
    };
  });
  const count = (s: string) => rows.filter((x) => x.status === s).length;
  const report: ImportReport = {
    rowsRead: rows.length, confirmed: count("CONFIRMED"), inferred: count("INFERRED"), unvalidated: count("UNVALIDATED"),
    counted: count("CONFIRMED") + count("INFERRED"), withClassroom: rows.filter((x) => x.roomIds.length > 0).length,
    compositeVenues: composite, distinctFacultyCodes: codes.size,
    nonClassroomVenues: [...venues].map(([venue, n]) => ({ venue, rows: n })).sort((a, b) => b.rows - a.rows || (a.venue < b.venue ? -1 : 1)),
    warnings,
  };
  return { rows, report };
}

// ---------- comparing with what is stored (the "dry run diff") ----------

export interface KeyFields {
  course: string; semester: number | null; section: string | null; day: string; timeRaw: string;
  subject: string; venueRaw: string; facultyCodes: string[];
}

/** Two rows are the same class when all of these match. A changed room or teacher is "removed + added". */
export const rowKey = (r: KeyFields): string =>
  [r.course, r.semester ?? "", r.section ?? "", r.day, r.timeRaw, r.subject, r.venueRaw, r.facultyCodes.join("+")].join("|");

export interface TimetableDiff {
  added: number;
  removed: number;
  unchanged: number;
  isNoop: boolean;
  /** A few examples so a human can eyeball the change before applying. */
  addedSamples: string[];
  removedSamples: string[];
}

/** Compare the rows already stored for a term with the rows about to be imported. Identical rows are counted one by one. */
export function diffTimetable(existing: KeyFields[], incoming: KeyFields[], sampleSize = 5): TimetableDiff {
  const have = new Map<string, number>();
  for (const e of existing) have.set(rowKey(e), (have.get(rowKey(e)) ?? 0) + 1);
  const added: string[] = [];
  let unchanged = 0;
  for (const n of incoming) {
    const k = rowKey(n);
    const left = have.get(k) ?? 0;
    if (left > 0) { have.set(k, left - 1); unchanged++; } else added.push(k);
  }
  const removed: string[] = [];
  for (const [k, n] of have) for (let i = 0; i < n; i++) removed.push(k);
  return { added: added.length, removed: removed.length, unchanged, isNoop: added.length === 0 && removed.length === 0,
    addedSamples: added.slice(0, sampleSize), removedSamples: removed.slice(0, sampleSize) };
}
