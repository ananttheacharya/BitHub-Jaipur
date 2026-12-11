// Handlers = the code behind each endpoint. They know nothing about Express, login or the database:
// they take plain inputs, talk to a small "repo" interface, and return { status, body }.
// The api/ skeleton (M0) will call them from real routes and pass in real repos.
import { z } from "zod";
import type { RoomInfo } from "../logic/types";
import type { venueType } from "../contracts/rooms";

export type VenueType = z.infer<typeof venueType>;

export interface Ok<T> { status: number; body: T }
export interface ErrBody { error: { code: string; message: string; details?: unknown } }
export type Result<T> = Ok<T> | Ok<ErrBody>;

export const ok = <T>(body: T, status = 200): Ok<T> => ({ status, body });
export const fail = (status: number, code: string, message: string, details?: unknown): Ok<ErrBody> =>
  ({ status, body: { error: { code, message, ...(details === undefined ? {} : { details }) } } });

/** Validate a query/body with a zod schema; on failure return a 400 in the contract's error shape. */
export function parseOr400<S extends z.ZodTypeAny>(schema: S, input: unknown):
  { ok: true; data: z.infer<S> } | { ok: false; res: Ok<ErrBody> } {
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, res: fail(400, "INVALID_REQUEST", "The request is not valid.", r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }))) };
}

export interface Ctx {
  now: () => Date;
  newId: () => string;
  /** Record a sensitive change (consent, away notes). The skeleton's audit log plugs in here. */
  audit: (event: { actor: string; action: string; target: string; detail?: unknown }) => void;
}

/** The signed-in person, as the skeleton's requireUser will provide. */
export interface User { userId: string; role: "student" | "faculty" | "admin"; facultyCode?: string }

export type RoomWithType = RoomInfo & { venueType: VenueType };
