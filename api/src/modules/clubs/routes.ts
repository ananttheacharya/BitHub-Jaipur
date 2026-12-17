import { Router } from "express";
import { ulid } from "ulid";
import {
  createClubEventBody,
  patchClubBody,
  patchClubEventBody,
  putNotificationPrefsBody,
} from "../../contracts/clubs";
import { createRequireUser, reqMeta, type AuthedRequest } from "../../auth/requireUser";
import { httpError } from "../../lib/errors";
import type { ClubEventRow, ClubRow, ProsperoStore } from "../../lib/store";
import { validate } from "../../lib/validate";

const MAX_EVENTS_PER_DAY_PER_COORD = 10;

function formatClubSummary(store: ProsperoStore, club: ClubRow, viewerUserId: number | null) {
  let followerCount = 0;
  for (const key of store.clubFollows) {
    if (key.endsWith(`:${club.id}`)) followerCount += 1;
  }
  const nowMs = store.now().getTime();
  const upcoming = store.clubEvents
    .filter((ev) => ev.clubId === club.id && ev.status === "published" && !ev.deletedAt && Date.parse(ev.startsAt) >= nowMs)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  const nextEvent = upcoming[0]
    ? {
        publicId: upcoming[0].publicId,
        title: upcoming[0].title,
        startsAt: upcoming[0].startsAt,
        endsAt: upcoming[0].endsAt,
        venue: upcoming[0].venue,
        classroomId: upcoming[0].classroomId,
      }
    : null;

  const isFollowing = viewerUserId ? store.clubFollows.has(`${viewerUserId}:${club.id}`) : false;

  return {
    publicId: club.publicId,
    slug: club.slug,
    name: club.name,
    tagline: club.tagline,
    shortDesc: club.shortDesc,
    aboutMd: club.aboutMd,
    category: club.category,
    contactEmail: club.contactEmail,
    instagram: club.instagram,
    logoUrl: club.logoUrl,
    highlights: club.highlights,
    themeVariant: club.themeVariant,
    followerCount,
    upcomingCount: upcoming.length,
    nextEvent,
    isFollowing,
  };
}

function formatEvent(store: ProsperoStore, ev: ClubEventRow) {
  const club = store.clubs.find((c) => c.id === ev.clubId);
  return {
    publicId: ev.publicId,
    clubSlug: club?.slug ?? "unknown",
    clubName: club?.name ?? "Club",
    clubCategory: club?.category ?? "other",
    title: ev.title,
    bodyMd: ev.bodyMd,
    startsAt: ev.startsAt,
    endsAt: ev.endsAt,
    venue: ev.venue,
    classroomId: ev.classroomId,
    posterUrl: ev.posterUrl,
    registrationUrl: ev.registrationUrl,
    audience: ev.audience,
    status: ev.status,
    createdAt: ev.createdAt,
  };
}

export function clubsRouter(store: ProsperoStore): Router {
  const r = Router();
  const requireUser = createRequireUser(store);

  // GET /v2/clubs — public list with follower count & next event
  r.get("/clubs", requireUser({ optional: true }), (req: AuthedRequest, res) => {
    const viewerId = req.user?.id ?? null;
    const category = req.query.category ? String(req.query.category).toLowerCase() : null;
    const items = store.clubs
      .filter((c) => !c.deletedAt && c.isActive && (!category || category === "all" || c.category === category))
      .map((c) => formatClubSummary(store, c, viewerId));
    res.json({ items, nextCursor: null });
  });

  // GET /v2/clubs/:slug — club detail + upcoming & past events
  r.get("/clubs/:slug", requireUser({ optional: true }), (req: AuthedRequest, res, next) => {
    try {
      const slug = String(req.params.slug || "").toLowerCase();
      const club = store.clubs.find((c) => c.slug === slug && !c.deletedAt && c.isActive);
      if (!club) throw httpError(404, "CLUB_NOT_FOUND", "No such club.");

      const viewerId = req.user?.id ?? null;
      const nowMs = store.now().getTime();
      const visibleEvents = store.clubEvents.filter(
        (ev) => ev.clubId === club.id && !ev.deletedAt && ev.status !== "taken_down"
      );

      const upcoming = visibleEvents
        .filter((ev) => Date.parse(ev.startsAt) >= nowMs)
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
        .map((ev) => formatEvent(store, ev));

      const past = visibleEvents
        .filter((ev) => Date.parse(ev.startsAt) < nowMs)
        .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
        .map((ev) => formatEvent(store, ev));

      const canCoordinate = Boolean(
        req.user?.roles.some(
          (role) => role.role === "admin" || role.role === "organizer" || (role.role === "coordinator" && role.clubSlug === club.slug)
        )
      );

      res.json({
        club: formatClubSummary(store, club, viewerId),
        upcoming,
        past,
        canCoordinate,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /v2/events — public events feed (default next 30 days unless from/to specified)
  r.get("/events", (req, res) => {
    const nowMs = store.now().getTime();
    const fromMs = req.query.from ? Date.parse(String(req.query.from)) : nowMs - 86_400_000;
    const toMs = req.query.to ? Date.parse(String(req.query.to)) : nowMs + 60 * 86_400_000;
    const clubSlug = req.query.club ? String(req.query.club).toLowerCase() : null;
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 50));

    let items = store.clubEvents
      .filter((ev) => {
        if (ev.deletedAt || ev.status === "taken_down") return false;
        const t = Date.parse(ev.startsAt);
        if (!Number.isNaN(fromMs) && t < fromMs) return false;
        if (!Number.isNaN(toMs) && t > toMs) return false;
        if (clubSlug && clubSlug !== "all") {
          const club = store.clubs.find((c) => c.id === ev.clubId);
          if (!club || club.slug !== clubSlug) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
      .slice(0, limit)
      .map((ev) => formatEvent(store, ev));

    res.json({ items, nextCursor: null });
  });

  // GET /v2/events/:publicId — public event detail
  r.get("/events/:publicId", (req, res, next) => {
    try {
      const ev = store.clubEvents.find(
        (e) => e.publicId === req.params.publicId && !e.deletedAt && e.status !== "taken_down"
      );
      if (!ev) throw httpError(404, "EVENT_NOT_FOUND", "No such event.");
      res.json({ event: formatEvent(store, ev) });
    } catch (err) {
      next(err);
    }
  });

  // POST / DELETE /v2/clubs/:slug/follow
  r.post("/clubs/:slug/follow", requireUser(), (req: AuthedRequest, res, next) => {
    try {
      const slug = String(req.params.slug || "").toLowerCase();
      const club = store.clubs.find((c) => c.slug === slug && !c.deletedAt && c.isActive);
      if (!club) throw httpError(404, "CLUB_NOT_FOUND", "No such club.");

      store.clubFollows.add(`${req.user!.id}:${club.id}`);
      store.getOrCreateNotifPrefs(req.user!.id);
      store.audit({
        ...reqMeta(req),
        action: "club.follow",
        entityType: "club",
        entityId: club.slug,
      });
      res.json({ following: true, club: formatClubSummary(store, club, req.user!.id) });
    } catch (err) {
      next(err);
    }
  });

  r.delete("/clubs/:slug/follow", requireUser(), (req: AuthedRequest, res, next) => {
    try {
      const slug = String(req.params.slug || "").toLowerCase();
      const club = store.clubs.find((c) => c.slug === slug && !c.deletedAt && c.isActive);
      if (!club) throw httpError(404, "CLUB_NOT_FOUND", "No such club.");

      store.clubFollows.delete(`${req.user!.id}:${club.id}`);
      store.audit({
        ...reqMeta(req),
        action: "club.unfollow",
        entityType: "club",
        entityId: club.slug,
      });
      res.json({ following: false, club: formatClubSummary(store, club, req.user!.id) });
    } catch (err) {
      next(err);
    }
  });

  // POST /v2/clubs/:slug/events — verified club coordinator posts event immediately (no per-event approval)
  r.post(
    "/clubs/:slug/events",
    requireUser({ clubSlugParam: "slug" }),
    validate({ body: createClubEventBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const slug = String(req.params.slug || "").toLowerCase();
        const club = store.clubs.find((c) => c.slug === slug && !c.deletedAt && c.isActive);
        if (!club) throw httpError(404, "CLUB_NOT_FOUND", "No such club.");

        const b = req.body;
        const nowMs = store.now().getTime();
        if (Date.parse(b.startsAt) < nowMs - 60_000) {
          throw httpError(400, "VALIDATION", "Event startsAt must be in the future.");
        }

        // Rate limit: max 10 events per day per coordinator
        const dayStart = nowMs - 24 * 3_600_000;
        const todayCount = store.clubEvents.filter(
          (ev) => ev.createdBy === req.user!.id && Date.parse(ev.createdAt) >= dayStart
        ).length;
        if (todayCount >= MAX_EVENTS_PER_DAY_PER_COORD) {
          throw httpError(429, "RATE_LIMIT", "Coordinators can post at most 10 events per day.");
        }

        const posterMedia = b.posterMediaId ? store.media.get(b.posterMediaId) : null;
        const created: ClubEventRow = {
          id: store.nextId("clubEvents"),
          publicId: ulid(),
          clubId: club.id,
          title: b.title,
          bodyMd: b.bodyMd,
          startsAt: b.startsAt,
          endsAt: b.endsAt ?? null,
          venue: b.venue,
          classroomId: b.classroomId ?? null,
          posterMediaId: posterMedia?.publicId ?? null,
          posterUrl: posterMedia?.url ?? b.posterUrl ?? null,
          registrationUrl: b.registrationUrl ?? null,
          audience: b.audience ?? "all",
          status: "published",
          takedownReason: null,
          createdBy: req.user!.id,
          deletedAt: null,
          createdAt: store.now().toISOString(),
        };
        store.clubEvents.push(created);

        // Queue instant emails if email gate is enabled
        if (store.featureClubEmail) {
          const dayKey = store.now().toISOString().slice(0, 10);
          for (const key of store.clubFollows) {
            if (!key.endsWith(`:${club.id}`)) continue;
            const followerId = Number(key.split(":")[0]);
            const prefs = store.getOrCreateNotifPrefs(followerId);
            const follower = store.getUserById(followerId);
            if (follower && prefs.clubEmail === "instant") {
              store.queueEmail({
                toEmail: follower.email,
                template: "club_event_instant",
                vars: {
                  clubName: club.name,
                  eventTitle: created.title,
                  startsAt: created.startsAt,
                  venue: created.venue,
                  unsubscribeToken: prefs.unsubscribeToken,
                },
                category: "club_instant",
                dedupeKey: `instant:${club.id}:${followerId}:${dayKey}`,
              });
            }
          }
        }

        store.audit({
          ...reqMeta(req),
          action: "club_event.create",
          entityType: "club_event",
          entityId: created.publicId,
          after: created,
        });

        res.status(201).json({ event: formatEvent(store, created) });
      } catch (err) {
        next(err);
      }
    }
  );

  // PATCH /v2/events/:publicId — edit or cancel own club's event
  r.patch(
    "/events/:publicId",
    requireUser(),
    validate({ body: patchClubEventBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const ev = store.clubEvents.find((e) => e.publicId === req.params.publicId && !e.deletedAt);
        if (!ev) throw httpError(404, "EVENT_NOT_FOUND", "No such event.");
        const club = store.clubs.find((c) => c.id === ev.clubId);
        if (!club) throw httpError(404, "CLUB_NOT_FOUND", "Club not found.");

        const allowed = req.user!.roles.some(
          (role) => role.role === "admin" || role.role === "organizer" || (role.role === "coordinator" && role.clubId === club.id)
        );
        if (!allowed) {
          throw httpError(403, "FORBIDDEN_CLUB", "You can only edit events for clubs you coordinate.");
        }

        const before = { ...ev };
        const b = req.body;
        if (b.title !== undefined) ev.title = b.title;
        if (b.bodyMd !== undefined) ev.bodyMd = b.bodyMd;
        if (b.startsAt !== undefined) ev.startsAt = b.startsAt;
        if (b.endsAt !== undefined) ev.endsAt = b.endsAt;
        if (b.venue !== undefined) ev.venue = b.venue;
        if (b.classroomId !== undefined) ev.classroomId = b.classroomId;
        if (b.posterUrl !== undefined) ev.posterUrl = b.posterUrl;
        if (b.registrationUrl !== undefined) ev.registrationUrl = b.registrationUrl;
        if (b.audience !== undefined) ev.audience = b.audience;
        if (b.status !== undefined) ev.status = b.status;

        store.audit({
          ...reqMeta(req),
          action: b.status === "cancelled" ? "club_event.cancel" : "club_event.update",
          entityType: "club_event",
          entityId: ev.publicId,
          before,
          after: ev,
        });

        res.json({ event: formatEvent(store, ev) });
      } catch (err) {
        next(err);
      }
    }
  );

  // PATCH /v2/clubs/:slug — coordinator edits about, links, logo (name/slug are admin-only)
  r.patch(
    "/clubs/:slug",
    requireUser({ clubSlugParam: "slug" }),
    validate({ body: patchClubBody }),
    (req: AuthedRequest, res, next) => {
      try {
        const slug = String(req.params.slug || "").toLowerCase();
        const club = store.clubs.find((c) => c.slug === slug && !c.deletedAt);
        if (!club) throw httpError(404, "CLUB_NOT_FOUND", "No such club.");

        const before = { shortDesc: club.shortDesc, aboutMd: club.aboutMd, contactEmail: club.contactEmail, instagram: club.instagram };
        const b = req.body;
        if (b.shortDesc !== undefined) club.shortDesc = b.shortDesc;
        if (b.aboutMd !== undefined) club.aboutMd = b.aboutMd;
        if (b.contactEmail !== undefined) club.contactEmail = b.contactEmail;
        if (b.instagram !== undefined) club.instagram = b.instagram;
        if (b.logoUrl !== undefined) club.logoUrl = b.logoUrl;

        store.audit({
          ...reqMeta(req),
          action: "club.update",
          entityType: "club",
          entityId: club.slug,
          before,
          after: { shortDesc: club.shortDesc, aboutMd: club.aboutMd, contactEmail: club.contactEmail, instagram: club.instagram },
        });
        res.json({ club: formatClubSummary(store, club, req.user!.id) });
      } catch (err) {
        next(err);
      }
    }
  );

  // PUT /v2/me/notification-prefs
  r.put(
    "/me/notification-prefs",
    requireUser(),
    validate({ body: putNotificationPrefsBody }),
    (req: AuthedRequest, res) => {
      const prefs = store.getOrCreateNotifPrefs(req.user!.id);
      const before = { clubEmail: prefs.clubEmail };
      prefs.clubEmail = req.body.clubEmail;
      store.audit({
        ...reqMeta(req),
        action: "notification_prefs.update",
        entityType: "user",
        entityId: req.user!.publicId,
        before,
        after: { clubEmail: prefs.clubEmail },
      });
      res.json({ notificationPrefs: { clubEmail: prefs.clubEmail } });
    }
  );

  return r;
}
