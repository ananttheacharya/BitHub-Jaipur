// Rooms / timetable / calendar handlers (M3). Each returns { status, body } and the body matches the contract.
import { z } from "zod";
import * as c from "../contracts/rooms";
import { collegeClock } from "../logic/clock";
import { freeRooms, roomDay, roomGrid } from "../logic/rooms";
import { DAY_NAMES } from "../logic/types";
import { fail, ok, parseOr400, type Ctx, type Result, type RoomWithType } from "./types";
import type { RoomsRepo, TermInfo } from "./repo";

const DAY_VIEWABLE_VENUE_TYPES = new Set<RoomWithType["venueType"]>([
  "CLASSROOM",
  "COMPUTER_LAB",
  "SPECIALIZED_LAB",
  "WORKSHOP",
  "DRAWING_HALL",
  "SEMINAR_HALL",
]);

const noTerm = () => fail(503, "TERM_NOT_LOADED", "No timetable has been imported yet.");

async function withTerm<T>(repo: RoomsRepo, run: (t: TermInfo) => Promise<Result<T>>): Promise<Result<T>> {
  const term = await repo.getActiveTerm();
  return term ? run(term) : noTerm();
}

export async function getRooms(repo: RoomsRepo): Promise<Result<z.infer<typeof c.roomsResponse>>> {
  return ok({ rooms: await repo.listRooms() });
}

export async function getFreeRooms(repo: RoomsRepo, query: unknown, ctx: Ctx): Promise<Result<z.infer<typeof c.freeRoomsResponse>>> {
  const q = parseOr400(c.freeRoomsQuery, query);
  if (!q.ok) return q.res;
  return withTerm(repo, async (term) => {
    const clock = collegeClock(q.data.at ? new Date(q.data.at) : ctx.now());
    const [rooms, entries, calendar, overrides] = await Promise.all([
      repo.listRooms(), repo.listEntries(term.id), repo.listCalendar(term.id), repo.listOverrides(term.id)]);
    return ok(freeRooms({ termId: term.id, termName: term.name, timetableUpdatedAt: term.updatedAt,
      entries, rooms: rooms.map(({ venueType: _v, ...r }) => r), calendar, overrides,
      date: clock.date, time: clock.time, minutes: q.data.minutes }));
  });
}

export async function getRoomDay(repo: RoomsRepo, classroomId: string, query: unknown): Promise<Result<z.infer<typeof c.roomDayResponse>>> {
  const q = parseOr400(c.roomDayQuery, query);
  if (!q.ok) return q.res;
  return withTerm(repo, async (term) => {
    const room = repo.getRoom
      ? await repo.getRoom(classroomId)
      : (await repo.listRooms()).find((r) => r.classroomId === classroomId) ?? null;
    if (!room || !DAY_VIEWABLE_VENUE_TYPES.has(room.venueType)) {
      return fail(404, "ROOM_NOT_FOUND", "No such classroom.");
    }
    const [entries, calendar, overrides] = await Promise.all([
      repo.listEntries(term.id), repo.listCalendar(term.id), repo.listOverrides(term.id)]);
    return ok(roomDay({ termId: term.id, entries, calendar, overrides, classroomId, date: q.data.date }));
  });
}

export async function getGrid(repo: RoomsRepo, query: unknown): Promise<Result<z.infer<typeof c.gridResponse>>> {
  const q = parseOr400(c.gridQuery, query);
  if (!q.ok) return q.res;
  return withTerm(repo, async (term) => {
    const [rooms, entries, calendar, overrides] = await Promise.all([
      repo.listRooms(), repo.listEntries(term.id), repo.listCalendar(term.id), repo.listOverrides(term.id)]);
    return ok(roomGrid({ termId: term.id, termName: term.name, timetableUpdatedAt: term.updatedAt,
      entries, rooms: rooms.map(({ venueType: _v, ...r }) => r), calendar, overrides, date: q.data.date }));
  });
}

export async function getCohorts(repo: RoomsRepo): Promise<Result<z.infer<typeof c.cohortsResponse>>> {
  return withTerm(repo, async (term) => {
    const seen = new Map<string, { course: string; semester: number | null; section: string | null }>();
    for (const e of await repo.listEntries(term.id)) {
      seen.set(`${e.course}|${e.semester}|${e.section}`, { course: e.course, semester: e.semester, section: e.section });
    }
    // plain character order (not locale order), so the list is the same on every machine
    const cmp = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
    const cohorts = [...seen.values()].sort((a, b) =>
      cmp(a.course, b.course) || (a.semester ?? 0) - (b.semester ?? 0) || cmp(a.section ?? "", b.section ?? ""));
    return ok({ cohorts });
  });
}

export async function getTimetable(repo: RoomsRepo, query: unknown): Promise<Result<z.infer<typeof c.timetableResponse>>> {
  const q = parseOr400(c.timetableQuery, query);
  if (!q.ok) return q.res;
  return withTerm(repo, async (term) => {
    const section = q.data.section ?? null;
    const rows = (await repo.listEntries(term.id)).filter((e) =>
      e.course === q.data.course && e.semester === q.data.semester && e.section === section);
    if (rows.length === 0) return fail(404, "COHORT_NOT_FOUND", "No timetable for that course, semester and section.");
    const order = (d: string) => (DAY_NAMES as readonly string[]).indexOf(d);
    rows.sort((a, b) => order(a.day) - order(b.day) || (a.start ?? "99:99").localeCompare(b.start ?? "99:99"));
    return ok({ course: q.data.course, semester: q.data.semester, section, term: term.name,
      timetableUpdatedAt: term.updatedAt,
      entries: rows.map((e) => ({ day: e.day, start: e.start, end: e.end, subject: e.subject,
        facultyCodes: e.facultyCodes, classroomId: e.roomIds[0] ?? null, venueRaw: e.venueRaw, status: e.status })) });
  });
}

export async function getCalendar(repo: RoomsRepo, query: unknown): Promise<Result<z.infer<typeof c.calendarResponse>>> {
  const q = parseOr400(c.calendarQuery, query);
  if (!q.ok) return q.res;
  if (q.data.to < q.data.from) return fail(400, "INVALID_REQUEST", "'to' must not be before 'from'.");
  return withTerm(repo, async (term) => {
    const days = (await repo.listCalendar(term.id))
      .filter((d) => d.date >= q.data.from && d.date <= q.data.to)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({ date: d.date, kind: d.kind, label: d.label, followsDay: d.followsDay }));
    return ok({ term: term.name, days });
  });
}
