import {
  mysqlTable, mysqlEnum, varchar, text, int, bigint, datetime,
  index, uniqueIndex,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";
import { media, users } from "./platform";

const id = () => bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey();
const timestamps = {
  createdAt: datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => new Date()),
};

export const campusLocations = mysqlTable("campus_locations", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  kind: mysqlEnum("kind", ["academic", "hostel", "food", "sports", "transport", "other"]).notNull().default("other"),
  sort: int("sort").notNull().default(0),
  ...timestamps,
});

export const lfItems = mysqlTable("lf_items", {
  id: id(),
  publicId: varchar("public_id", { length: 26 }).notNull(),
  kind: mysqlEnum("kind", ["lost", "found"]).notNull(),
  title: varchar("title", { length: 80 }).notNull(),
  description: text("description").notNull(),
  category: mysqlEnum("category", ["id_card", "electronics", "keys", "bottle", "books", "clothing", "wallet", "other"]).notNull(),
  locationId: bigint("location_id", { mode: "number", unsigned: true }).references(() => campusLocations.id),
  locationText: varchar("location_text", { length: 120 }).notNull(),
  occurredAt: datetime("occurred_at").notNull(),
  photoMediaId: bigint("photo_media_id", { mode: "number", unsigned: true }).references(() => media.id),
  contactPref: mysqlEnum("contact_pref", ["email", "phone_on_request"]).notNull().default("email"),
  status: mysqlEnum("status", ["open", "resolved", "expired", "removed"]).notNull().default("open"),
  renewCount: int("renew_count").notNull().default(0),
  resolvedAt: datetime("resolved_at"),
  expiresAt: datetime("expires_at").notNull(),
  createdBy: bigint("created_by", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  deletedAt: datetime("deleted_at"),
  ...timestamps,
}, (t) => [
  uniqueIndex("lf_items_public_id_uq").on(t.publicId),
  index("lf_items_status_kind_idx").on(t.status, t.kind, t.createdAt),
]);

export const lfReports = mysqlTable("lf_reports", {
  id: id(),
  itemId: bigint("item_id", { mode: "number", unsigned: true }).notNull().references(() => lfItems.id),
  reporterId: bigint("reporter_id", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  reason: mysqlEnum("reason", ["spam", "inappropriate", "scam", "other"]).notNull(),
  note: varchar("note", { length: 500 }),
  status: mysqlEnum("status", ["open", "actioned", "dismissed"]).notNull().default("open"),
  handledBy: bigint("handled_by", { mode: "number", unsigned: true }),
  ...timestamps,
}, (t) => [
  uniqueIndex("lf_reports_item_reporter_uq").on(t.itemId, t.reporterId),
]);
