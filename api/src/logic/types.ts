import type { SlotStatus } from "./time";

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type DayName = (typeof DAY_NAMES)[number];
export type DayKind = "teaching" | "holiday" | "exam" | "no_class" | "event";

/** One timetable row, after the time and the venue have been understood. */
export interface Entry {
  termId: string;
  course: string;
  semester: number | null;
  section: string | null;
  day: DayName;
  start: string | null;          // "HH:MM", null when UNVALIDATED
  end: string | null;
  status: SlotStatus;
  subject: string;
  facultyCodes: string[];
  venueRaw: string;
  roomIds: string[];             // classrooms this row occupies (may be empty: labs, gym, online)
}

export interface RoomInfo {
  classroomId: string;
  displayName: string;
  building: string | null;
  floor: string | null;
  capacity: number | null;
}

/** A one-off change to a room on one date.
 *  blocked (default): the room is busy then (maintenance, exam seating).
 *  freed: the room's scheduled classes that overlap this window are cancelled (class called off). */
export interface RoomOverride {
  classroomId: string;
  date: string;
  start: string;
  end: string;
  kind?: "blocked" | "freed";
  reason: string | null;
}
