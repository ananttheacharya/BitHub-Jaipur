import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { httpError } from "./errors";

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.params) {
        const parsed = schemas.params.safeParse(req.params);
        if (!parsed.success) {
          throw httpError(400, "VALIDATION", "Invalid route parameters.", parsed.error.issues);
        }
        (req as Request & { validatedParams?: unknown }).validatedParams = parsed.data;
      }
      if (schemas.query) {
        const parsed = schemas.query.safeParse(req.query);
        if (!parsed.success) {
          throw httpError(400, "VALIDATION", "Invalid query parameters.", parsed.error.issues);
        }
        (req as Request & { validatedQuery?: unknown }).validatedQuery = parsed.data;
      }
      if (schemas.body) {
        const parsed = schemas.body.safeParse(req.body);
        if (!parsed.success) {
          throw httpError(400, "VALIDATION", "Invalid request body.", parsed.error.issues);
        }
        req.body = parsed.data;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
