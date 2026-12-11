// Express routers for the classroom finder (M3) and faculty finder (M4).
// They only translate HTTP <-> handlers. Login and role checks are NOT here: mount them in the app
// (M0's requireUser) before these routers, and tell the routers who is signed in with `getUser`.
//   app.use("/v2", requireUser, v2Router({ rooms, faculty, ctx, getUser }))
import express, { Router, type NextFunction, type Request, type Response } from "express";
import * as h from "../handlers";

export interface HttpDeps {
  rooms: h.RoomsRepo;
  faculty: h.FacultyRepo;
  ctx: h.Ctx;
  /** The signed-in person for this request (from M0's requireUser), or null. */
  getUser: (req: Request) => h.User | null;
  /** Called for unexpected errors (log them). Optional. */
  onError?: (err: unknown, req: Request) => void;
}

type Handler = (req: Request) => Promise<h.Result<unknown>>;

function wrap(run: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    run(req).then((r) => {
      if (r.status === 204) res.status(204).end();
      else res.status(r.status).json(r.body);
    }).catch(next);
  };
}

export function roomsRouter(d: HttpDeps): Router {
  const r = Router();
  r.get("/rooms", wrap(() => h.getRooms(d.rooms)));
  r.get("/rooms/free", wrap((req) => h.getFreeRooms(d.rooms, req.query, d.ctx)));
  r.get("/rooms/grid", wrap((req) => h.getGrid(d.rooms, req.query)));
  r.get("/rooms/:classroomId/day", wrap((req) => h.getRoomDay(d.rooms, String(req.params.classroomId), req.query)));
  r.get("/timetable/cohorts", wrap(() => h.getCohorts(d.rooms)));
  r.get("/timetable", wrap((req) => h.getTimetable(d.rooms, req.query)));
  r.get("/calendar", wrap((req) => h.getCalendar(d.rooms, req.query)));
  return r;
}

export function facultyRouter(d: HttpDeps): Router {
  const r = Router();
  r.get("/faculty", wrap((req) => h.getFacultyList(d.rooms, d.faculty, req.query, d.ctx)));
  r.get("/faculty/me", wrap((req) => h.getMe(d.faculty, d.getUser(req), d.ctx)));
  r.put("/faculty/me/consent", wrap((req) => h.putConsent(d.faculty, d.getUser(req), req.body, d.ctx)));
  r.post("/faculty/me/away", wrap((req) => h.postAway(d.faculty, d.getUser(req), req.body, d.ctx)));
  r.delete("/faculty/me/away/:id", wrap((req) => h.deleteAway(d.faculty, d.getUser(req), String(req.params.id), d.ctx)));
  r.get("/faculty/:facultyCode/status", wrap((req) => h.getFacultyStatus(d.rooms, d.faculty, String(req.params.facultyCode), req.query, d.ctx)));
  return r;
}

/** Everything under /v2: JSON body parsing, both routers, and error answers in the contract's shape. */
export function v2Router(d: HttpDeps): Router {
  const r = Router();
  r.use(express.json({ limit: "10kb" }));
  r.use(roomsRouter(d));
  r.use(facultyRouter(d));
  r.use((req: Request, res: Response) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "No such endpoint." } });
  });
  r.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number })?.status;
    if (status === 400 || status === 413) {
      res.status(status).json({ error: { code: status === 413 ? "REQUEST_TOO_LARGE" : "INVALID_REQUEST", message: "The request body is not valid." } });
      return;
    }
    d.onError?.(err, req);
    res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong." } });
  });
  return r;
}
