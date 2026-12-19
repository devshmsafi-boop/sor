import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { fail } from "./http";
import { isStatelessTokenValid } from "./statelessToken";

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const sessions = new Map<string, number>();
const failures = new Map<string, { count: number; resetAt: number }>();

function matchesPin(pin: string): boolean {
  const expected = process.env.ADMIN_PIN ?? "";
  const supplied = Buffer.from(pin);
  const configured = Buffer.from(expected);
  return /^\d{6}$/.test(pin) && configured.length === supplied.length && timingSafeEqual(configured, supplied);
}

export function createAdminSession(pin: string, clientIp: string): string | null {
  const now = Date.now();
  const failed = failures.get(clientIp);
  if (failed && failed.resetAt > now && failed.count >= MAX_FAILED_LOGINS) return null;
  if (!matchesPin(pin)) {
    const next = failed && failed.resetAt > now ? failed : { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    failures.set(clientIp, { ...next, count: next.count + 1 });
    return null;
  }
  failures.delete(clientIp);
  const token = randomBytes(32).toString("base64url");
  sessions.set(token, now + SESSION_TTL_MS);
  return token;
}

export function isAdminSessionToken(token: string | null | undefined): boolean {
  if (!token) return false;
  if (isStatelessTokenValid(token)) return true;
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

export function revokeAdminSession(token: string | null | undefined): void {
  if (token) sessions.delete(token);
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? "");
  if (!isAdminSessionToken(match?.[1]?.trim())) {
    fail(res, 401, "ADMIN_AUTH_REQUIRED", "Connexion administrateur requise.");
    return;
  }
  (req as Request & { adminAuthenticated?: boolean }).adminAuthenticated = true;
  next();
}
