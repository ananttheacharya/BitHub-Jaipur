import path from "node:path";
import express, { Router } from "express";
import multer from "multer";
import { Webhook } from "svix";
import { ulid } from "ulid";
import { createRoleRequestBody, patchMeBody } from "../../contracts/platform";
import { createRequireUser, reqMeta, type AuthedRequest } from "../../auth/requireUser";
import { httpError } from "../../lib/errors";
import { getLocalMediaDir, saveImage } from "../../lib/media";
import { isInstituteEmail, type ProsperoStore } from "../../lib/store";
import { validate } from "../../lib/validate";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export function platformRouter(store: ProsperoStore): Router {
  const r = Router();
  const requireUser = createRequireUser(store);

  // Public health check
  r.get("/health", async (_req, res) => {
    const queued = store.emailOutbox.filter((e) => e.status === "queued");
    const oldestQueuedMs = queued.length
      ? Math.min(...queued.map((e) => Date.parse(e.createdAt)))
      : Date.now();
    const outboxLagSec = queued.length ? Math.max(0, Math.round((Date.now() - oldestQueuedMs) / 1000)) : 0;
    const rooms = await store.rooms.listRooms();
    res.json({
      ok: true,
      db: "connected",
      outboxLagSec,
      version: "2.0.0-prospero",
      subjects: Object.keys(store.subjectsSnapshot).length,
      rooms: rooms.length,
      clubs: store.clubs.filter((c) => !c.deletedAt && c.isActive).length,
    });
  });

  // Current user profile, roles, pending requests, notification prefs
  r.get("/me", requireUser(), (req: AuthedRequest, res) => {
    const user = store.getUserById(req.user!.id)!;
    const roles = store.getActiveRoles(user.id).map((roleRow) => ({
      id: roleRow.id,
      role: roleRow.role,
      clubId: roleRow.clubId,
      clubSlug: roleRow.clubSlug,
      facultyCode: roleRow.facultyCode,
      grantedAt: roleRow.grantedAt,
    }));
    const roleRequests = store.roleRequests.filter((rr) => rr.userId === user.id);
    const prefs = store.getOrCreateNotifPrefs(user.id);
    const followedClubSlugs = store.clubs
      .filter((c) => store.clubFollows.has(`${user.id}:${c.id}`))
      .map((c) => c.slug);

    res.json({
      user: {
        id: user.id,
        publicId: user.publicId,
        email: user.email,
        displayName: user.displayName,
        rollNo: user.rollNo,
        programmeCode: user.programmeCode,
        batchYear: user.batchYear,
        status: user.status,
        mfaVerified: req.user!.mfaVerified,
      },
      roles,
      roleRequests,
      notificationPrefs: { clubEmail: prefs.clubEmail },
      followedClubSlugs,
    });
  });

  r.patch("/me", requireUser(), validate({ body: patchMeBody }), (req: AuthedRequest, res) => {
    const user = store.getUserById(req.user!.id)!;
    const before = {
      displayName: user.displayName,
      rollNo: user.rollNo,
      programmeCode: user.programmeCode,
      batchYear: user.batchYear,
    };
    const b = req.body as Partial<typeof before>;
    if (b.displayName !== undefined) user.displayName = b.displayName;
    if (b.rollNo !== undefined) user.rollNo = b.rollNo;
    if (b.programmeCode !== undefined) user.programmeCode = b.programmeCode;
    if (b.batchYear !== undefined) user.batchYear = b.batchYear;

    store.audit({
      ...reqMeta(req),
      action: "user.profile.update",
      entityType: "user",
      entityId: user.publicId,
      before,
      after: {
        displayName: user.displayName,
        rollNo: user.rollNo,
        programmeCode: user.programmeCode,
        batchYear: user.batchYear,
      },
    });

    res.json({
      user: {
        publicId: user.publicId,
        email: user.email,
        displayName: user.displayName,
        rollNo: user.rollNo,
        programmeCode: user.programmeCode,
        batchYear: user.batchYear,
      },
    });
  });

  // Role verification requests (M0 — shared by M1 coordinator & M4 faculty)
  r.get("/me/role-requests", requireUser(), (req: AuthedRequest, res) => {
    const items = store.roleRequests.filter((rr) => rr.userId === req.user!.id);
    res.json({ items });
  });

  r.post(
    "/me/role-requests",
    requireUser(),
    validate({ body: createRoleRequestBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const user = store.getUserById(req.user!.id)!;
        const body = req.body;

        if (body.role === "coordinator") {
          const club = store.clubs.find(
            (c) => c.slug === body.clubSlug.toLowerCase() && !c.deletedAt && c.isActive
          );
          if (!club) throw httpError(404, "CLUB_NOT_FOUND", "No active club with that slug.");

          const dup = store.roleRequests.find(
            (rr) => rr.userId === user.id && rr.role === "coordinator" && rr.clubId === club.id && rr.status === "pending"
          );
          if (dup) {
            throw httpError(409, "DUPLICATE_REQUEST", "You already have a pending coordinator request for this club.");
          }

          const created = {
            id: store.nextId("roleRequests"),
            publicId: ulid(),
            userId: user.id,
            userEmail: user.email,
            userDisplayName: user.displayName,
            role: "coordinator" as const,
            clubId: club.id,
            clubSlug: club.slug,
            clubName: club.name,
            facultyCode: null,
            details: {
              position: body.position,
              rollNo: body.rollNo,
              evidence: body.evidence,
            },
            status: "pending" as const,
            reviewedBy: null,
            reviewedAt: null,
            reviewNote: null,
            createdAt: store.now().toISOString(),
          };
          store.roleRequests.unshift(created);
          store.audit({
            ...reqMeta(req),
            action: "role_request.create",
            entityType: "role_request",
            entityId: created.publicId,
            after: created,
          });
          res.status(201).json({ request: created });
          return;
        }

        // Faculty verification request
        const facultyCode = body.facultyCode.trim().toUpperCase();
        const dup = store.roleRequests.find(
          (rr) => rr.userId === user.id && rr.role === "faculty" && rr.facultyCode === facultyCode && rr.status === "pending"
        );
        if (dup) {
          throw httpError(409, "DUPLICATE_REQUEST", "You already have a pending faculty verification request.");
        }

        const created = {
          id: store.nextId("roleRequests"),
          publicId: ulid(),
          userId: user.id,
          userEmail: user.email,
          userDisplayName: user.displayName,
          role: "faculty" as const,
          clubId: null,
          clubSlug: null,
          clubName: null,
          facultyCode,
          details: {
            fullName: body.fullName,
            department: body.department,
          },
          status: "pending" as const,
          reviewedBy: null,
          reviewedAt: null,
          reviewNote: null,
          createdAt: store.now().toISOString(),
        };
        store.roleRequests.unshift(created);
        store.audit({
          ...reqMeta(req),
          action: "role_request.create",
          entityType: "role_request",
          entityId: created.publicId,
          after: created,
        });
        res.status(201).json({ request: created });
      } catch (err) {
        next(err);
      }
    }
  );

  r.delete("/me/role-requests/:id", requireUser(), (req: AuthedRequest, res, next) => {
    try {
      const target = store.roleRequests.find(
        (rr) => (rr.publicId === req.params.id || String(rr.id) === req.params.id) && rr.userId === req.user!.id
      );
      if (!target) throw httpError(404, "REQUEST_NOT_FOUND", "Role request not found.");
      if (target.status !== "pending") {
        throw httpError(409, "NOT_PENDING", "Only pending requests can be withdrawn.");
      }
      const before = { status: target.status };
      target.status = "withdrawn";
      store.audit({
        ...reqMeta(req),
        action: "role_request.withdraw",
        entityType: "role_request",
        entityId: target.publicId,
        before,
        after: { status: target.status },
      });
      res.json({ request: target });
    } catch (err) {
      next(err);
    }
  });

  // Media upload (byte-sniffed, sharp WebP re-encode, EXIF stripped)
  r.post("/media", requireUser(), upload.single("file"), async (req: AuthedRequest, res, next) => {
    try {
      const purposeRaw = String(req.body?.purpose || "lf_item");
      if (purposeRaw !== "event_poster" && purposeRaw !== "lf_item") {
        throw httpError(400, "VALIDATION", "purpose must be event_poster or lf_item.");
      }
      if (!req.file) {
        throw httpError(400, "MISSING_FILE", "Attach an image in the 'file' multipart field.");
      }
      const saved = await saveImage(req.file.buffer, purposeRaw, req.user!.id);
      store.media.set(saved.publicId, saved);
      store.audit({
        ...reqMeta(req),
        action: "media.upload",
        entityType: "media",
        entityId: saved.publicId,
        after: { mime: saved.mime, width: saved.width, height: saved.height, bytes: saved.bytes, purpose: saved.purpose },
      });
      res.status(201).json({ media: saved });
    } catch (err) {
      next(err);
    }
  });

  // Serve processed WebP uploads safely
  r.use(
    "/media/files",
    express.static(getLocalMediaDir(), {
      maxAge: "365d",
      immutable: true,
      setHeaders: (res) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
      },
    })
  );

  // Path A Clerk webhook (verified via svix)
  r.post("/auth/webhooks/clerk", (req, res, next) => {
    try {
      const secret = process.env.CLERK_WEBHOOK_SECRET;
      if (!secret || secret === "whsec_replace_me") {
        throw httpError(400, "WEBHOOK_NOT_CONFIGURED", "CLERK_WEBHOOK_SECRET is not configured.");
      }
      const svixId = req.header("svix-id");
      const svixTs = req.header("svix-timestamp");
      const svixSig = req.header("svix-signature");
      if (!svixId || !svixTs || !svixSig) {
        throw httpError(400, "INVALID_SIGNATURE", "Missing Svix webhook headers.");
      }
      const wh = new Webhook(secret);
      const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
      const event = wh.verify(rawBody, {
        "svix-id": svixId,
        "svix-timestamp": svixTs,
        "svix-signature": svixSig,
      }) as { type: string; data: Record<string, unknown> };

      if (event.type === "user.created" || event.type === "user.updated") {
        const emails = (event.data.email_addresses as Array<{ id: string; email_address: string }>) || [];
        const primary = emails.find((e) => e.id === event.data.primary_email_address_id) ?? emails[0];
        if (primary && isInstituteEmail(primary.email_address)) {
          const displayName = [event.data.first_name, event.data.last_name].filter(Boolean).join(" ").trim();
          store.upsertUserFromAuth({
            authProviderId: String(event.data.id),
            email: primary.email_address,
            displayName: displayName || primary.email_address.split("@")[0],
          });
        }
      } else if (event.type === "user.deleted") {
        const user = store.getUserByAuthId(String(event.data.id));
        if (user) {
          user.status = "suspended";
        }
      }
      res.json({ received: true });
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes("signature")) {
        next(httpError(400, "INVALID_SIGNATURE", "Webhook signature verification failed."));
        return;
      }
      next(err);
    }
  });

  // SES Bounce / Complaint hook
  r.post("/hooks/ses", (req, res) => {
    const body = req.body as { notificationType?: string; bounce?: { bouncedRecipients?: Array<{ emailAddress: string }> }; complaint?: { complainedRecipients?: Array<{ emailAddress: string }> } };
    const ts = store.now().toISOString();
    if (body?.notificationType === "Bounce" && body.bounce?.bouncedRecipients) {
      for (const rec of body.bounce.bouncedRecipients) {
        const email = rec.emailAddress.trim().toLowerCase();
        store.emailSuppressions.set(email, { email, reason: "bounce", at: ts });
      }
    } else if (body?.notificationType === "Complaint" && body.complaint?.complainedRecipients) {
      for (const rec of body.complaint.complainedRecipients) {
        const email = rec.emailAddress.trim().toLowerCase();
        store.emailSuppressions.set(email, { email, reason: "complaint", at: ts });
      }
    }
    res.json({ ok: true });
  });

  // One-click email unsubscribe (no session needed)
  r.get("/unsubscribe/:token", (req, res, next) => {
    try {
      const token = String(req.params.token || "").trim();
      for (const [userId, prefs] of store.notificationPrefs.entries()) {
        if (prefs.unsubscribeToken === token) {
          prefs.clubEmail = "off";
          const user = store.getUserById(userId);
          if (user) {
            store.emailSuppressions.set(user.email.toLowerCase(), {
              email: user.email.toLowerCase(),
              reason: "unsubscribe_all",
              at: store.now().toISOString(),
            });
          }
          res.json({ ok: true, message: "You have been unsubscribed from BitHub club emails." });
          return;
        }
      }
      throw httpError(404, "INVALID_TOKEN", "Unsubscribe link is invalid or expired.");
    } catch (err) {
      next(err);
    }
  });

  // Ensure path import used cleanly
  void path;
  return r;
}
