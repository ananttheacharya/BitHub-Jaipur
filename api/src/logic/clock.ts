// College time is India Standard Time (UTC+05:30, no daylight saving).
export interface CollegeClock { date: string; time: string }

/** A moment -> its calendar date and HH:MM in college time. */
export function collegeClock(d: Date): CollegeClock {
  const ist = new Date(d.getTime() + 330 * 60_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${ist.getUTCFullYear()}-${p(ist.getUTCMonth() + 1)}-${p(ist.getUTCDate())}`,
    time: `${p(ist.getUTCHours())}:${p(ist.getUTCMinutes())}`,
  };
}
