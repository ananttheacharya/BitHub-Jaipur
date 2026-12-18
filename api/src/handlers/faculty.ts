// Faculty finder handlers (M4). PRIVACY: a teacher is visible only when verified AND consent = granted
// (the check lives in logic/faculty.ts). "Not found" and "not visible" give the SAME answer, so nobody can
// tell whether a teacher exists but has not opted in.
import { z } from "zod";
import * as f from "../contracts/faculty";
import { collegeClock } from "../logic/clock";
import { facultyList, facultyStatus } from "../logic/faculty";
import { fail, ok, parseOr400, type Ctx, type Ok, type Result, type User } from "./types";
import type { FacultyRecord, FacultyRepo, RoomsRepo, StoredConsent } from "./repo";

export const CONSENT_TEXT_VERSION = "v1";

const normalizeCode = (code: string) => code.trim().toUpperCase();
const awayIdParam = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/, "Invalid away entry id.");

const hidden = () => fail(404, "FACULTY_NOT_FOUND", "No such faculty member.");

async function timetableFor(rooms: RoomsRepo) {
  const term = await rooms.getActiveTerm();
  if (!term) return null;
  const [entries, calendar] = await Promise.all([rooms.listEntries(term.id), rooms.listCalendar(term.id)]);
  return { termId: term.id, entries, calendar };
}

export async function getFacultyList(rooms: RoomsRepo, fac: FacultyRepo, query: unknown, ctx: Ctx): Promise<Result<z.infer<typeof f.facultyListResponse>>> {
  const q = parseOr400(f.facultyListQuery, query);
  if (!q.ok) return q.res;
  const tt = await timetableFor(rooms);
  if (!tt) return fail(503, "TERM_NOT_LOADED", "No timetable has been imported yet.");
  const clock = collegeClock(q.data.at ? new Date(q.data.at) : ctx.now());
  const records = await fac.listFaculty();
  const items = facultyList(records.map((r) => ({ person: r.person, consent: r.consent, away: r.away })),
    { ...tt, date: clock.date, time: clock.time }, { q: q.data.q, dept: q.data.dept });
  return ok({ items });
}

export async function getFacultyStatus(rooms: RoomsRepo, fac: FacultyRepo, code: string, query: unknown, ctx: Ctx): Promise<Result<z.infer<typeof f.facultyStatusResponse>>> {
  const q = parseOr400(f.facultyStatusQuery, query);
  if (!q.ok) return q.res;
  const tt = await timetableFor(rooms);
  if (!tt) return fail(503, "TERM_NOT_LOADED", "No timetable has been imported yet.");
  const rec = await fac.getByCode(normalizeCode(code));
  if (!rec) return hidden();
  const clock = collegeClock(q.data.at ? new Date(q.data.at) : ctx.now());
  const s = facultyStatus({ person: rec.person, consent: rec.consent, away: rec.away, ...tt, date: clock.date, time: clock.time });
  return s ? ok(s) : hidden();
}

// ---------- the teacher's own screens ----------

async function ownRecord(fac: FacultyRepo, user: User | null): Promise<{ rec: FacultyRecord } | { res: Ok<ReturnType<typeof fail>["body"]> }> {
  const forbidden = { res: fail(403, "FORBIDDEN", "This is only for verified faculty.") };
  if (!user || user.role !== "faculty" || !user.facultyCode) return forbidden;
  const rec = await fac.getByCode(normalizeCode(user.facultyCode));
  if (!rec || rec.userId !== user.userId) return forbidden;
  return { rec };
}

const consentOut = (c: StoredConsent | null): z.infer<typeof f.consentRecord> => ({
  status: c?.status ?? "none", visibility: c?.visibility ?? null, grantedAt: c?.grantedAt ?? null,
  revokedAt: c?.revokedAt ?? null, consentTextVersion: c?.consentTextVersion ?? null,
});

export async function getMe(fac: FacultyRepo, user: User | null, ctx: Ctx): Promise<Result<z.infer<typeof f.facultyMeResponse>>> {
  const own = await ownRecord(fac, user);
  if ("res" in own) return own.res;
  const { rec } = own;
  if (!rec.email) return fail(409, "ACCOUNT_INCOMPLETE", "Your account has no email on file.");
  const now = ctx.now().getTime();
  return ok({
    facultyCode: rec.person.facultyCode, fullName: rec.person.name, department: rec.person.department,
    email: rec.email, consent: consentOut(rec.consent),
    away: rec.away.filter((a) => Date.parse(a.untilAt) > now)
      .map((a) => ({ id: a.id, fromAt: a.fromAt, untilAt: a.untilAt, note: a.note })),
  });
}

export async function putConsent(fac: FacultyRepo, user: User | null, body: unknown, ctx: Ctx): Promise<Result<z.infer<typeof f.consentRecord>>> {
  const own = await ownRecord(fac, user);
  if ("res" in own) return own.res;
  const b = parseOr400(f.consentBody, body);
  if (!b.ok) return b.res;
  const { rec } = own;
  const nowIso = ctx.now().toISOString();
  const next: StoredConsent = b.data.status === "granted"
    ? { status: "granted", visibility: b.data.visibility ?? null, grantedAt: nowIso, revokedAt: null,
        consentTextVersion: CONSENT_TEXT_VERSION }
    : { status: "revoked", visibility: null, grantedAt: rec.consent?.grantedAt ?? null, revokedAt: nowIso,
        consentTextVersion: rec.consent?.consentTextVersion ?? null };
  await fac.saveConsent(rec.person.facultyCode, next);
  ctx.audit({ actor: user!.userId, action: `faculty.consent.${next.status}`, target: rec.person.facultyCode,
    detail: { visibility: next.visibility, consentTextVersion: next.consentTextVersion } });
  return ok(consentOut(next));
}

export async function postAway(fac: FacultyRepo, user: User | null, body: unknown, ctx: Ctx): Promise<Result<z.infer<typeof f.awayEntry>>> {
  const own = await ownRecord(fac, user);
  if ("res" in own) return own.res;
  const b = parseOr400(f.awayBody, body);
  if (!b.ok) return b.res;
  if (Date.parse(b.data.untilAt) <= ctx.now().getTime()) return fail(400, "AWAY_IN_PAST", "The away period has already ended.");
  const away = { fromAt: b.data.fromAt, untilAt: b.data.untilAt, note: b.data.note ?? null };
  const entry = { id: await fac.addAway(own.rec.person.facultyCode, away), ...away };
  ctx.audit({ actor: user!.userId, action: "faculty.away.added", target: own.rec.person.facultyCode,
    detail: { id: entry.id, fromAt: entry.fromAt, untilAt: entry.untilAt } });
  return ok(entry, 201);
}

export async function deleteAway(fac: FacultyRepo, user: User | null, id: string, ctx: Ctx): Promise<Result<null>> {
  const own = await ownRecord(fac, user);
  if ("res" in own) return own.res;
  const parsedId = parseOr400(awayIdParam, id);
  if (!parsedId.ok) return parsedId.res;
  const removed = await fac.removeAway(own.rec.person.facultyCode, parsedId.data);
  if (!removed) return fail(404, "AWAY_NOT_FOUND", "No such away entry.");
  ctx.audit({ actor: user!.userId, action: "faculty.away.removed", target: own.rec.person.facultyCode, detail: { id: parsedId.data } });
  return ok(null, 204);
}
