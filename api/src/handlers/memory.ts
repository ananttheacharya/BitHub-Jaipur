// In-memory repos. Used by the tests, and handy for trying the handlers before MySQL is wired in.
import type { CalendarRow } from "../logic/calendar";
import type { Entry, RoomOverride } from "../logic/types";
import type { FacultyRecord, FacultyRepo, RoomsRepo, TermInfo } from "./repo";
import type { RoomWithType } from "./types";

export type MemoryRoom = RoomWithType & { isSchedulableClassroom?: boolean };

export function memoryRoomsRepo(data: {
  term: TermInfo | null; rooms: MemoryRoom[]; extraRooms?: MemoryRoom[]; entries: Entry[]; calendar: CalendarRow[]; overrides?: RoomOverride[];
}): RoomsRepo {
  const allRooms = [...data.rooms, ...(data.extraRooms ?? [])];
  const stripSched = ({ isSchedulableClassroom: _s, ...r }: MemoryRoom): RoomWithType => r;
  return {
    getActiveTerm: async () => data.term,
    listRooms: async () => data.rooms.filter((r) => r.isSchedulableClassroom !== false).map(stripSched),
    getRoom: async (classroomId) => {
      const r = allRooms.find((x) => x.classroomId === classroomId);
      return r ? stripSched(r) : null;
    },
    listEntries: async (termId) => data.entries.filter((e) => e.termId === termId),
    listCalendar: async () => data.calendar,
    listOverrides: async () => data.overrides ?? [],
  };
}

const normCode = (code: string) => code.trim().toUpperCase();

export function memoryFacultyRepo(records: FacultyRecord[]): FacultyRepo {
  let nextId = 1;
  const find = (code: string) => records.find((r) => normCode(r.person.facultyCode) === normCode(code)) ?? null;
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
