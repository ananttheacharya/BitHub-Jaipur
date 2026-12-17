import { z } from "zod";

export const subjectQuery = z.object({
  semester: z.coerce.number().int().min(1).max(8).optional(),
});

export const progressQuery = z.object({
  subject: z.string().trim().regex(/^[A-Z]{2}\d{5}$/).optional(),
});
