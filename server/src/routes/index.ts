import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { healthRouter } from "./health";
import { authRouter } from "./auth";
import { requireAdmin } from "../lib/adminAuth";
import { employeesRouter } from "./employees";
import { kpisRouter } from "./kpis";
import { sorsRouter } from "./sors";
import { actionsRouter } from "./actions";
import { assessmentsRouter } from "./assessments";
import { trainingsRouter } from "./trainings";
import { bootstrapRouter } from "./bootstrap";
import { contractsRouter } from "./contracts";
import { form6Router } from "./form6";
import { isDbError } from "../db/errors";
import { assertWritesAllowed } from "../db/guard";
import { fail } from "../lib/http";

export const apiRouter = Router();

/**
 * Verrou lecture seule — premier middleware de l'API.
 *
 * Refuse les écritures avant les handlers, sauf les soumissions publiques
 * dédiées au Formulaire 6 et au SOR; elles ont leurs propres validations et
 * restrictions RLS. Toutes les autres écritures restent bloquées.
 */
apiRouter.use("/auth", authRouter);
apiRouter.use("/health", healthRouter);
apiRouter.use((req, res, next) => {
  if (
    (req.method === "GET" && (req.path === "/contracts" || req.path === "/form6/zones")) ||
    (req.method === "POST" &&
      (req.path === "/form6" || req.path === "/form6/pdf" || req.path === "/sors/public"))
  ) {
    return next();
  }
  return requireAdmin(req, res, next);
});
apiRouter.use((req, _res, next) => {
  if (req.method === "POST" && (req.path === "/form6/pdf" || req.path === "/form6" || req.path === "/sors/public")) return next();
  try {
    assertWritesAllowed(req.method);
  } catch (err) {
    return next(err);
  }
  return next();
});
apiRouter.use("/bootstrap", bootstrapRouter);
apiRouter.use("/employees", employeesRouter);
apiRouter.use("/kpis", kpisRouter);
apiRouter.use("/sors", sorsRouter);
apiRouter.use("/actions", actionsRouter);
apiRouter.use("/assessments", assessmentsRouter);
apiRouter.use("/trainings", trainingsRouter);
apiRouter.use("/contracts", contractsRouter);
apiRouter.use("/form6", form6Router);

apiRouter.use((_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Route API inconnue." } }));

/** Toute erreur de base remonte un code explicite : jamais de repli sur des données fictives. */
export function apiErrorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);
  if (isDbError(err)) {
    return fail(res, err.httpStatus, err.code, err.message, err.details);
  }
  const message = err instanceof Error ? err.message : "Erreur interne.";
  console.error("[sor-ab-api]", err);
  return fail(
    res,
    500,
    "INTERNAL_ERROR",
    (process.env.NODE_ENV ?? "development") === "production" ? "Erreur interne." : message
  );
}
