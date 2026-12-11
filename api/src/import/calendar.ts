// calendar.csv: date, kind, label, follows_day. One row per special date (holiday, exam, swapped day...).
// Every other date is a normal teaching day. Returns the good rows AND every problem, so the import can show
// all mistakes at once instead of stopping at the first.
import { parseCsv } from "./csv";
import { DAY_NAMES, type DayKind, type DayName } from "../logic/types";
import type { CalendarRow } from "../logic/calendar";

export interface CalendarProblem { line: number; message: string }
export interface CalendarParse { rows: CalendarRow[]; problems: CalendarProblem[] }

const KINDS: DayKind[] = ["teaching", "holiday", "exam", "no_class", "event"];
const REQUIRED = ["date", "kind", "label", "follows_day"];

function realDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function parseCalendarCsv(text: string): CalendarParse {
  const problems: CalendarProblem[] = [];
  const firstLine = text.split(/\r?\n/)[0] ?? "";
  const header = firstLine.split(",").map((h) => h.trim());
  const missing = REQUIRED.filter((h) => !header.includes(h));
  if (missing.length) return { rows: [], problems: [{ line: 1, message: `missing column(s): ${missing.join(", ")}` }] };

  const rows: CalendarRow[] = [];
  const seen = new Map<string, number>();
  parseCsv(text).forEach((r, i) => {
    const line = i + 2; // header is line 1
    const bad = (message: string) => problems.push({ line, message });
    const date = (r.date ?? "").trim();
    const kind = (r.kind ?? "").trim();
    const label = (r.label ?? "").trim();
    const follows = (r.follows_day ?? "").trim();
    let ok = true;
    if (!realDate(date)) { bad(`"${date}" is not a real date (use YYYY-MM-DD)`); ok = false; }
    else if (seen.has(date)) { bad(`${date} appears twice (first on line ${seen.get(date)})`); ok = false; }
    else seen.set(date, line);
    if (!KINDS.includes(kind as DayKind)) { bad(`kind "${kind}" must be one of: ${KINDS.join(", ")}`); ok = false; }
    else {
      if (kind !== "teaching" && label === "") { bad(`${kind} needs a label (for example the holiday name)`); ok = false; }
      if (follows !== "" && kind !== "teaching") { bad(`follows_day only makes sense for a teaching day, not ${kind}`); ok = false; }
      if (kind === "teaching" && follows === "" && label === "") { bad("a plain teaching day needs no row; remove it, or add follows_day for a swapped day"); ok = false; }
    }
    if (follows !== "" && !(DAY_NAMES as readonly string[]).includes(follows)) { bad(`follows_day "${follows}" must be a weekday name like Wednesday`); ok = false; }
    if (follows !== "" && ok && realDate(date)) {
      // "Saturday follows Wednesday": the date's own weekday must differ from the day it follows
      const [y, m, d] = date.split("-").map(Number);
      const wd = DAY_NAMES[(new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7];
      if (wd === follows) { bad(`${date} is already a ${wd}; follows_day ${follows} changes nothing`); ok = false; }
    }
    if (ok) rows.push({ date, kind: kind as DayKind, label: label || null, followsDay: (follows || null) as DayName | null });
  });
  return { rows, problems };
}
