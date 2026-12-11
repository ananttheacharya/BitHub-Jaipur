import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Entry, RoomInfo } from "../src/logic/types";

export { parseCsv } from "../src/import/csv";

export const repoFile = (...p: string[]) => readFileSync(join(process.cwd(), "..", ...p), "utf8");

export const rooms: RoomInfo[] = ["CR-01", "CR-02", "CR-03"].map((id) => ({
  classroomId: id, displayName: `Classroom ${id.slice(3)}`, building: null, floor: null, capacity: null,
}));

export function entry(p: Partial<Entry>): Entry {
  return {
    termId: "T1", course: "B.Tech CSE", semester: 5, section: null, day: "Tuesday",
    start: "10:00", end: "10:50", status: "CONFIRMED", subject: "Test Subject",
    facultyCodes: ["ABC"], venueRaw: "CR-01", roomIds: ["CR-01"], ...p,
  };
}
