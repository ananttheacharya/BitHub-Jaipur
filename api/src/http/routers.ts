// Express routers for the classroom finder (M3) and faculty finder (M4).
// M3 routes (rooms, timetable, calendar) are public.
// M4 routes (/faculty*) require authentication (M0's requireUser), and /faculty/me* additionally checks faculty role.
//   app.use("/v2", v2Router({ rooms, faculty, ctx, getUser, requireUser }))
import express, { Router, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import * as h from "../handlers";

export interface HttpDeps {
  rooms: h.RoomsRepo;
  faculty: h.FacultyRepo;
  ctx: h.Ctx;
  /** The signed-in person for this request (from M0's requireUser), or null. */
  getUser: (req: Request) => h.User | null;
  /** Auth middleware applied ONLY to protected faculty routes (/faculty*). Defaults to requiring getUser(req) !== null. */
  requireUser?: RequestHandler;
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
  const requireAuth: RequestHandler = d.requireUser ?? ((req, res, next) => {
    if (!d.getUser(req)) {
      res.status(401).json({ error: { code: "NO_SESSION", message: "Sign in to view faculty status." } });
      return;
    }
    next();
  });
  const fac = Router();
  fac.use(requireAuth);
  fac.get("/", wrap((req) => h.getFacultyList(d.rooms, d.faculty, req.query, d.ctx)));
  fac.get("/me", wrap((req) => h.getMe(d.faculty, d.getUser(req), d.ctx)));
  fac.put("/me/consent", wrap((req) => h.putConsent(d.faculty, d.getUser(req), req.body, d.ctx)));
  fac.post("/me/away", wrap((req) => h.postAway(d.faculty, d.getUser(req), req.body, d.ctx)));
  fac.delete("/me/away/:id", wrap((req) => h.deleteAway(d.faculty, d.getUser(req), String(req.params.id), d.ctx)));
  fac.get("/:facultyCode/status", wrap((req) => h.getFacultyStatus(d.rooms, d.faculty, String(req.params.facultyCode), req.query, d.ctx)));
  r.use("/faculty", fac);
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
