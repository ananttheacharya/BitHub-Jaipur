// M4 Faculty finder: consent and away tables (Drizzle, MySQL).
// `faculty` itself lives in ./rooms.ts because M3 (timetable) and M4 share it.
import { mysqlTable, mysqlEnum, varchar, bigint, datetime, index } from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";
import { faculty } from "./rooms";

const timestamps = {
  createdAt: datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => new Date()),
};

// One row per teacher. Nobody is shown unless status = 'granted'. Revoking takes effect at once.
export const facultyConsent = mysqlTable("faculty_consent", {
  facultyCode: varchar("faculty_code", { length: 16 }).primaryKey().references(() => faculty.facultyCode),
  status: mysqlEnum("status", ["none", "granted", "revoked"]).notNull().default("none"),
  visibility: mysqlEnum("visibility", ["status_only", "status_and_room", "full_timetable"]),
  grantedAt: datetime("granted_at"),
  revokedAt: datetime("revoked_at"),
  consentTextVersion: varchar("consent_text_version", { length: 32 }),  // wording they agreed to
  ...timestamps,
});

// "On leave until Friday", "In a meeting". Overrides the timetable while active.
export const facultyAway = mysqlTable("faculty_away", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  facultyCode: varchar("faculty_code", { length: 16 }).notNull().references(() => faculty.facultyCode),
  fromAt: datetime("from_at").notNull(),     // UTC
  untilAt: datetime("until_at").notNull(),   // UTC
  note: varchar("note", { length: 80 }),
  ...timestamps,
}, (t) => [index("away_code_window").on(t.facultyCode, t.fromAt, t.untilAt)]);
