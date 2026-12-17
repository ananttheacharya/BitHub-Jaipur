import {
  mysqlTable, mysqlEnum, varchar, int, bigint, boolean, datetime,
  primaryKey, uniqueIndex, index,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";
import { users } from "./platform";

const id = () => bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey();
const timestamps = {
  createdAt: datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: datetime("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => new Date()),
};

export const curSubjects = mysqlTable("cur_subjects", {
  id: id(),
  code: varchar("code", { length: 16 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  semester: int("semester").notNull(),
  kind: mysqlEnum("kind", ["theory", "lab"]).notNull().default("theory"),
  accent: varchar("accent", { length: 32 }),
  syllabusPath: varchar("syllabus_path", { length: 255 }),
  ...timestamps,
}, (t) => [uniqueIndex("cur_subjects_code_uq").on(t.code)]);

export const curModules = mysqlTable("cur_modules", {
  id: id(),
  subjectId: bigint("subject_id", { mode: "number", unsigned: true }).notNull().references(() => curSubjects.id),
  n: int("n").notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  summary: varchar("summary", { length: 300 }).notNull(),
  sort: int("sort").notNull().default(0),
  ...timestamps,
}, (t) => [uniqueIndex("cur_modules_sub_n_uq").on(t.subjectId, t.n)]);

export const curTopics = mysqlTable("cur_topics", {
  id: id(),
  moduleId: bigint("module_id", { mode: "number", unsigned: true }).notNull().references(() => curModules.id),
  title: varchar("title", { length: 200 }).notNull(),
  sort: int("sort").notNull().default(0),
  ...timestamps,
}, (t) => [index("cur_topics_mod_idx").on(t.moduleId, t.sort)]);

export const curResources = mysqlTable("cur_resources", {
  id: id(),
  subjectId: bigint("subject_id", { mode: "number", unsigned: true }).notNull().references(() => curSubjects.id),
  moduleId: bigint("module_id", { mode: "number", unsigned: true }).references(() => curModules.id),
  topicId: bigint("topic_id", { mode: "number", unsigned: true }).references(() => curTopics.id),
  kind: mysqlEnum("kind", ["handwritten", "quick", "full", "slides", "pyq", "book", "syllabus"]).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  path: varchar("path", { length: 500 }).notNull(),
  pages: int("pages"),
  credit: varchar("credit", { length: 120 }),
  sourceYear: int("source_year"),
  sort: int("sort").notNull().default(0),
  deletedAt: datetime("deleted_at"),
  ...timestamps,
});

export const lecVideos = mysqlTable("lec_videos", {
  id: id(),
  topicId: bigint("topic_id", { mode: "number", unsigned: true }).notNull().references(() => curTopics.id),
  optionNo: int("option_no").notNull(), // 1 or 2
  title: varchar("title", { length: 200 }).notNull(),
  channel: varchar("channel", { length: 120 }).notNull(),
  durationSec: int("duration_sec").notNull(),
  youtubeId: varchar("youtube_id", { length: 11 }).notNull(),
  lang: mysqlEnum("lang", ["en", "hi", "mixed"]),
  lastCheckedAt: datetime("last_checked_at"),
  isAvailable: boolean("is_available").notNull().default(true),
  ...timestamps,
}, (t) => [uniqueIndex("lec_videos_topic_opt_uq").on(t.topicId, t.optionNo)]);

export const lecProgress = mysqlTable("lec_progress", {
  userId: bigint("user_id", { mode: "number", unsigned: true }).notNull().references(() => users.id),
  topicId: bigint("topic_id", { mode: "number", unsigned: true }).notNull().references(() => curTopics.id),
  completedAt: datetime("completed_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => [primaryKey({ columns: [t.userId, t.topicId] })]);
