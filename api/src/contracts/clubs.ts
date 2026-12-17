import { z } from "zod";
import { notificationPrefEnum } from "./platform";

export const clubCategoryEnum = z.enum(["technical", "cultural", "sports", "social", "other"]);
export const eventAudienceEnum = z.enum(["all", "first_year", "second_year"]);
export const eventStatusEnum = z.enum(["published", "cancelled", "taken_down"]);

const httpsUrl = z.string().trim().url().refine(
  (v) => v.startsWith("https://"),
  "Registration URL must start with https://"
);

export const createClubEventBody = z.object({
  title: z.string().trim().min(3).max(120),
  bodyMd: z.string().trim().min(5).max(5000),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  venue: z.string().trim().min(2).max(120),
  classroomId: z.string().trim().max(16).nullable().optional(),
  posterMediaId: z.string().trim().max(26).nullable().optional(),
  posterUrl: z.string().trim().max(500).nullable().optional(),
  registrationUrl: httpsUrl.nullable().optional(),
  audience: eventAudienceEnum.default("all"),
}).strict().superRefine((v, ctx) => {
  if (v.endsAt && Date.parse(v.endsAt) <= Date.parse(v.startsAt)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endsAt"], message: "endsAt must be after startsAt" });
  }
});

export const patchClubEventBody = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  bodyMd: z.string().trim().min(5).max(5000).optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  venue: z.string().trim().min(2).max(120).optional(),
  classroomId: z.string().trim().max(16).nullable().optional(),
  posterMediaId: z.string().trim().max(26).nullable().optional(),
  posterUrl: z.string().trim().max(500).nullable().optional(),
  registrationUrl: httpsUrl.nullable().optional(),
  audience: eventAudienceEnum.optional(),
  status: z.enum(["published", "cancelled"]).optional(),
}).strict();

export const patchClubBody = z.object({
  shortDesc: z.string().trim().min(5).max(160).optional(),
  aboutMd: z.string().trim().min(5).max(4000).optional(),
  contactEmail: z.string().trim().email().nullable().optional(),
  instagram: z.string().trim().max(120).nullable().optional(),
  logoUrl: z.string().trim().max(500).nullable().optional(),
}).strict();

export const adminCreateClubBody = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]{2,64}$/, "Lowercase letters, digits, hyphens only"),
  name: z.string().trim().min(2).max(120),
  shortDesc: z.string().trim().min(5).max(160),
  aboutMd: z.string().trim().min(5).max(4000),
  category: clubCategoryEnum,
  contactEmail: z.string().trim().email().nullable().optional(),
  instagram: z.string().trim().max(120).nullable().optional(),
  tagline: z.string().trim().max(120).optional(),
  highlights: z.array(z.string().trim().max(80)).max(8).optional(),
}).strict();

export const adminPatchClubBody = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  shortDesc: z.string().trim().min(5).max(160).optional(),
  aboutMd: z.string().trim().min(5).max(4000).optional(),
  category: clubCategoryEnum.optional(),
  contactEmail: z.string().trim().email().nullable().optional(),
  instagram: z.string().trim().max(120).nullable().optional(),
  isActive: z.boolean().optional(),
  tagline: z.string().trim().max(120).optional(),
  highlights: z.array(z.string().trim().max(80)).max(8).optional(),
}).strict();

export const takedownEventBody = z.object({
  reason: z.string().trim().min(5).max(500),
}).strict();

export const putNotificationPrefsBody = z.object({
  clubEmail: notificationPrefEnum,
}).strict();
