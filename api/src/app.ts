import crypto from "node:crypto";
import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createRequireUser, type AuthedRequest } from "./auth/requireUser";
import { facultyRouter, roomsRouter } from "./http/routers";
import { errorMiddleware } from "./lib/errors";
import { createSeededStore, type ProsperoStore } from "./lib/store";
import { platformRouter } from "./modules/platform/routes";
import { clubsRouter } from "./modules/clubs/routes";
import { lostFoundRouter } from "./modules/lostFound/routes";
import { subjectsRouter } from "./modules/subjects/routes";
import { adminRouter } from "./modules/admin/routes";

export interface CreateAppOptions {
  store?: ProsperoStore;
  disableRateLimit?: boolean;
}

export function createApp(opts: CreateAppOptions = {}): { app: Express; store: ProsperoStore } {
  const store = opts.store ?? createSeededStore();
  const requireUser = createRequireUser(store);
  const app = express();

  app.set("trust proxy", 1);

  // Request ID
  app.use((req: AuthedRequest, res, next) => {
    const id = req.header("x-request-id") || crypto.randomUUID();
    req.requestId = id;
    res.setHeader("x-request-id", id);
    next();
  });

  // Security headers
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  // CORS allowlist
  const allowedOrigins = new Set(
    (
      process.env.CORS_ORIGINS ||
      "https://bithub.co.in,https://www.bithub.co.in,http://localhost:3000,http://localhost:5173,http://localhost:5174"
    )
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.has(origin)) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
    })
  );

  // Global rate limit (60/min/IP in prod, higher/disabled in unit tests)
  if (!opts.disableRateLimit) {
    app.use(
      rateLimit({
        windowMs: 60_000,
        limit: process.env.NODE_ENV === "production" ? 60 : 600,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: { code: "RATE_LIMIT", message: "Too many requests. Please slow down." } },
      })
    );
  }

  // 100 kB JSON body cap
  app.use(express.json({ limit: "100kb" }));

  const v2 = express.Router();

  // M0 Platform (health, me, role-requests, webhooks, media, unsubscribe)
  v2.use(platformRouter(store));

  // M3 Classroom Finder — explicitly PUBLIC
  const roomDeps = {
    rooms: store.rooms,
    faculty: store.faculty,
    ctx: {
      now: store.now,
      audit: (e: { actor: string; action: string; target: string; detail?: unknown }) => {
        store.audit({
          actorUserId: /^\d+$/.test(e.actor) ? Number(e.actor) : null,
          action: e.action,
          entityType: "faculty",
          entityId: e.target,
          after: e.detail ?? null,
        });
      },
    },
    getUser: (req: AuthedRequest) => {
      if (!req.user) return null;
      const facRole = req.user.roles.find((r) => r.role === "faculty");
      return {
        userId: String(req.user.id),
        role: (facRole ? "faculty" : "student") as "student" | "faculty" | "admin",
        facultyCode: facRole?.facultyCode ?? undefined,
      };
    },
  };
  v2.use(roomsRouter(roomDeps));

  // M4 Faculty Finder — requires signed-in @bitmesra.ac.in account
  v2.use("/faculty", requireUser());
  v2.use(facultyRouter(roomDeps));

  // M1 Clubs & Events
  v2.use(clubsRouter(store));

  // M2 Lost & Found
  v2.use(lostFoundRouter(store));

  // M7 & M8 Subjects, Modules & Curated Lectures
  v2.use(subjectsRouter(store));

  // M12 Admin Gateway API
  v2.use("/admin", adminRouter(store));

  v2.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "No such /v2 endpoint." } });
  });

  app.use("/v2", v2);
  app.use(errorMiddleware);

  return { app, store };
}
