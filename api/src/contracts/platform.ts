import { z } from "zod";

export const roleEnum = z.enum(["student", "coordinator", "faculty", "organizer", "admin"]);
export const notificationPrefEnum = z.enum(["off", "digest_daily", "digest_weekly", "instant"]);

export const patchMeBody = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  rollNo: z.string().trim().max(32).nullable().optional(),
  programmeCode: z.string().trim().max(32).nullable().optional(),
  batchYear: z.number().int().min(2020).max(2035).nullable().optional(),
}).strict();

export const createRoleRequestBody = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("coordinator"),
    clubSlug: z.string().trim().min(1).max(64),
    position: z.string().trim().min(2).max(80),
    rollNo: z.string().trim().min(3).max(32),
    evidence: z.string().trim().min(5).max(500),
  }).strict(),
  z.object({
    role: z.literal("faculty"),
    facultyCode: z.string().trim().min(2).max(16),
    fullName: z.string().trim().min(2).max(120),
    department: z.string().trim().min(2).max(128),
  }).strict(),
]);

export const reviewRoleRequestBody = z.object({
  note: z.string().trim().max(500).optional(),
}).strict();

export const grantRoleBody = z.object({
  role: roleEnum,
  clubSlug: z.string().trim().max(64).optional(),
  facultyCode: z.string().trim().max(16).optional(),
  reason: z.string().trim().min(3).max(255),
}).strict();

export const suspendUserBody = z.object({
  reason: z.string().trim().min(3).max(255),
}).strict();

export const pendingActionDecisionBody = z.object({
  note: z.string().trim().max(500).optional(),
}).strict();
