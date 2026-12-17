import crypto from "node:crypto";
import { Router } from "express";
import { ulid } from "ulid";
import { z } from "zod";
import {
  adminCreateClubBody,
  adminPatchClubBody,
  takedownEventBody,
} from "../../contracts/clubs";
import { adminHandleReportBody, adminRemoveLfBody } from "../../contracts/lostFound";
import {
  grantRoleBody,
  pendingActionDecisionBody,
  reviewRoleRequestBody,
  suspendUserBody,
} from "../../contracts/platform";
import { createRequireUser, reqMeta, type AuthedRequest } from "../../auth/requireUser";
import { httpError } from "../../lib/errors";
import type { ImportBatchRow, ProsperoStore } from "../../lib/store";
import { validate } from "../../lib/validate";

const roomOverrideBody = z.object({
  classroomId: z.string().trim().min(2).max(16),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  kind: z.enum(["blocked", "freed"]),
  reason: z.string().trim().min(3).max(255),
}).strict();

const importBody = z.object({
  fileName: z.string().trim().min(1).max(255),
  csvText: z.string().min(1).max(2_000_000),
}).strict();

const toggleEmailFlagBody = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(5).max(300),
}).strict();

export function adminRouter(store: ProsperoStore): Router {
  const r = Router();
  const requireUser = createRequireUser(store);

  const requireOrganizerMfa = requireUser({ role: ["organizer", "admin"], mfa: true });
  const requireAdminMfa = requireUser({ role: "admin", mfa: true });

  // ---- Overview ----
  r.get("/overview", requireOrganizerMfa, async (_req, res) => {
    const rooms = await store.rooms.listRooms();
    const queued = store.emailOutbox.filter((e) => e.status === "queued");
    const failed = store.emailOutbox.filter((e) => e.status === "failed");
    const sent = store.emailOutbox.filter((e) => e.status === "sent");
    const oldestQueued = queued.length ? Math.min(...queued.map((e) => Date.parse(e.createdAt))) : Date.now();
    const lagSec = queued.length ? Math.max(0, Math.round((Date.now() - oldestQueued) / 1000)) : 0;

    res.json({
      queues: {
        roleRequests: store.roleRequests.filter((rr) => rr.status === "pending").length,
        lfReports: store.lfReports.filter((rep) => rep.status === "open").length,
        pendingActions: store.pendingActions.filter((pa) => pa.status === "pending").length,
        unavailableVideos: store.videos.filter((v) => !v.isAvailable).length,
      },
      outbox: {
        queued: queued.length,
        failed: failed.length,
        sentLast24h: sent.length,
        lagSec,
      },
      emailFlag: store.featureClubEmail,
      lastImport: store.importBatches[0] ?? null,
      counts: {
        users: store.users.length,
        clubs: store.clubs.filter((c) => !c.deletedAt).length,
        events: store.clubEvents.filter((e) => !e.deletedAt && e.status === "published").length,
        lfItems: store.lfItems.filter((i) => !i.deletedAt && i.status === "open").length,
        rooms: rooms.length,
        facultyConsented: store.facultyRecords.filter((f) => f.person.verified && f.consent?.status === "granted").length,
      },
    });
  });

  // ---- Verification Queue (M0 role_requests) ----
  r.get("/role-requests", requireOrganizerMfa, (req, res) => {
    const role = req.query.role ? String(req.query.role) : null;
    const status = req.query.status ? String(req.query.status) : null;
    const items = store.roleRequests.filter((rr) => {
      if (role && role !== "all" && rr.role !== role) return false;
      if (status && status !== "all" && rr.status !== status) return false;
      return true;
    });
    res.json({ items });
  });

  r.post(
    "/role-requests/:id/approve",
    requireOrganizerMfa,
    validate({ body: reviewRoleRequestBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const rr = store.roleRequests.find(
          (x) => x.publicId === req.params.id || String(x.id) === req.params.id
        );
        if (!rr) throw httpError(404, "REQUEST_NOT_FOUND", "Role request not found.");
        if (rr.status !== "pending") {
          throw httpError(409, "ALREADY_REVIEWED", "Role request is no longer pending.");
        }

        const before = { status: rr.status };
        const ts = store.now().toISOString();
        rr.status = "approved";
        rr.reviewedBy = req.user!.id;
        rr.reviewedAt = ts;
        rr.reviewNote = req.body.note ?? "Approved via verification queue";

        // Grant exact user_roles row (idempotent check)
        const existingRole = store.userRoles.find(
          (ur) =>
            ur.userId === rr.userId &&
            ur.role === rr.role &&
            ur.clubId === rr.clubId &&
            ur.facultyCode === rr.facultyCode &&
            ur.revokedAt === null
        );
        if (!existingRole) {
          store.userRoles.push({
            id: store.nextId("userRoles"),
            userId: rr.userId,
            role: rr.role,
            clubId: rr.clubId,
            clubSlug: rr.clubSlug,
            facultyCode: rr.facultyCode,
            grantedBy: req.user!.id,
            grantedAt: ts,
            revokedBy: null,
            revokedAt: null,
            reason: rr.reviewNote,
          });
        }

        // If faculty request, link faculty record and mark verified
        if (rr.role === "faculty" && rr.facultyCode) {
          const code = rr.facultyCode.toUpperCase();
          const requester = store.getUserById(rr.userId);
          const existingFac = store.facultyRecords.find((f) => f.person.facultyCode.toUpperCase() === code);
          const fullName = String(rr.details.fullName || requester?.displayName || code);
          const department = String(rr.details.department || "BIT Jaipur");
          if (existingFac) {
            existingFac.person.name = fullName;
            existingFac.person.department = department;
            existingFac.person.verified = true;
            existingFac.userId = String(rr.userId);
            existingFac.email = requester?.email ?? existingFac.email;
          } else {
            store.facultyRecords.push({
              person: { facultyCode: code, name: fullName, department, verified: true },
              email: requester?.email ?? null,
              userId: String(rr.userId),
              consent: null,
              away: [],
            });
          }
        }

        store.queueEmail({
          toEmail: rr.userEmail,
          template: "role_request_approved",
          vars: { role: rr.role, clubName: rr.clubName, facultyCode: rr.facultyCode, note: rr.reviewNote },
          category: "system",
        });

        store.audit({
          ...reqMeta(req),
          action: "role_request.approve",
          entityType: "role_request",
          entityId: rr.publicId,
          before,
          after: { status: rr.status, role: rr.role, clubSlug: rr.clubSlug, facultyCode: rr.facultyCode },
          reason: rr.reviewNote,
        });

        res.json({ request: rr });
      } catch (err) {
        next(err);
      }
    }
  );

  r.post(
    "/role-requests/:id/reject",
    requireOrganizerMfa,
    validate({ body: reviewRoleRequestBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const rr = store.roleRequests.find(
          (x) => x.publicId === req.params.id || String(x.id) === req.params.id
        );
        if (!rr) throw httpError(404, "REQUEST_NOT_FOUND", "Role request not found.");
        if (rr.status !== "pending") {
          throw httpError(409, "ALREADY_REVIEWED", "Role request is no longer pending.");
        }
        const before = { status: rr.status };
        rr.status = "rejected";
        rr.reviewedBy = req.user!.id;
        rr.reviewedAt = store.now().toISOString();
        rr.reviewNote = req.body.note ?? "Rejected";

        store.queueEmail({
          toEmail: rr.userEmail,
          template: "role_request_rejected",
          vars: { role: rr.role, note: rr.reviewNote },
          category: "system",
        });

        store.audit({
          ...reqMeta(req),
          action: "role_request.reject",
          entityType: "role_request",
          entityId: rr.publicId,
          before,
          after: { status: rr.status },
          reason: rr.reviewNote,
        });
        res.json({ request: rr });
      } catch (err) {
        next(err);
      }
    }
  );

  // ---- Users & Roles (Admin only) ----
  r.get("/users", requireAdminMfa, (req, res) => {
    const q = req.query.q ? String(req.query.q).trim().toLowerCase() : "";
    const items = store.users
      .filter((u) => !q || u.email.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q) || (u.rollNo ?? "").toLowerCase().includes(q))
      .map((u) => ({
        ...u,
        roles: store.getActiveRoles(u.id),
      }));
    res.json({ items });
  });

  r.get("/users/:id", requireAdminMfa, (req, res, next) => {
    try {
      const u = store.users.find((x) => x.publicId === req.params.id || String(x.id) === req.params.id);
      if (!u) throw httpError(404, "USER_NOT_FOUND", "User not found.");
      res.json({
        user: u,
        roles: store.getActiveRoles(u.id),
        roleRequests: store.roleRequests.filter((rr) => rr.userId === u.id),
        audit: store.auditLog.filter((a) => a.actorUserId === u.id || a.entityId === u.publicId).slice(0, 50),
      });
    } catch (err) {
      next(err);
    }
  });

  r.post(
    "/users/:id/roles",
    requireAdminMfa,
    validate({ body: grantRoleBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const target = store.users.find((x) => x.publicId === req.params.id || String(x.id) === req.params.id);
        if (!target) throw httpError(404, "USER_NOT_FOUND", "User not found.");
        const { role, clubSlug, facultyCode, reason } = req.body;

        // Four-eyes rule: granting admin creates a pending_action that a SECOND admin must approve
        if (role === "admin") {
          const ts = store.now().toISOString();
          const pa = {
            id: store.nextId("pendingActions"),
            publicId: ulid(),
            kind: "grant_admin" as const,
            payload: { targetUserId: target.id, targetEmail: target.email, reason },
            requestedBy: req.user!.id,
            requestedByEmail: req.user!.email,
            requestedAt: ts,
            expiresAt: new Date(store.now().getTime() + 72 * 3_600_000).toISOString(),
            approvedBy: null,
            approvedAt: null,
            status: "pending" as const,
            note: reason,
          };
          store.pendingActions.unshift(pa);
          store.audit({
            ...reqMeta(req),
            action: "pending_action.create",
            entityType: "pending_action",
            entityId: pa.publicId,
            after: pa,
            reason,
          });
          res.status(202).json({ pendingAction: pa, message: "Granting admin requires approval by a second admin." });
          return;
        }

        let clubId: number | null = null;
        let resolvedClubSlug: string | null = null;
        if (role === "coordinator") {
          const club = store.clubs.find((c) => c.slug === (clubSlug || "").toLowerCase());
          if (!club) throw httpError(400, "VALIDATION", "Valid clubSlug required for coordinator role.");
          clubId = club.id;
          resolvedClubSlug = club.slug;
        }

        const roleRow = {
          id: store.nextId("userRoles"),
          userId: target.id,
          role,
          clubId,
          clubSlug: resolvedClubSlug,
          facultyCode: facultyCode ? facultyCode.toUpperCase() : null,
          grantedBy: req.user!.id,
          grantedAt: store.now().toISOString(),
          revokedBy: null,
          revokedAt: null,
          reason,
        };
        store.userRoles.push(roleRow);
        store.audit({
          ...reqMeta(req),
          action: "user_role.grant",
          entityType: "user",
          entityId: target.publicId,
          after: roleRow,
          reason,
        });
        res.status(201).json({ role: roleRow });
      } catch (err) {
        next(err);
      }
    }
  );

  r.delete("/users/:id/roles/:roleId", requireAdminMfa, (req: AuthedRequest, res, next) => {
    try {
      const target = store.users.find((x) => x.publicId === req.params.id || String(x.id) === req.params.id);
      if (!target) throw httpError(404, "USER_NOT_FOUND", "User not found.");
      const roleRow = store.userRoles.find(
        (ur) => ur.userId === target.id && String(ur.id) === String(req.params.roleId) && ur.revokedAt === null
      );
      if (!roleRow) throw httpError(404, "ROLE_NOT_FOUND", "Active role not found.");

      roleRow.revokedBy = req.user!.id;
      roleRow.revokedAt = store.now().toISOString();
      store.audit({
        ...reqMeta(req),
        action: "user_role.revoke",
        entityType: "user",
        entityId: target.publicId,
        before: { role: roleRow.role, clubSlug: roleRow.clubSlug },
        after: { revokedAt: roleRow.revokedAt },
        reason: String(req.body?.reason || "Revoked by admin"),
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  r.post(
    "/users/:id/suspend",
    requireAdminMfa,
    validate({ body: suspendUserBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const target = store.users.find((x) => x.publicId === req.params.id || String(x.id) === req.params.id);
        if (!target) throw httpError(404, "USER_NOT_FOUND", "User not found.");
        const before = { status: target.status };
        target.status = "suspended";
        store.audit({
          ...reqMeta(req),
          action: "user.suspend",
          entityType: "user",
          entityId: target.publicId,
          before,
          after: { status: target.status },
          reason: req.body.reason,
        });
        res.json({ user: target });
      } catch (err) {
        next(err);
      }
    }
  );

  r.post("/users/:id/unsuspend", requireAdminMfa, (req: AuthedRequest, res, next) => {
    try {
      const target = store.users.find((x) => x.publicId === req.params.id || String(x.id) === req.params.id);
      if (!target) throw httpError(404, "USER_NOT_FOUND", "User not found.");
      const before = { status: target.status };
      target.status = "active";
      store.audit({
        ...reqMeta(req),
        action: "user.unsuspend",
        entityType: "user",
        entityId: target.publicId,
        before,
        after: { status: target.status },
      });
      res.json({ user: target });
    } catch (err) {
      next(err);
    }
  });

  // ---- Clubs Admin CRUD + Event Takedown ----
  r.get("/clubs", requireOrganizerMfa, (_req, res) => {
    const items = store.clubs
      .filter((c) => !c.deletedAt)
      .map((c) => {
        const coordinators = store.userRoles
          .filter((ur) => ur.role === "coordinator" && ur.clubId === c.id && ur.revokedAt === null)
          .map((ur) => {
            const u = store.getUserById(ur.userId);
            return {
              roleId: ur.id,
              userId: ur.userId,
              displayName: u?.displayName ?? "Unknown",
              email: u?.email ?? "",
              grantedAt: ur.grantedAt,
            };
          });
        const eventsCount = store.clubEvents.filter((e) => e.clubId === c.id && !e.deletedAt).length;
        return { ...c, coordinators, eventsCount };
      });
    res.json({ items });
  });

  r.post(
    "/clubs",
    requireAdminMfa,
    validate({ body: adminCreateClubBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const b = req.body;
        if (store.clubs.some((c) => c.slug === b.slug && !c.deletedAt)) {
          throw httpError(409, "SLUG_TAKEN", "A club with this slug already exists.");
        }
        const created = {
          id: store.nextId("clubs"),
          publicId: ulid(),
          slug: b.slug,
          name: b.name,
          tagline: b.tagline || "BIT Jaipur Campus Society",
          shortDesc: b.shortDesc,
          aboutMd: b.aboutMd,
          category: b.category,
          contactEmail: b.contactEmail ?? null,
          instagram: b.instagram ?? null,
          logoUrl: null,
          highlights: b.highlights || [],
          themeVariant: "rose-petal",
          isActive: true,
          deletedAt: null,
          createdAt: store.now().toISOString(),
        };
        store.clubs.push(created);
        store.audit({
          ...reqMeta(req),
          action: "club.create",
          entityType: "club",
          entityId: created.slug,
          after: created,
        });
        res.status(201).json({ club: created });
      } catch (err) {
        next(err);
      }
    }
  );

  r.patch(
    "/clubs/:slug",
    requireAdminMfa,
    validate({ body: adminPatchClubBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const club = store.clubs.find((c) => c.slug === String(req.params.slug).toLowerCase() && !c.deletedAt);
        if (!club) throw httpError(404, "CLUB_NOT_FOUND", "No such club.");
        const before = { ...club };
        Object.assign(club, req.body);
        store.audit({
          ...reqMeta(req),
          action: "club.admin_update",
          entityType: "club",
          entityId: club.slug,
          before,
          after: club,
        });
        res.json({ club });
      } catch (err) {
        next(err);
      }
    }
  );

  r.post(
    "/events/:publicId/takedown",
    requireOrganizerMfa,
    validate({ body: takedownEventBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const ev = store.clubEvents.find((e) => e.publicId === req.params.publicId && !e.deletedAt);
        if (!ev) throw httpError(404, "EVENT_NOT_FOUND", "Event not found.");
        const before = { status: ev.status };
        ev.status = "taken_down";
        ev.takedownReason = req.body.reason;

        const creator = store.getUserById(ev.createdBy);
        if (creator) {
          store.queueEmail({
            toEmail: creator.email,
            template: "event_taken_down",
            vars: { title: ev.title, reason: req.body.reason },
            category: "system",
          });
        }
        store.audit({
          ...reqMeta(req),
          action: "club_event.takedown",
          entityType: "club_event",
          entityId: ev.publicId,
          before,
          after: { status: ev.status, takedownReason: ev.takedownReason },
          reason: req.body.reason,
        });
        res.json({ event: ev });
      } catch (err) {
        next(err);
      }
    }
  );

  // ---- Lost & Found Moderation ----
  r.get("/lf/reports", requireOrganizerMfa, (req, res) => {
    const status = req.query.status ? String(req.query.status) : null;
    const items = store.lfReports
      .filter((rep) => !status || status === "all" || rep.status === status)
      .map((rep) => {
        const item = store.lfItems.find((i) => i.id === rep.itemId);
        const reporter = store.getUserById(rep.reporterId);
        return {
          ...rep,
          reporterEmail: reporter?.email ?? null,
          item: item
            ? {
                publicId: item.publicId,
                title: item.title,
                kind: item.kind,
                status: item.status,
                autoHidden: item.autoHidden,
              }
            : null,
        };
      });
    res.json({ items });
  });

  r.post(
    "/lf/items/:publicId/remove",
    requireOrganizerMfa,
    validate({ body: adminRemoveLfBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const item = store.lfItems.find((i) => i.publicId === req.params.publicId);
        if (!item) throw httpError(404, "ITEM_NOT_FOUND", "Item not found.");
        const before = { status: item.status, autoHidden: item.autoHidden };
        item.status = "removed";
        item.removeReason = req.body.reason;
        store.audit({
          ...reqMeta(req),
          action: "lf_item.admin_remove",
          entityType: "lf_item",
          entityId: item.publicId,
          before,
          after: { status: item.status, removeReason: item.removeReason },
          reason: req.body.reason,
        });
        res.json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  r.post(
    "/lf/reports/:id/action",
    requireOrganizerMfa,
    validate({ body: adminHandleReportBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const rep = store.lfReports.find((x) => String(x.id) === String(req.params.id));
        if (!rep) throw httpError(404, "REPORT_NOT_FOUND", "Report not found.");
        rep.status = "actioned";
        rep.handledBy = req.user!.id;
        const item = store.lfItems.find((i) => i.id === rep.itemId);
        if (item) {
          item.status = "removed";
          item.removeReason = req.body.note || `Removed due to ${rep.reason} report`;
        }
        store.audit({
          ...reqMeta(req),
          action: "lf_report.action",
          entityType: "lf_report",
          entityId: String(rep.id),
          after: { status: rep.status, itemRemoved: Boolean(item) },
          reason: req.body.note ?? null,
        });
        res.json({ report: rep });
      } catch (err) {
        next(err);
      }
    }
  );

  r.post(
    "/lf/reports/:id/dismiss",
    requireOrganizerMfa,
    validate({ body: adminHandleReportBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const rep = store.lfReports.find((x) => String(x.id) === String(req.params.id));
        if (!rep) throw httpError(404, "REPORT_NOT_FOUND", "Report not found.");
        rep.status = "dismissed";
        rep.handledBy = req.user!.id;
        const item = store.lfItems.find((i) => i.id === rep.itemId);
        if (item) {
          const remainingOpen = store.lfReports.filter((r2) => r2.itemId === item.id && r2.status === "open").length;
          if (remainingOpen < 3) item.autoHidden = false;
        }
        store.audit({
          ...reqMeta(req),
          action: "lf_report.dismiss",
          entityType: "lf_report",
          entityId: String(rep.id),
          after: { status: rep.status },
          reason: req.body.note ?? null,
        });
        res.json({ report: rep });
      } catch (err) {
        next(err);
      }
    }
  );

  // ---- Faculty Directory (Admin) ----
  r.get("/faculty", requireAdminMfa, (_req, res) => {
    const items = store.facultyRecords.map((f) => ({
      facultyCode: f.person.facultyCode,
      fullName: f.person.name,
      department: f.person.department,
      email: f.email,
      isVerified: f.person.verified,
      consentStatus: f.consent?.status ?? "none",
      visibility: f.consent?.visibility ?? null,
      activeAwayCount: f.away.length,
    }));
    res.json({ items });
  });

  // ---- Imports (Dry-run -> Diff -> Apply / Rollback) ----
  r.get("/imports", requireAdminMfa, (_req, res) => {
    res.json({ items: store.importBatches });
  });

  r.post(
    "/import/:kind",
    requireAdminMfa,
    validate({ body: importBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const kind = String(req.params.kind) as ImportBatchRow["kind"];
        const allowedKinds = new Set(["rooms", "timetable", "calendar", "faculty", "programmes", "clubs", "videos", "content"]);
        if (!allowedKinds.has(kind)) {
          throw httpError(400, "INVALID_IMPORT_KIND", `Unsupported import kind: ${kind}`);
        }
        const { fileName, csvText } = req.body;
        const lines = csvText.split(/\r?\n/).map((l: string) => l.trim()).filter(Boolean);
        const rowsTotal = Math.max(0, lines.length - 1);
        const sha256 = crypto.createHash("sha256").update(csvText).digest("hex");

        const batch: ImportBatchRow = {
          id: store.nextId("importBatches"),
          publicId: ulid(),
          kind,
          fileName,
          sha256,
          rowsTotal,
          rowsOk: rowsTotal,
          rowsErr: 0,
          diff: {
            previewHeader: lines[0] ?? "",
            sampleRows: lines.slice(1, 6),
            summary: `Parsed ${rowsTotal} row(s) for ${kind} dry-run.`,
          },
          status: "dry_run",
          createdBy: req.user!.id,
          appliedBy: null,
          appliedAt: null,
          createdAt: store.now().toISOString(),
        };
        store.importBatches.unshift(batch);
        store.audit({
          ...reqMeta(req),
          action: "import.dry_run",
          entityType: "import_batch",
          entityId: batch.publicId,
          after: { kind, fileName, rowsTotal, sha256 },
        });
        res.status(201).json({ batch });
      } catch (err) {
        next(err);
      }
    }
  );

  r.post("/import/:batchId/apply", requireAdminMfa, (req: AuthedRequest, res, next) => {
    try {
      const batch = store.importBatches.find(
        (b) => b.publicId === req.params.batchId || String(b.id) === req.params.batchId
      );
      if (!batch) throw httpError(404, "BATCH_NOT_FOUND", "Import batch not found.");
      const before = { status: batch.status };
      batch.status = "applied";
      batch.appliedBy = req.user!.id;
      batch.appliedAt = store.now().toISOString();
      store.audit({
        ...reqMeta(req),
        action: "import.apply",
        entityType: "import_batch",
        entityId: batch.publicId,
        before,
        after: { status: batch.status },
      });
      res.json({ batch });
    } catch (err) {
      next(err);
    }
  });

  r.post("/import/:batchId/rollback", requireAdminMfa, (req: AuthedRequest, res, next) => {
    try {
      const batch = store.importBatches.find(
        (b) => b.publicId === req.params.batchId || String(b.id) === req.params.batchId
      );
      if (!batch) throw httpError(404, "BATCH_NOT_FOUND", "Import batch not found.");
      const before = { status: batch.status };
      batch.status = "rolled_back";
      store.audit({
        ...reqMeta(req),
        action: "import.rollback",
        entityType: "import_batch",
        entityId: batch.publicId,
        before,
        after: { status: batch.status },
      });
      res.json({ batch });
    } catch (err) {
      next(err);
    }
  });

  // ---- Room Overrides ----
  r.get("/room-overrides", requireOrganizerMfa, (_req, res) => {
    const items = store.roomOverrides.map((ov, idx) => ({ id: String(idx + 1), ...ov }));
    res.json({ items });
  });

  r.post(
    "/room-overrides",
    requireOrganizerMfa,
    validate({ body: roomOverrideBody }),
    (req: AuthedRequest, res) => {
      const ov = req.body;
      store.roomOverrides.push(ov);
      const id = String(store.roomOverrides.length);
      store.audit({
        ...reqMeta(req),
        action: "room_override.create",
        entityType: "room_override",
        entityId: `${ov.classroomId}:${ov.date}:${ov.start}`,
        after: ov,
        reason: ov.reason,
      });
      res.status(201).json({ override: { id, ...ov } });
    }
  );

  r.delete("/room-overrides/:id", requireOrganizerMfa, (req: AuthedRequest, res, next) => {
    try {
      const idx = Number(req.params.id) - 1;
      if (Number.isNaN(idx) || idx < 0 || idx >= store.roomOverrides.length) {
        throw httpError(404, "OVERRIDE_NOT_FOUND", "Room override not found.");
      }
      const [removed] = store.roomOverrides.splice(idx, 1);
      store.audit({
        ...reqMeta(req),
        action: "room_override.delete",
        entityType: "room_override",
        entityId: String(req.params.id),
        before: removed,
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // ---- Videos Unavailable Queue (M8) ----
  r.get("/videos/unavailable", requireOrganizerMfa, (_req, res) => {
    const items = store.videos.filter((v) => !v.isAvailable);
    res.json({ items });
  });

  // ---- Email Outbox & Suppressions ----
  r.get("/email", requireAdminMfa, (_req, res) => {
    res.json({
      outbox: store.emailOutbox.slice(0, 100),
      suppressions: [...store.emailSuppressions.values()],
      featureClubEmail: store.featureClubEmail,
    });
  });

  r.post(
    "/email/toggle-flag",
    requireAdminMfa,
    validate({ body: toggleEmailFlagBody }),
    (req: AuthedRequest, res) => {
      const ts = store.now().toISOString();
      const pa = {
        id: store.nextId("pendingActions"),
        publicId: ulid(),
        kind: "toggle_email_flag" as const,
        payload: { enabled: req.body.enabled },
        requestedBy: req.user!.id,
        requestedByEmail: req.user!.email,
        requestedAt: ts,
        expiresAt: new Date(store.now().getTime() + 72 * 3_600_000).toISOString(),
        approvedBy: null,
        approvedAt: null,
        status: "pending" as const,
        note: req.body.reason,
      };
      store.pendingActions.unshift(pa);
      store.audit({
        ...reqMeta(req),
        action: "pending_action.create",
        entityType: "pending_action",
        entityId: pa.publicId,
        after: pa,
        reason: req.body.reason,
      });
      res.status(202).json({ pendingAction: pa });
    }
  );

  // ---- Audit Log ----
  r.get("/audit", requireAdminMfa, (req, res) => {
    const actor = req.query.actor ? String(req.query.actor).toLowerCase() : null;
    const entity = req.query.entity ? String(req.query.entity).toLowerCase() : null;
    const action = req.query.action ? String(req.query.action).toLowerCase() : null;
    const items = store.auditLog.filter((row) => {
      if (actor && !(row.actorEmail ?? "").toLowerCase().includes(actor)) return false;
      if (entity && !row.entityType.toLowerCase().includes(entity) && !row.entityId.toLowerCase().includes(entity)) return false;
      if (action && !row.action.toLowerCase().includes(action)) return false;
      return true;
    });
    res.json({ items: items.slice(0, 200) });
  });

  // ---- Pending Actions (Four-eyes approval — rejects self-approval!) ----
  r.get("/pending-actions", requireAdminMfa, (req, res) => {
    const status = req.query.status ? String(req.query.status) : null;
    const items = store.pendingActions.filter((pa) => !status || status === "all" || pa.status === status);
    res.json({ items });
  });

  r.post(
    "/pending-actions/:id/approve",
    requireAdminMfa,
    validate({ body: pendingActionDecisionBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const pa = store.pendingActions.find(
          (x) => x.publicId === req.params.id || String(x.id) === req.params.id
        );
        if (!pa) throw httpError(404, "PENDING_ACTION_NOT_FOUND", "Pending action not found.");
        if (pa.status !== "pending") {
          throw httpError(409, "ALREADY_DECIDED", "This pending action has already been decided.");
        }
        if (pa.requestedBy === req.user!.id) {
          throw httpError(403, "SELF_APPROVAL_FORBIDDEN", "Four-eyes rule: a different admin must approve this action.");
        }

        const before = { status: pa.status };
        const ts = store.now().toISOString();
        pa.status = "approved";
        pa.approvedBy = req.user!.id;
        pa.approvedAt = ts;
        if (req.body.note) pa.note = req.body.note;

        // Execute payload
        if (pa.kind === "grant_admin") {
          const targetUserId = Number(pa.payload.targetUserId);
          store.userRoles.push({
            id: store.nextId("userRoles"),
            userId: targetUserId,
            role: "admin",
            clubId: null,
            clubSlug: null,
            facultyCode: null,
            grantedBy: req.user!.id,
            grantedAt: ts,
            revokedBy: null,
            revokedAt: null,
            reason: String(pa.payload.reason || "Four-eyes approved"),
          });
        } else if (pa.kind === "toggle_email_flag") {
          store.featureClubEmail = Boolean(pa.payload.enabled);
        }

        store.audit({
          ...reqMeta(req),
          action: "pending_action.approve",
          entityType: "pending_action",
          entityId: pa.publicId,
          before,
          after: { status: pa.status, kind: pa.kind, payload: pa.payload },
          reason: pa.note,
        });
        res.json({ action: pa });
      } catch (err) {
        next(err);
      }
    }
  );

  r.post(
    "/pending-actions/:id/reject",
    requireAdminMfa,
    validate({ body: pendingActionDecisionBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const pa = store.pendingActions.find(
          (x) => x.publicId === req.params.id || String(x.id) === req.params.id
        );
        if (!pa) throw httpError(404, "PENDING_ACTION_NOT_FOUND", "Pending action not found.");
        if (pa.status !== "pending") {
          throw httpError(409, "ALREADY_DECIDED", "This pending action has already been decided.");
        }
        const before = { status: pa.status };
        pa.status = "rejected";
        pa.approvedBy = req.user!.id;
        pa.approvedAt = store.now().toISOString();
        if (req.body.note) pa.note = req.body.note;
        store.audit({
          ...reqMeta(req),
          action: "pending_action.reject",
          entityType: "pending_action",
          entityId: pa.publicId,
          before,
          after: { status: pa.status },
          reason: pa.note,
        });
        res.json({ action: pa });
      } catch (err) {
        next(err);
      }
    }
  );

  return r;
}
