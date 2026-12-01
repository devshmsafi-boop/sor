import type { NextFunction, Request, Response } from "express";

export type ApiError = { code: string; message: string; details?: unknown };

export function ok<T>(res: Response, data: T, meta?: Record<string, unknown>) {
  return res.status(200).json({ data, meta: { ...meta, generatedAt: new Date().toISOString() } });
}

export function created<T>(res: Response, data: T) {
  return res.status(201).json({ data });
}

export function fail(res: Response, status: number, code: string, message: string, details?: unknown) {
  const body: { error: ApiError } = { error: { code, message, details } };
  return res.status(status).json(body);
}

/** Wraps an async route so rejections reach the error middleware. */
export function asyncHandler<T extends Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: T, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}
