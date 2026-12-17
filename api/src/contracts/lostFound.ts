import { z } from "zod";

export const lfKindEnum = z.enum(["lost", "found"]);
export const lfCategoryEnum = z.enum([
  "id_card", "electronics", "keys", "bottle", "books", "clothing", "wallet", "other",
]);
export const lfContactPrefEnum = z.enum(["email", "phone_on_request"]);
export const lfStatusEnum = z.enum(["open", "resolved", "expired", "removed"]);
export const lfReportReasonEnum = z.enum(["spam", "inappropriate", "scam", "other"]);

export const createLfItemBody = z.object({
  kind: lfKindEnum,
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().min(5).max(1000),
  category: lfCategoryEnum,
  locationId: z.number().int().positive().nullable().optional(),
  locationText: z.string().trim().min(2).max(120),
  occurredAt: z.string().datetime({ offset: true }),
  photoMediaId: z.string().trim().max(26).nullable().optional(),
  photoUrl: z.string().trim().max(500).nullable().optional(),
  contactPref: lfContactPrefEnum.default("email"),
}).strict();

export const patchLfItemBody = z.object({
  title: z.string().trim().min(3).max(80).optional(),
  description: z.string().trim().min(5).max(1000).optional(),
  category: lfCategoryEnum.optional(),
  locationId: z.number().int().positive().nullable().optional(),
  locationText: z.string().trim().min(2).max(120).optional(),
  status: z.enum(["open", "resolved"]).optional(),
  renew: z.boolean().optional(),
}).strict();

export const createLfReportBody = z.object({
  reason: lfReportReasonEnum,
  note: z.string().trim().max(500).optional(),
}).strict();

export const adminRemoveLfBody = z.object({
  reason: z.string().trim().min(5).max(500),
}).strict();

export const adminHandleReportBody = z.object({
  note: z.string().trim().max(500).optional(),
}).strict();
