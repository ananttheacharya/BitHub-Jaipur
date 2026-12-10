// Which kind of day is a date? Uses the academic calendar (calendar_days) when we have a row.
// With no row we assume a normal day and say so (calendarKnown = false). Sunday is never a teaching day.
import type { DayKind } from "./types";
import { DAY_NAMES } from "./types";
import type { DayName } from "./types";

export interface CalendarRow {
  date: string;                 // "YYYY-MM-DD"
  kind: DayKind;
  label: string | null;
  followsDay: DayName | null;   // "Saturday follows Wednesday"
}

export interface ResolvedDay {
  date: string;
  weekday: DayName;             // the real weekday of the date
  day: DayName;                 // the timetable day to use (after follows_day)
  dayKind: DayKind;
  label: string | null;
  warning: string | null;
  calendarKnown: boolean;
  classesRun: boolean;          // false on holidays, no-class days and Sundays
}

export function weekdayOf(date: string): DayName {
  const [y, m, d] = date.split("-").map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return DAY_NAMES[(js + 6) % 7];
}

export function resolveDay(date: string, calendar: CalendarRow[]): ResolvedDay {
  const weekday = weekdayOf(date);
  const row = calendar.find((c) => c.date === date);
  if (!row) {
    if (weekday === "Sunday") {
      return { date, weekday, day: weekday, dayKind: "no_class", label: "Sunday", warning: null,
        calendarKnown: false, classesRun: false };
    }
    return { date, weekday, day: weekday, dayKind: "teaching", label: null,
      warning: "Holiday list not loaded for this date. Showing the normal timetable.",
      calendarKnown: false, classesRun: true };
  }
  if (row.kind === "holiday" || row.kind === "no_class") {
    return { date, weekday, day: weekday, dayKind: row.kind, label: row.label, warning: null,
      calendarKnown: true, classesRun: false };
  }
  const day = row.followsDay ?? weekday;
  let warning: string | null = null;
  if (row.kind === "exam") warning = "Exams today. The timetable may not apply.";
  if (row.kind === "event") warning = "Event today. The timetable may not apply.";
  return { date, weekday, day, dayKind: row.kind, label: row.label, warning, calendarKnown: true,
    classesRun: true };
}
