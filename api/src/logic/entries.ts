// Raw timetable row (as in master_timetable.csv) -> Entry.
import { parseTimeRange } from "./time";
import { resolveVenue, type AliasIndex } from "./aliases";
import { DAY_NAMES, type DayName, type Entry } from "./types";

export interface RawRow {
  course: string;
  semester: string;
  section: string;
  day: string;
  time: string;
  subject: string;
  faculty_code: string;
  venue: string;
}

export interface PrepareOptions {
  /** A venue like "OD/CR 04" names a classroom among other places. true = treat that classroom as busy
   *  (the honest answer is "might be in use"). Decision still open with Harsh; default true. */
  compositeCountsAsBusy?: boolean;
}

export function splitFacultyCodes(raw: string): string[] {
  return raw.split(/[/,&+]/).map((c) => c.trim()).filter((c) => c !== "");
}

export function prepareEntries(rows: RawRow[], index: AliasIndex, termId: string, opts: PrepareOptions = {}): Entry[] {
  const compositeBusy = opts.compositeCountsAsBusy ?? true;
  return rows.map((r) => {
    const t = parseTimeRange(r.time);
    const v = resolveVenue(r.venue, index);
    const roomIds = v.composite && !compositeBusy ? [] : v.rooms;
    const day = (DAY_NAMES as readonly string[]).includes(r.day) ? (r.day as DayName) : null;
    return {
      termId,
      course: r.course,
      semester: /^\d+$/.test(r.semester) ? Number(r.semester) : null,
      section: r.section || null,
      // an unreadable day cannot be placed anywhere, so the row is marked UNVALIDATED
      day: day ?? "Monday",
      start: day ? t.start : null,
      end: day ? t.end : null,
      status: day ? t.status : "UNVALIDATED",
      subject: r.subject,
      facultyCodes: splitFacultyCodes(r.faculty_code),
      venueRaw: r.venue,
      roomIds,
    };
  });
}
