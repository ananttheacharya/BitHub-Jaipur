import {
  mysqlTable, mysqlEnum, varchar, text, bigint, boolean, datetime,
  primaryKey, index, uniqueIndex,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";
import { classrooms } from "./rooms";
import { media, users } from "./platform";

const id = () => bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey();
const timestamps = {
  createdAt: datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => new Date()),
};

export const clubs = mysqlTable("clubs", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  slug: varchar("slug", { length: 64 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  shortDesc: varchar("short_desc", { length: 160 }).notNull(),
  aboutMd: text("about_md").notNull(),
  logoMediaId: bigint("logo_media_id", { mode: "number", unsigned: true }).references(() => media.id),
  category: mysqlEnum("category", ["technical", "cultural", "sports", "social", "other"]).notNull().default("other"),
  contactEmail: varchar("contact_email", { length: 255 }),
  instagram: varchar("instagram", { length: 120 }),
  isActive: boolean("is_active").notNull().default(true),
  deletedAt: datetime("deleted_at"),
  ...timestamps,
}, (t) => [
  uniqueIndex("clubs_public_id_uq").on(t.publicId),
  uniqueIndex("clubs_slug_uq").on(t.slug),
]);

export const clubEvents = mysqlTable("club_events", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  clubId: bigint("club_id", { mode: "number", unsigned: true }).notNull().references(() => clubs.id),
  title: varchar("title", { length: 120 }).notNull(),
  bodyMd: text("body_md").notNull(),
  startsAt: datetime("starts_at").notNull(),
  endsAt: datetime("ends_at"),
  venue: varchar("venue", { length: 120 }).notNull(),
  classroomId: varchar("classroom_id", { length: 16 }).references(() => classrooms.classroomId),
  posterMediaId: bigint("poster_media_id", { mode: "number", unsigned: true }).references(() => media.id),
  registrationUrl: varchar("registration_url", { length: 500 }),
  audience: mysqlEnum("audience", ["all", "first_year", "second_year"]).notNull().default("all"),
  status: mysqlEnum("status", ["published", "cancelled", "taken_down"]).notNull().default("published"),
  takedownReason: varchar("takedown_reason", { length: 500 }),
  createdBy: bigint("created_by", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  deletedAt: datetime("deleted_at"),
  ...timestamps,
}, (t) => [
  uniqueIndex("club_events_public_id_uq").on(t.publicId),
  index("club_events_club_start_idx").on(t.clubId, t.startsAt),
]);

export const clubFollows = mysqlTable("club_follows", {
  userId: bigint("user_id", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  clubId: bigint("club_id", { mode: "number", unsigned: true }).notNull().references(() => clubs.id),
  createdAt: datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => [
  primaryKey({ columns: [t.userId, t.clubId] }),
]);

export const notificationPrefs = mysqlTable("notification_prefs", {
  userId: bigint("user_id", { mode: "number", unsigned: true }).primaryKey().references(() => users.id),
  clubEmail: mysqlEnum("club_email", ["off", "digest_daily", "digest_weekly", "instant"]).notNull().default("digest_weekly"),
  unsubscribeToken: varchar("unsubscribe_token", { length: 32 }).notNull(),
  ...timestamps,
}, (t) => [
  uniqueIndex("notification_prefs_token_uq").on(t.unsubscribeToken),
]);
