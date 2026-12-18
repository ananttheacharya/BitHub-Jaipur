import type { CalendarRow } from "../logic/calendar";
import type { Away, Consent, FacultyPerson } from "../logic/faculty";
import type { Entry, RoomOverride } from "../logic/types";
import type { RoomWithType } from "./types";

export interface TermInfo { id: string; name: string; updatedAt: string }

/** What the rooms handlers need from storage. The real one reads MySQL (Drizzle) once M0 exists. */
export interface RoomsRepo {
  getActiveTerm(): Promise<TermInfo | null>;
  listRooms(): Promise<RoomWithType[]>;
  getRoom?(classroomId: string): Promise<RoomWithType | null>;
  listEntries(termId: string): Promise<Entry[]>;
  listCalendar(termId: string): Promise<CalendarRow[]>;
  listOverrides(termId: string): Promise<RoomOverride[]>;
}

export type StoredConsent = Consent & { grantedAt: string | null; revokedAt: string | null; consentTextVersion: string | null };

export interface FacultyRecord {
  person: FacultyPerson;
  email: string | null;
  userId: string | null;       // the verified account linked to this teacher
  consent: StoredConsent | null;
  away: Array<Away & { id: string }>;
}

export interface FacultyRepo {
  listFaculty(): Promise<FacultyRecord[]>;
  getByCode(code: string): Promise<FacultyRecord | null>;
  saveConsent(code: string, consent: StoredConsent): Promise<void>;
  /** Stores the away note and returns its id (the database picks it). */
  addAway(code: string, away: Away): Promise<string>;
  removeAway(code: string, id: string): Promise<boolean>;
}
