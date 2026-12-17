import pino from "pino";
import { createSeededStore, type ProsperoStore } from "./lib/store";

const logger = pino({ name: "bithub-worker" });

export function runOutboxSweep(store: ProsperoStore): { sent: number; suppressed: number } {
  let sent = 0;
  let suppressed = 0;
  const nowMs = store.now().getTime();
  const batch = store.emailOutbox
    .filter((row) => row.status === "queued" && Date.parse(row.nextAttemptAt) <= nowMs)
    .slice(0, 10);

  for (const row of batch) {
    if (store.emailSuppressions.has(row.toEmail.toLowerCase())) {
      row.status = "suppressed";
      row.lastError = "Suppressed address";
      suppressed += 1;
      continue;
    }
    row.attempts += 1;
    row.status = "sent";
    row.providerMessageId = `local-${Date.now()}-${row.id}`;
    sent += 1;
  }
  return { sent, suppressed };
}

export function runLostFoundExpirySweep(store: ProsperoStore): { expired: number } {
  const nowMs = store.now().getTime();
  let expired = 0;
  for (const item of store.lfItems) {
    if (item.status === "open" && !item.deletedAt && Date.parse(item.expiresAt) <= nowMs) {
      item.status = "expired";
      expired += 1;
      const owner = store.getUserById(item.createdBy);
      if (owner) {
        store.queueEmail({
          toEmail: owner.email,
          template: "lf_item_expired",
          vars: { title: item.title, publicId: item.publicId, renewCount: item.renewCount },
          category: "system",
          dedupeKey: `lf_expired:${item.publicId}`,
        });
      }
    }
  }
  return { expired };
}

export function runDailyDigestSweep(store: ProsperoStore): { queued: number } {
  if (!store.featureClubEmail) return { queued: 0 };
  const nowMs = store.now().getTime();
  const dayAgo = nowMs - 86_400_000;
  const dayKey = store.now().toISOString().slice(0, 10);
  let queued = 0;

  for (const user of store.users) {
    const prefs = store.getOrCreateNotifPrefs(user.id);
    if (prefs.clubEmail !== "digest_daily" && prefs.clubEmail !== "digest_weekly") continue;

    const followedClubIds = new Set<number>();
    for (const key of store.clubFollows) {
      if (key.startsWith(`${user.id}:`)) {
        followedClubIds.add(Number(key.split(":")[1]));
      }
    }
    const newEvents = store.clubEvents.filter(
      (ev) =>
        followedClubIds.has(ev.clubId) &&
        ev.status === "published" &&
        !ev.deletedAt &&
        Date.parse(ev.createdAt) >= dayAgo
    );
    if (newEvents.length === 0) continue;

    const existing = store.emailOutbox.find((e) => e.dedupeKey === `digest:${user.id}:${dayKey}`);
    if (existing) continue;

    store.queueEmail({
      toEmail: user.email,
      template: "club_digest",
      vars: {
        events: newEvents.map((e) => ({ title: e.title, startsAt: e.startsAt, venue: e.venue })),
        unsubscribeToken: prefs.unsubscribeToken,
      },
      category: "club_digest",
      dedupeKey: `digest:${user.id}:${dayKey}`,
    });
    queued += 1;
  }
  return { queued };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const store = createSeededStore();
  logger.info("BitHub Prospero worker started (polling every 30s)");
  const tick = () => {
    const exp = runLostFoundExpirySweep(store);
    const dig = runDailyDigestSweep(store);
    const out = runOutboxSweep(store);
    if (exp.expired || dig.queued || out.sent) {
      logger.info({ exp, dig, out }, "Worker sweep completed");
    }
  };
  tick();
  setInterval(tick, 30_000);
}
