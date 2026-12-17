import type { NextFunction, Request, Response } from "express";

export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function httpError(status: number, code: string, message: string, details?: unknown): AppError {
  return new AppError(status, code, message, details);
}

export function errorMiddleware(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    const payload: { code: string; message: string; details?: unknown } = {
      code: err.code,
      message: err.message,
    };
    if (err.details !== undefined) payload.details = err.details;
    res.status(err.status).json({ error: payload });
    return;
  }
  const status = (err as { status?: number })?.status;
  if (status === 400 || status === 413) {
    res.status(status).json({
      error: {
        code: status === 413 ? "REQUEST_TOO_LARGE" : "INVALID_REQUEST",
        message: "The request body is not valid.",
      },
    });
    return;
  }
  res.status(500).json({
    error: { code: "INTERNAL", message: "Something went wrong." },
  });
}
