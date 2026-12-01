import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "./lib/env";
import { apiErrorHandler, apiRouter } from "./routes";
import { fail } from "./lib/http";
import { isDbConfigured } from "./db/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable("x-powered-by");
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));

// API
app.use("/api", apiRouter);

// Web app (single-file build) — served in production / Docker
const webRoot = path.resolve(__dirname, "../dist");
app.use(express.static(webRoot, { index: "index.html", maxAge: env.isProd ? "1h" : 0 }));
app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(webRoot, "index.html")));

// 404 API + error handler
app.use("/api", (_req, res) => fail(res, 404, "NOT_FOUND", "Route inconnue."));
app.use(apiErrorHandler);

const server = app.listen(env.port, () => {
  console.log(`[sor-ab-api] ready on http://localhost:${env.port} (${env.nodeEnv})`);
  console.log(`[sor-ab-api] health: http://localhost:${env.port}/api/health`);
  if (!isDbConfigured()) {
    console.warn(
      "[sor-ab-api] base de données non configurée — les routes de données répondront 503 DB_NOT_CONFIGURED (aucune donnée de démonstration ne sera servie)."
    );
  }
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    console.log(`[sor-ab-api] ${signal} received, closing…`);
    server.close(() => process.exit(0));
  });
}

export default app;
