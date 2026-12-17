// In-memory repos. Used by the tests, and handy for trying the handlers before MySQL is wired in.
import type { CalendarRow } from "../logic/calendar";
import type { Entry, RoomOverride } from "../logic/types";
import type { FacultyRecord, FacultyRepo, RoomsRepo, TermInfo } from "./repo";
import type { RoomWithType } from "./types";

export function memoryRoomsRepo(data: {
  term: TermInfo | null; rooms: RoomWithType[]; entries: Entry[]; calendar: CalendarRow[]; overrides?: RoomOverride[];
}): RoomsRepo {
  return {
    getActiveTerm: async () => data.term,
    listRooms: async () => data.rooms,
    listEntries: async (termId) => data.entries.filter((e) => e.termId === termId),
    listCalendar: async () => data.calendar,
    listOverrides: async () => data.overrides ?? [],
  };
}

export function memoryFacultyRepo(records: FacultyRecord[]): FacultyRepo {
  let nextId = 1;
  const norm = (s: string) => s.trim().toUpperCase();
  const find = (code: string) => records.find((r) => norm(r.person.facultyCode) === norm(code)) ?? null;
  return {
    listFaculty: async () => records,
    getByCode: async (code) => find(code),
    saveConsent: async (code, consent) => { const r = find(code); if (r) r.consent = consent; },
    addAway: async (code, away) => { const id = `A${nextId++}`; find(code)?.away.push({ ...away, id }); return id; },
    removeAway: async (code, id) => {
      const r = find(code);
      if (!r) return false;
      const i = r.away.findIndex((a) => a.id === id);
      if (i < 0) return false;
      r.away.splice(i, 1);
      return true;
    },
  };
}
