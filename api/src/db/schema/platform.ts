import {
  mysqlTable, mysqlEnum, varchar, text, int, bigint, datetime, json,
  index, uniqueIndex,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

const id = () => bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey();
const timestamps = {
  createdAt: datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => new Date()),
};

export const users = mysqlTable("users", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  authProviderId: varchar("auth_provider_id", { length: 128 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  emailVerifiedAt: datetime("email_verified_at"),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  rollNo: varchar("roll_no", { length: 32 }),
  programmeCode: varchar("programme_code", { length: 32 }),
  batchYear: int("batch_year"),
  status: mysqlEnum("status", ["active", "suspended"]).notNull().default("active"),
  lastSeenAt: datetime("last_seen_at"),
  deletedAt: datetime("deleted_at"),
  ...timestamps,
}, (t) => [
  uniqueIndex("users_public_id_uq").on(t.publicId),
  uniqueIndex("users_auth_provider_uq").on(t.authProviderId),
  uniqueIndex("users_email_uq").on(t.email),
]);

export const userRoles = mysqlTable("user_roles", {
  id: id(),
  userId: bigint("user_id", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  role: mysqlEnum("role", ["student", "coordinator", "faculty", "organizer", "admin"]).notNull(),
  clubId: bigint("club_id", { mode: "number", unsigned: true }),
  facultyCode: varchar("faculty_code", { length: 16 }),
  grantedBy: bigint("granted_by", { mode: "number", unsigned: true }),
  grantedAt: datetime("granted_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  revokedBy: bigint("revoked_by", { mode: "number", unsigned: true }),
  revokedAt: datetime("revoked_at"),
  reason: varchar("reason", { length: 255 }),
  ...timestamps,
}, (t) => [
  index("user_roles_user_idx").on(t.userId, t.role),
]);

export const roleRequests = mysqlTable("role_requests", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  userId: bigint("user_id", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  role: mysqlEnum("role", ["coordinator", "faculty"]).notNull(),
  clubId: bigint("club_id", { mode: "number", unsigned: true }),
  facultyCode: varchar("faculty_code", { length: 16 }),
  detailsJson: json("details_json").notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "withdrawn"]).notNull().default("pending"),
  reviewedBy: bigint("reviewed_by", { mode: "number", unsigned: true }),
  reviewedAt: datetime("reviewed_at"),
  reviewNote: varchar("review_note", { length: 500 }),
  ...timestamps,
}, (t) => [
  uniqueIndex("role_requests_public_id_uq").on(t.publicId),
  index("role_requests_status_idx").on(t.status, t.role),
]);

export const auditLog = mysqlTable("audit_log", {
  id: id(),
  at: datetime("at").notNull().default(sql`CURRENT_TIMESTAMP`),
  actorUserId: bigint("actor_user_id", { mode: "number", unsigned: true }),
  actorIp: varchar("actor_ip", { length: 64 }),
  actorUa: varchar("actor_ua", { length: 255 }),
  requestId: varchar("request_id", { length: 64 }),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 64 }).notNull(),
  entityId: varchar("entity_id", { length: 64 }).notNull(),
  beforeJson: json("before_json"),
  afterJson: json("after_json"),
  reason: varchar("reason", { length: 500 }),
}, (t) => [
  index("audit_log_entity_idx").on(t.entityType, t.entityId),
  index("audit_log_action_idx").on(t.action, t.at),
]);

export const pendingActions = mysqlTable("pending_actions", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  kind: mysqlEnum("kind", ["grant_admin", "bulk_delete", "export", "toggle_email_flag"]).notNull(),
  payloadJson: json("payload_json").notNull(),
  requestedBy: bigint("requested_by", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  requestedAt: datetime("requested_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  approvedBy: bigint("approved_by", { mode: "number", unsigned: true }),
  approvedAt: datetime("approved_at"),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "expired"]).notNull().default("pending"),
  note: varchar("note", { length: 500 }),
  ...timestamps,
}, (t) => [
  uniqueIndex("pending_actions_public_id_uq").on(t.publicId),
]);

export const emailOutbox = mysqlTable("email_outbox", {
  id: id(),
  toEmail: varchar("to_email", { length: 255 }).notNull(),
  template: varchar("template", { length: 64 }).notNull(),
  varsJson: json("vars_json").notNull(),
  category: mysqlEnum("category", ["otp", "club_digest", "club_instant", "system"]).notNull(),
  dedupeKey: varchar("dedupe_key", { length: 128 }),
  status: mysqlEnum("status", ["queued", "sending", "sent", "failed", "suppressed"]).notNull().default("queued"),
  attempts: int("attempts").notNull().default(0),
  nextAttemptAt: datetime("next_attempt_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  providerMessageId: varchar("provider_message_id", { length: 128 }),
  lastError: text("last_error"),
  ...timestamps,
}, (t) => [
  uniqueIndex("email_outbox_dedupe_uq").on(t.dedupeKey),
  index("email_outbox_status_idx").on(t.status, t.nextAttemptAt),
]);

export const emailSuppressions = mysqlTable("email_suppressions", {
  email: varchar("email", { length: 255 }).primaryKey(),
  reason: mysqlEnum("reason", ["bounce", "complaint", "unsubscribe_all"]).notNull(),
  at: datetime("at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const media = mysqlTable("media", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  ownerUserId: bigint("owner_user_id", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  s3Key: varchar("s3_key", { length: 255 }).notNull(),
  mime: varchar("mime", { length: 64 }).notNull(),
  width: int("width").notNull(),
  height: int("height").notNull(),
  bytes: int("bytes").notNull(),
  purpose: mysqlEnum("purpose", ["event_poster", "lf_item"]).notNull(),
  deletedAt: datetime("deleted_at"),
  ...timestamps,
}, (t) => [
  uniqueIndex("media_public_id_uq").on(t.publicId),
]);

export const importBatches = mysqlTable("import_batches", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  kind: mysqlEnum("kind", ["rooms", "timetable", "calendar", "faculty", "programmes", "clubs", "videos", "content"]).notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  rowsTotal: int("rows_total").notNull().default(0),
  rowsOk: int("rows_ok").notNull().default(0),
  rowsErr: int("rows_err").notNull().default(0),
  diffJson: json("diff_json").notNull(),
  status: mysqlEnum("status", ["dry_run", "applied", "rolled_back"]).notNull().default("dry_run"),
  createdBy: bigint("created_by", { mode: "number", unsigned: true }).notNull(),
  appliedBy: bigint("applied_by", { mode: "number", unsigned: true }),
  appliedAt: datetime("applied_at"),
  ...timestamps,
}, (t) => [
  uniqueIndex("import_batches_public_id_uq").on(t.publicId),
]);
