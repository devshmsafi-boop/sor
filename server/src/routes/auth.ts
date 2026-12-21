import { Router } from "express";
import { z } from "zod";
import { asyncHandler, fail, ok } from "../lib/http";
import { createAdminSession, isAdminSessionToken, revokeAdminSession } from "../lib/adminAuth";

export const authRouter = Router();
const loginSchema = z.object({ pin: z.string().regex(/^\d{6}$/) });

function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? "");
  return match?.[1]?.trim() ?? null;
}

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    if (!process.env.ADMIN_PIN) return fail(res, 503, "AUTH_NOT_CONFIGURED", "Connexion PIN non configurée.");
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, "VALIDATION_ERROR", "Le code PIN doit contenir 6 chiffres.");
    const token = createAdminSession(parsed.data.pin, req.ip ?? "unknown");
    if (!token) return fail(res, 401, "INVALID_PIN", "Code PIN invalide ou trop de tentatives.");
    return ok(res, { token });
  })
);

authRouter.get("/session", (req, res) => {
  const token = bearerToken(req.headers.authorization);
  return isAdminSessionToken(token)
    ? ok(res, { authenticated: true })
    : fail(res, 401, "ADMIN_AUTH_REQUIRED", "Session administrateur expirée.");
});

authRouter.post("/logout", (req, res) => {
  revokeAdminSession(bearerToken(req.headers.authorization));
  return ok(res, { authenticated: false });
});
