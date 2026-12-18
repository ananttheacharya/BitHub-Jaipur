// Which kind of day is a date? Uses the academic calendar (calendar_days) when we have a row,
// or treats unlisted dates within the loaded calendar span as normal weekdays (Sunday = no_class).
// Outside the covered calendar span (or when empty), calendarKnown = false with a warning.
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
    let minDate: string | null = null;
    let maxDate: string | null = null;
    for (const c of calendar) {
      if (minDate === null || c.date < minDate) minDate = c.date;
      if (maxDate === null || c.date > maxDate) maxDate = c.date;
    }
    const covered = minDate !== null && maxDate !== null && date >= minDate && date <= maxDate;
    if (weekday === "Sunday") {
      return { date, weekday, day: weekday, dayKind: "no_class", label: "Sunday", warning: null,
        calendarKnown: covered, classesRun: false };
    }
    if (covered) {
      return { date, weekday, day: weekday, dayKind: "teaching", label: null,
        warning: null, calendarKnown: true, classesRun: true };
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
