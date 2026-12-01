import { Router } from "express";
import { env } from "../lib/env";
import { ok } from "../lib/http";
import { dbConfig, isDbConfigured } from "../db/config";

export const healthRouter = Router();

/** Aucun secret exposé : uniquement des indicateurs de configuration. */
healthRouter.get("/", (_req, res) =>
  ok(res, {
    service: "sor-ab-api",
    status: isDbConfigured() ? "ok" : "degraded",
    version: process.env.npm_package_version ?? "1.0.0",
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    database: {
      configured: isDbConfigured(),
      authMode: dbConfig.authMode,
      schema: dbConfig.schema,
    },
  })
);
