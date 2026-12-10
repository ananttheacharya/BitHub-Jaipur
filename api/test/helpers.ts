import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Entry, RoomInfo } from "../src/logic/types";

/** Minimal CSV reader (handles "quoted, fields"). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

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
