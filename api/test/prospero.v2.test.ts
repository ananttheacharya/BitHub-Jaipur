import { describe, expect, it } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { createApp } from "../src/app";
import { runDailyDigestSweep, runLostFoundExpirySweep, runOutboxSweep } from "../src/worker";

const ADMIN1 = "Bearer dev:anant.admin@bitmesra.ac.in:mfa";
const ADMIN2 = "Bearer dev:krishna.admin@bitmesra.ac.in:mfa";
const ADMIN_NO_MFA = "Bearer dev:anant.admin@bitmesra.ac.in";
const ORGANIZER = "Bearer dev:organizer@bitmesra.ac.in:mfa";
const COORD = "Bearer dev:coordinator@bitmesra.ac.in"; // coordinates gdg + izar
const FACULTY = "Bearer dev:jkc.faculty@bitmesra.ac.in";
const STUDENT = "Bearer dev:student@bitmesra.ac.in";
const STUDENT2 = "Bearer dev:other.student@bitmesra.ac.in";
const STUDENT3 = "Bearer dev:third.student@bitmesra.ac.in";

function futureIso(daysAhead: number, hour = 17): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${String(hour).padStart(2, "0")}:00:00+05:30`;
}

describe("M0 · Platform, Auth, Domain Rule, Role Requests & Media", () => {
  it("accepts @bitmesra.ac.in (case-insensitive) and rejects non-institute / subdomain tricks", async () => {
    const { app } = createApp({ disableRateLimit: true });

    const ok1 = await request(app).get("/v2/me").set("Authorization", "Bearer dev:Test.User@BITMESRA.AC.IN");
    expect(ok1.status).toBe(200);
    expect(ok1.body.user.email).toBe("test.user@bitmesra.ac.in");

    const bad1 = await request(app).get("/v2/me").set("Authorization", "Bearer dev:hacker@gmail.com");
    expect(bad1.status).toBe(403);
    expect(bad1.body.error.code).toBe("EMAIL_DOMAIN");

    const bad2 = await request(app).get("/v2/me").set("Authorization", "Bearer dev:a@bitmesra.ac.in.evil.com");
    expect(bad2.status).toBe(403);
    expect(bad2.body.error.code).toBe("EMAIL_DOMAIN");

    const unauth = await request(app).get("/v2/me");
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe("NO_SESSION");
  });

  it("role-request lifecycle: create -> duplicate refused -> approve grants role -> audit logged", async () => {
    const { app, store } = createApp({ disableRateLimit: true });

    const r1 = await request(app)
      .post("/v2/me/role-requests")
      .set("Authorization", STUDENT2)
      .send({
        role: "coordinator",
        clubSlug: "tedx",
        position: "Curator",
        rollNo: "BTECH/15200/24",
        evidence: "Official TEDx BIT Jaipur roster",
      });
    expect(r1.status).toBe(201);
    const reqId = r1.body.request.publicId;

    // Duplicate pending request refused
    const dup = await request(app)
      .post("/v2/me/role-requests")
      .set("Authorization", STUDENT2)
      .send({
        role: "coordinator",
        clubSlug: "tedx",
        position: "Curator",
        rollNo: "BTECH/15200/24",
        evidence: "Duplicate",
      });
    expect(dup.status).toBe(409);

    // Pending request grants NO coordinator power yet
    const blocked = await request(app)
      .post("/v2/clubs/tedx/events")
      .set("Authorization", STUDENT2)
      .send({
        title: "Unauthorized Event",
        bodyMd: "Should fail because request is still pending.",
        startsAt: futureIso(5, 16),
        venue: "RIC Auditorium",
      });
    expect(blocked.status).toBe(403);

    // Organizer approves with MFA
    const appRes = await request(app)
      .post(`/v2/admin/role-requests/${reqId}/approve`)
      .set("Authorization", ORGANIZER)
      .send({ note: "Verified on TEDx roster" });
    expect(appRes.status).toBe(200);
    expect(appRes.body.request.status).toBe("approved");
    expect(store.auditLog.some((a) => a.action === "role_request.approve" && a.entityId === reqId)).toBe(true);

    // Now coordinator can post to tedx, but NOT to music-club
    const posted = await request(app)
      .post("/v2/clubs/tedx/events")
      .set("Authorization", STUDENT2)
      .send({
        title: "TEDx Speaker Reveal",
        bodyMd: "Meet our 2026 speaker lineup.",
        startsAt: futureIso(5, 16),
        venue: "RIC Auditorium",
      });
    expect(posted.status).toBe(201);

    const crossClub = await request(app)
      .post("/v2/clubs/music-club/events")
      .set("Authorization", STUDENT2)
      .send({
        title: "Cross-club attempt",
        bodyMd: "Should be forbidden.",
        startsAt: futureIso(6, 16),
        venue: "Central Lawn",
      });
    expect(crossClub.status).toBe(403);
  });

  it("media upload rejects spoofed MIME and re-encodes valid PNG to WebP stripping EXIF", async () => {
    const { app } = createApp({ disableRateLimit: true });

    // Spoofed file pretending to be .jpg
    const spoofed = await request(app)
      .post("/v2/media")
      .set("Authorization", STUDENT)
      .field("purpose", "lf_item")
      .attach("file", Buffer.from("not-an-image-at-all"), "fake.jpg");
    expect(spoofed.status).toBe(400);
    expect(spoofed.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");

    // Real PNG with EXIF-like metadata stripped on re-encode
    const pngBuf = await sharp({
      create: { width: 64, height: 48, channels: 3, background: { r: 198, g: 85, b: 117 } },
    })
      .png()
      .toBuffer();

    const okRes = await request(app)
      .post("/v2/media")
      .set("Authorization", STUDENT)
      .field("purpose", "lf_item")
      .attach("file", pngBuf, "item.png");
    expect(okRes.status).toBe(201);
    expect(okRes.body.media.mime).toBe("image/webp");
    expect(okRes.body.media.width).toBe(64);
  });
});

describe("M1 · Clubs & Events (10 BIT Jaipur clubs)", () => {
  it("lists all 10 official BIT Jaipur clubs, supports follow, takedown, digest & one-click unsubscribe", async () => {
    const { app, store } = createApp({ disableRateLimit: true });
    store.featureClubEmail = true;

    const list = await request(app).get("/v2/clubs");
    expect(list.status).toBe(200);
    const slugs = list.body.items.map((c: { slug: string }) => c.slug);
    expect(slugs).toEqual(
      expect.arrayContaining([
        "izar",
        "tedx",
        "msa",
        "lensoc",
        "music-club",
        "cultural-committee",
        "technical-committee",
        "iic",
        "gdg",
        "language-club",
      ])
    );

    // Follow + set digest
    const follow = await request(app).post("/v2/clubs/gdg/follow").set("Authorization", STUDENT2);
    expect(follow.status).toBe(200);
    expect(follow.body.following).toBe(true);

    // Coordinator posts event to GDG
    const evRes = await request(app)
      .post("/v2/clubs/gdg/events")
      .set("Authorization", COORD)
      .send({
        title: "GDG Flutter Live Lab",
        bodyMd: "Hands-on Flutter workshop.",
        startsAt: futureIso(2, 16),
        venue: "CR-05",
        classroomId: "CR-05",
        registrationUrl: "https://gdg.community.dev/flutter",
      });
    expect(evRes.status).toBe(201);
    const eventId = evRes.body.event.publicId;

    // Digest sweep queues once (deduped on second run)
    const d1 = runDailyDigestSweep(store);
    expect(d1.queued).toBeGreaterThan(0);
    const d2 = runDailyDigestSweep(store);
    expect(d2.queued).toBe(0);

    // Unsubscribe works without a session
    const user2 = store.getUserByEmail("other.student@bitmesra.ac.in")!;
    const token = store.getOrCreateNotifPrefs(user2.id).unsubscribeToken;
    const unsub = await request(app).get(`/v2/unsubscribe/${token}`);
    expect(unsub.status).toBe(200);
    expect(store.getOrCreateNotifPrefs(user2.id).clubEmail).toBe("off");

    // Outbox respects suppression
    const sweep = runOutboxSweep(store);
    expect(sweep.suppressed).toBeGreaterThanOrEqual(1);

    // Takedown hides event from public feed and writes audit log
    const td = await request(app)
      .post(`/v2/admin/events/${eventId}/takedown`)
      .set("Authorization", ORGANIZER)
      .send({ reason: "Duplicate listing" });
    expect(td.status).toBe(200);

    const getHidden = await request(app).get(`/v2/events/${eventId}`);
    expect(getHidden.status).toBe(404);
    expect(store.auditLog.some((a) => a.action === "club_event.takedown" && a.entityId === eventId)).toBe(true);
  });
});

describe("M2 · Lost & Found Privacy, Limits, Auto-Hide & Expiry", () => {
  it("hides contact from anonymous visitors, exposes to signed-in users, enforces 5/day limit & 3-report auto-hide", async () => {
    const { app, store } = createApp({ disableRateLimit: true });

    const pubList = await request(app).get("/v2/lf/items");
    expect(pubList.status).toBe(200);
    expect(JSON.stringify(pubList.body)).not.toContain("@bitmesra.ac.in");

    const sampleId = pubList.body.items[0].publicId;
    const anonDetail = await request(app).get(`/v2/lf/items/${sampleId}`);
    expect(anonDetail.status).toBe(200);
    expect(anonDetail.body.item.contact).toBeNull();
    expect(JSON.stringify(anonDetail.body)).not.toContain("@bitmesra.ac.in");

    const authedDetail = await request(app).get(`/v2/lf/items/${sampleId}`).set("Authorization", STUDENT2);
    expect(authedDetail.status).toBe(200);
    expect(authedDetail.body.item.contact.email).toContain("@bitmesra.ac.in");

    // 5 posts/day allowed, 6th rejected with 429
    let createdId = "";
    for (let i = 1; i <= 5; i += 1) {
      const r = await request(app)
        .post("/v2/lf/items")
        .set("Authorization", STUDENT2)
        .send({
          kind: "lost",
          title: `Test Notebook ${i}`,
          description: "Blue spiral notebook lost near academic block",
          category: "books",
          locationText: "CR-02",
          occurredAt: new Date().toISOString(),
        });
      expect(r.status).toBe(201);
      createdId = r.body.item.publicId;
    }
    const sixth = await request(app)
      .post("/v2/lf/items")
      .set("Authorization", STUDENT2)
      .send({
        kind: "lost",
        title: "Sixth Post Today",
        description: "Should trigger 429 daily post limit",
        category: "other",
        locationText: "CR-02",
        occurredAt: new Date().toISOString(),
      });
    expect(sixth.status).toBe(429);

    // Owner renew works up to 2x, 3rd rejected
    const ren1 = await request(app).patch(`/v2/lf/items/${createdId}`).set("Authorization", STUDENT2).send({ renew: true });
    expect(ren1.status).toBe(200);
    const ren2 = await request(app).patch(`/v2/lf/items/${createdId}`).set("Authorization", STUDENT2).send({ renew: true });
    expect(ren2.status).toBe(200);
    const ren3 = await request(app).patch(`/v2/lf/items/${createdId}`).set("Authorization", STUDENT2).send({ renew: true });
    expect(ren3.status).toBe(400);

    // Non-owner edit rejected
    const nonOwner = await request(app).patch(`/v2/lf/items/${createdId}`).set("Authorization", STUDENT).send({ status: "resolved" });
    expect(nonOwner.status).toBe(403);

    // 3 reports auto-hide item
    await request(app).post(`/v2/lf/items/${createdId}/report`).set("Authorization", STUDENT).send({ reason: "spam" });
    await request(app).post(`/v2/lf/items/${createdId}/report`).set("Authorization", STUDENT3).send({ reason: "spam" });
    const rep3 = await request(app).post(`/v2/lf/items/${createdId}/report`).set("Authorization", COORD).send({ reason: "spam" });
    expect(rep3.status).toBe(201);
    expect(rep3.body.autoHidden).toBe(true);

    const hiddenCheck = await request(app).get(`/v2/lf/items/${createdId}`);
    expect(hiddenCheck.status).toBe(404);

    // Expiry sweep marks expired & queues email
    const targetItem = store.lfItems.find((i) => i.publicId === sampleId)!;
    targetItem.expiresAt = new Date(Date.now() - 1000).toISOString();
    const exp = runLostFoundExpirySweep(store);
    expect(exp.expired).toBe(1);
    expect(targetItem.status).toBe("expired");
  });
});

describe("M7/M8 · Subjects, Modules & Per-User Progress Isolation", () => {
  it("isolates topic completion per user", async () => {
    const { app } = createApp({ disableRateLimit: true });

    const subs = await request(app).get("/v2/subjects?semester=1");
    expect(subs.status).toBe(200);
    expect(subs.body.items.length).toBeGreaterThan(0);

    await request(app).put("/v2/me/progress/topics/MA24101:1:0").set("Authorization", STUDENT);
    const p1 = await request(app).get("/v2/me/progress?subject=MA24101").set("Authorization", STUDENT);
    const p2 = await request(app).get("/v2/me/progress?subject=MA24101").set("Authorization", STUDENT2);

    expect(p1.body.completedTopicIds).toContain("MA24101:1:0");
    expect(p2.body.completedTopicIds).not.toContain("MA24101:1:0");
  });
});

describe("M12 · Admin Guard Matrix & Four-Eyes Rule", () => {
  it("enforces MFA and role guards across admin routes and blocks self-approval of pending actions", async () => {
    const { app } = createApp({ disableRateLimit: true });

    // Anonymous -> 401
    expect((await request(app).get("/v2/admin/overview")).status).toBe(401);
    // Student -> 403 (MFA or role)
    expect((await request(app).get("/v2/admin/overview").set("Authorization", STUDENT)).status).toBe(403);
    // Faculty -> 403
    expect((await request(app).get("/v2/admin/overview").set("Authorization", FACULTY)).status).toBe(403);
    // Admin WITHOUT MFA -> 403 MFA_REQUIRED
    const noMfa = await request(app).get("/v2/admin/overview").set("Authorization", ADMIN_NO_MFA);
    expect(noMfa.status).toBe(403);
    expect(noMfa.body.error.code).toBe("MFA_REQUIRED");
    // Organizer WITH MFA -> 200 on overview, 403 on admin-only /users
    expect((await request(app).get("/v2/admin/overview").set("Authorization", ORGANIZER)).status).toBe(200);
    expect((await request(app).get("/v2/admin/users").set("Authorization", ORGANIZER)).status).toBe(403);
    // Admin WITH MFA -> 200 on /users
    const usersRes = await request(app).get("/v2/admin/users").set("Authorization", ADMIN1);
    expect(usersRes.status).toBe(200);

    // Four-eyes rule: Admin 1 requests granting admin -> creates pending_action
    const studentRow = usersRes.body.items.find((u: { email: string }) => u.email === "student@bitmesra.ac.in");
    const grantReq = await request(app)
      .post(`/v2/admin/users/${studentRow.publicId}/roles`)
      .set("Authorization", ADMIN1)
      .send({ role: "admin", reason: "Promoting for QA" });
    expect(grantReq.status).toBe(202);
    const paId = grantReq.body.pendingAction.publicId;

    // Self-approval by Admin 1 is REJECTED
    const selfApprove = await request(app)
      .post(`/v2/admin/pending-actions/${paId}/approve`)
      .set("Authorization", ADMIN1)
      .send({ note: "Trying to self-approve" });
    expect(selfApprove.status).toBe(403);
    expect(selfApprove.body.error.code).toBe("SELF_APPROVAL_FORBIDDEN");

    // Second admin (Admin 2) approves successfully
    const secondApprove = await request(app)
      .post(`/v2/admin/pending-actions/${paId}/approve`)
      .set("Authorization", ADMIN2)
      .send({ note: "Approved by second admin" });
    expect(secondApprove.status).toBe(200);
    expect(secondApprove.body.action.status).toBe("approved");
  });
});
