// M3 Classroom finder: MySQL tables (Drizzle).
// Table and column names follow Harsh's SQLite schema (docs/prospero/rooms-schema.md).
// New tables: terms, calendar_days, room_overrides. Added columns: term_id on timetable_entries.
// Conventions (MODULES.md): UTC DATETIME, recurring class times as TIME in Asia/Kolkata,
// every table has created_at / updated_at, internal ids are BIGINT UNSIGNED.
import {
  mysqlTable, mysqlEnum, varchar, text, int, bigint, boolean, date, time, datetime,
  primaryKey, index, uniqueIndex,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

const id = () => bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey();
const timestamps = {
  createdAt: datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => new Date()),
};

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

// ---- classrooms: the inventory of physical rooms ----
export const classrooms = mysqlTable("classrooms", {
  classroomId: varchar("classroom_id", { length: 16 }).primaryKey(),     // "CR-01"
  displayName: varchar("display_name", { length: 64 }).notNull(),
  building: varchar("building", { length: 64 }),
  floor: varchar("floor", { length: 16 }),
  venueType: mysqlEnum("venue_type", [
    "CLASSROOM", "COMPUTER_LAB", "SPECIALIZED_LAB", "WORKSHOP", "DRAWING_HALL",
    "SEMINAR_HALL", "SPORTS_OUTDOOR", "NON_PHYSICAL", "COMPOSITE_OTHER",
  ]).notNull(),
  isSchedulableClassroom: boolean("is_schedulable_classroom").notNull().default(true),
  capacity: int("capacity"),
  isVerifiedInventory: boolean("is_verified_inventory").notNull().default(false),
  notes: text("notes"),
  ...timestamps,
});

// ---- venue_aliases: every raw spelling -> one room ----
export const venueAliases = mysqlTable("venue_aliases", {
  aliasName: varchar("alias_name", { length: 64 }).primaryKey(),         // "CR 1", "C1"
  canonicalClassroomId: varchar("canonical_classroom_id", { length: 16 })
    .notNull().references(() => classrooms.classroomId),
  ...timestamps,
});

// ---- faculty: shared with M4 ----
export const faculty = mysqlTable("faculty", {
  facultyCode: varchar("faculty_code", { length: 16 }).primaryKey(),     // initials, "JKC"
  fullName: varchar("full_name", { length: 128 }),
  email: varchar("email", { length: 255 }),
  department: varchar("department", { length: 128 }),
  isVerified: boolean("is_verified").notNull().default(false),
  // set when an M0 faculty role request is approved. Foreign key to users is added
  // once M0's users table exists in api/ (do not guess its shape here).
  userId: bigint("user_id", { mode: "number", unsigned: true }),
  notes: text("notes"),
  ...timestamps,
}, (t) => [uniqueIndex("faculty_email_uq").on(t.email)]);

// ---- terms (new): one row per semester, so next semester is an import, not a rebuild ----
export const terms = mysqlTable("terms", {
  id: id(),
  name: varchar("name", { length: 64 }).notNull(),                       // "Odd semester 2026"
  startsOn: date("starts_on", { mode: "string" }).notNull(),
  endsOn: date("ends_on", { mode: "string" }).notNull(),
  isCurrent: boolean("is_current").notNull().default(false),
  ...timestamps,
});

// ---- timetable_entries ----
export const timetableEntries = mysqlTable("timetable_entries", {
  id: id(),
  termId: bigint("term_id", { mode: "number", unsigned: true })
    .notNull().references(() => terms.id),
  course: varchar("course", { length: 128 }).notNull(),
  semester: int("semester"),
  section: varchar("section", { length: 16 }),
  day: mysqlEnum("day", DAYS).notNull(),
  timeRaw: varchar("time_raw", { length: 64 }).notNull(),                // kept exactly as in the CSV
  startTime: time("start_time"),                                         // Asia/Kolkata, null if UNVALIDATED
  endTime: time("end_time"),
  timeValidationStatus: mysqlEnum("time_validation_status",
    ["CONFIRMED", "INFERRED", "UNVALIDATED"]).notNull().default("UNVALIDATED"),
  subject: varchar("subject", { length: 255 }).notNull(),
  facultyCodeRaw: varchar("faculty_code_raw", { length: 64 }),
  venueRaw: varchar("venue_raw", { length: 64 }).notNull(),
  classroomId: varchar("classroom_id", { length: 16 }).references(() => classrooms.classroomId),
  sourceFile: varchar("source_file", { length: 255 }),
  sourceRow: int("source_row"),
  importBatchId: bigint("import_batch_id", { mode: "number", unsigned: true }), // M0 import_batches
  ...timestamps,
}, (t) => [
  index("tt_free_search").on(t.termId, t.day, t.startTime, t.endTime, t.classroomId),
  index("tt_room_day").on(t.classroomId, t.day, t.startTime),
  index("tt_cohort").on(t.termId, t.course, t.semester, t.section),
]);

// ---- timetable_entry_faculty: co-teaching ----
export const timetableEntryFaculty = mysqlTable("timetable_entry_faculty", {
  entryId: bigint("entry_id", { mode: "number", unsigned: true })
    .notNull().references(() => timetableEntries.id, { onDelete: "cascade" }),
  facultyCode: varchar("faculty_code", { length: 16 })
    .notNull().references(() => faculty.facultyCode),
  role: mysqlEnum("role", ["PRIMARY", "CO_TEACHER", "LAB_ASSISTANT"]).notNull().default("PRIMARY"),
}, (t) => [primaryKey({ columns: [t.entryId, t.facultyCode] })]);

// ---- calendar_days (new): holidays, exam days, swapped days ----
export const calendarDays = mysqlTable("calendar_days", {
  date: date("date", { mode: "string" }).primaryKey(),
  kind: mysqlEnum("kind", ["teaching", "holiday", "exam", "no_class", "event"]).notNull(),
  followsDay: mysqlEnum("follows_day", DAYS),                            // "Saturday follows Wednesday"
  label: varchar("label", { length: 128 }),
  source: mysqlEnum("source", ["academic_calendar", "holiday_list", "admin_override"]).notNull(),
  importBatchId: bigint("import_batch_id", { mode: "number", unsigned: true }),
  ...timestamps,
});

// ---- room_overrides (new): one-off blocks or frees ----
export const roomOverrides = mysqlTable("room_overrides", {
  id: id(),
  classroomId: varchar("classroom_id", { length: 16 })
    .notNull().references(() => classrooms.classroomId),
  date: date("date", { mode: "string" }).notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  kind: mysqlEnum("kind", ["blocked", "freed"]).notNull(),
  reason: varchar("reason", { length: 255 }),
  createdBy: bigint("created_by", { mode: "number", unsigned: true }),  // users.id (M0)
  ...timestamps,
}, (t) => [index("ro_room_date").on(t.classroomId, t.date)]);
