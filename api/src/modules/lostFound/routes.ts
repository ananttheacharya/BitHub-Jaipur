import { Router } from "express";
import { ulid } from "ulid";
import {
  createLfItemBody,
  createLfReportBody,
  patchLfItemBody,
} from "../../contracts/lostFound";
import { createRequireUser, reqMeta, type AuthedRequest } from "../../auth/requireUser";
import { httpError } from "../../lib/errors";
import type { LfItemRow, ProsperoStore } from "../../lib/store";
import { validate } from "../../lib/validate";

const MAX_POSTS_PER_DAY = 5;
const MAX_RENEWALS = 2;
const AUTO_HIDE_REPORT_THRESHOLD = 3;
const THIRTY_DAYS_MS = 30 * 86_400_000;

function formatLfSummary(item: LfItemRow) {
  // STRICT PRIVACY: public list NEVER contains email or poster contact info!
  return {
    publicId: item.publicId,
    kind: item.kind,
    title: item.title,
    description: item.description,
    category: item.category,
    locationId: item.locationId,
    locationText: item.locationText,
    occurredAt: item.occurredAt,
    photoUrl: item.photoUrl,
    contactPref: item.contactPref,
    status: item.status,
    renewCount: item.renewCount,
    resolvedAt: item.resolvedAt,
    expiresAt: item.expiresAt,
    createdAt: item.createdAt,
  };
}

function formatLfDetail(store: ProsperoStore, item: LfItemRow, viewerId: number | null) {
  const base = formatLfSummary(item);
  if (!viewerId) {
    // Anonymous visitors NEVER see poster email/name
    return {
      ...base,
      isOwner: false,
      contact: null,
    };
  }
  const poster = store.getUserById(item.createdBy);
  return {
    ...base,
    isOwner: viewerId === item.createdBy,
    contact: poster
      ? {
          displayName: poster.displayName,
          email: poster.email,
          contactPref: item.contactPref,
        }
      : null,
  };
}

export function lostFoundRouter(store: ProsperoStore): Router {
  const r = Router();
  const requireUser = createRequireUser(store);

  // GET /v2/lf/locations — public campus locations
  r.get("/lf/locations", (_req, res) => {
    const items = [...store.campusLocations].sort((a, b) => a.sort - b.sort);
    res.json({ items });
  });

  // GET /v2/lf/items — public list WITHOUT contact details
  r.get("/lf/items", (req, res) => {
    const kind = req.query.kind ? String(req.query.kind).toLowerCase() : null;
    const category = req.query.category ? String(req.query.category).toLowerCase() : null;
    const locationId = req.query.location ? Number(req.query.location) : null;
    const q = req.query.q ? String(req.query.q).trim().toLowerCase() : null;
    const status = req.query.status ? String(req.query.status).toLowerCase() : "open";
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 50));

    const items = store.lfItems
      .filter((item) => {
        if (item.deletedAt || item.autoHidden || item.status === "removed") return false;
        if (status !== "all" && item.status !== status) return false;
        if (kind && kind !== "all" && item.kind !== kind) return false;
        if (category && category !== "all" && item.category !== category) return false;
        if (locationId && !Number.isNaN(locationId) && item.locationId !== locationId) return false;
        if (q) {
          const hay = `${item.title} ${item.description} ${item.locationText}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit)
      .map(formatLfSummary);

    res.json({ items, nextCursor: null });
  });

  // GET /v2/lf/items/:publicId — anonymous gets no contact; signed-in gets poster name & email
  r.get("/lf/items/:publicId", requireUser({ optional: true }), (req: AuthedRequest, res, next) => {
    try {
      const item = store.lfItems.find(
        (i) => i.publicId === req.params.publicId && !i.deletedAt && i.status !== "removed" && !i.autoHidden
      );
      if (!item) throw httpError(404, "ITEM_NOT_FOUND", "No such Lost & Found item.");
      res.json({ item: formatLfDetail(store, item, req.user?.id ?? null) });
    } catch (err) {
      next(err);
    }
  });

  // POST /v2/lf/items — signed-in students only, max 5/day
  r.post(
    "/lf/items",
    requireUser(),
    validate({ body: createLfItemBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const nowMs = store.now().getTime();
        const dayAgo = nowMs - 86_400_000;
        const recentByUser = store.lfItems.filter(
          (i) => i.createdBy === req.user!.id && Date.parse(i.createdAt) >= dayAgo
        ).length;
        if (recentByUser >= MAX_POSTS_PER_DAY) {
          throw httpError(429, "RATE_LIMIT", "You can post at most 5 Lost & Found items per day.");
        }

        const b = req.body;
        const photoMedia = b.photoMediaId ? store.media.get(b.photoMediaId) : null;
        const created: LfItemRow = {
          id: store.nextId("lfItems"),
          publicId: ulid(),
          kind: b.kind,
          title: b.title,
          description: b.description,
          category: b.category,
          locationId: b.locationId ?? null,
          locationText: b.locationText,
          occurredAt: b.occurredAt,
          photoMediaId: photoMedia?.publicId ?? null,
          photoUrl: photoMedia?.url ?? b.photoUrl ?? null,
          contactPref: b.contactPref ?? "email",
          status: "open",
          autoHidden: false,
          removeReason: null,
          renewCount: 0,
          resolvedAt: null,
          expiresAt: new Date(nowMs + THIRTY_DAYS_MS).toISOString(),
          createdBy: req.user!.id,
          deletedAt: null,
          createdAt: store.now().toISOString(),
        };
        store.lfItems.unshift(created);
        store.audit({
          ...reqMeta(req),
          action: "lf_item.create",
          entityType: "lf_item",
          entityId: created.publicId,
          after: created,
        });
        res.status(201).json({ item: formatLfDetail(store, created, req.user!.id) });
      } catch (err) {
        next(err);
      }
    }
  );

  // PATCH /v2/lf/items/:publicId — owner edits, resolves, or renews (+30 days, max 2x)
  r.patch(
    "/lf/items/:publicId",
    requireUser(),
    validate({ body: patchLfItemBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const item = store.lfItems.find((i) => i.publicId === req.params.publicId && !i.deletedAt);
        if (!item) throw httpError(404, "ITEM_NOT_FOUND", "No such item.");
        if (item.createdBy !== req.user!.id) {
          throw httpError(403, "FORBIDDEN", "Only the poster can update this item.");
        }

        const before = { ...item };
        const b = req.body;
        if (b.title !== undefined) item.title = b.title;
        if (b.description !== undefined) item.description = b.description;
        if (b.category !== undefined) item.category = b.category;
        if (b.locationId !== undefined) item.locationId = b.locationId;
        if (b.locationText !== undefined) item.locationText = b.locationText;
        if (b.status !== undefined) {
          item.status = b.status;
          item.resolvedAt = b.status === "resolved" ? store.now().toISOString() : null;
        }
        if (b.renew) {
          if (item.renewCount >= MAX_RENEWALS) {
            throw httpError(400, "RENEW_LIMIT_REACHED", "Items can be renewed at most 2 times.");
          }
          item.renewCount += 1;
          item.status = "open";
          item.expiresAt = new Date(store.now().getTime() + THIRTY_DAYS_MS).toISOString();
        }

        store.audit({
          ...reqMeta(req),
          action: b.renew ? "lf_item.renew" : b.status === "resolved" ? "lf_item.resolve" : "lf_item.update",
          entityType: "lf_item",
          entityId: item.publicId,
          before,
          after: item,
        });
        res.json({ item: formatLfDetail(store, item, req.user!.id) });
      } catch (err) {
        next(err);
      }
    }
  );

  // DELETE /v2/lf/items/:publicId — owner soft delete
  r.delete("/lf/items/:publicId", requireUser(), (req: AuthedRequest, res, next) => {
    try {
      const item = store.lfItems.find((i) => i.publicId === req.params.publicId && !i.deletedAt);
      if (!item) throw httpError(404, "ITEM_NOT_FOUND", "No such item.");
      if (item.createdBy !== req.user!.id) {
        throw httpError(403, "FORBIDDEN", "Only the poster can delete this item.");
      }
      item.deletedAt = store.now().toISOString();
      store.audit({
        ...reqMeta(req),
        action: "lf_item.delete",
        entityType: "lf_item",
        entityId: item.publicId,
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // POST /v2/lf/items/:publicId/report — community flag; >=3 open reports auto-hides item
  r.post(
    "/lf/items/:publicId/report",
    requireUser(),
    validate({ body: createLfReportBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const item = store.lfItems.find((i) => i.publicId === req.params.publicId && !i.deletedAt);
        if (!item) throw httpError(404, "ITEM_NOT_FOUND", "No such item.");

        const dup = store.lfReports.find((rep) => rep.itemId === item.id && rep.reporterId === req.user!.id);
        if (dup) {
          throw httpError(409, "ALREADY_REPORTED", "You have already reported this item.");
        }

        const report = {
          id: store.nextId("lfReports"),
          itemId: item.id,
          reporterId: req.user!.id,
          reason: req.body.reason,
          note: req.body.note ?? null,
          status: "open" as const,
          handledBy: null,
          createdAt: store.now().toISOString(),
        };
        store.lfReports.unshift(report);

        const openCount = store.lfReports.filter((rep) => rep.itemId === item.id && rep.status === "open").length;
        if (openCount >= AUTO_HIDE_REPORT_THRESHOLD && !item.autoHidden) {
          item.autoHidden = true;
        }

        store.audit({
          ...reqMeta(req),
          action: "lf_item.report",
          entityType: "lf_item",
          entityId: item.publicId,
          after: { reportId: report.id, reason: report.reason, autoHidden: item.autoHidden },
        });
        res.status(201).json({ report, autoHidden: item.autoHidden });
      } catch (err) {
        next(err);
      }
    }
  );

  return r;
}
