/**
 * Preuve du verrou lecture seule au niveau du client PostgREST.
 *
 * Complète `verify-api.mjs` (qui teste les routes HTTP) en attaquant
 * directement les méthodes d'écriture du client, y compris celles qu'aucune
 * route n'utilise encore :
 *
 *   POST      → insert()            (création, insertion en lot)
 *   PATCH     → update()            (mise à jour)
 *   DELETE    → delete()
 *   POST+Prefer → upsert()          (resolution=merge-duplicates)
 *   POST rpc  → rpc()               (/rest/v1/rpc/<fn>)
 *
 * Pour chaque appel : erreur DB_READ_ONLY **et** zéro requête reçue par le
 * faux PostgREST. Puis un contrôle négatif vérifie qu'après levée du verrou
 * les mêmes appels émettent bien une requête (le verrou est la seule cause du
 * refus, il ne masque pas un client cassé).
 *
 * Usage : npx tsx scripts/verify-readonly.ts
 */
import http from "node:http";
import path from "node:path";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const results: { name: string; ok: boolean; detail?: string }[] = [];
function check(name: string, ok: boolean, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

/* ------------------------------------------------------------------ */
/* Faux PostgREST : compte chaque requête reçue                        */
/* ------------------------------------------------------------------ */
const received: { method: string; path: string }[] = [];
const server = http.createServer((req, res) => {
  received.push({ method: req.method ?? "", path: req.url ?? "" });
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(req.method === "GET" ? "[]" : "[]");
});

await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
const port = (server.address() as { port: number }).port;

/* ------------------------------------------------------------------ */
/* Environnement AVANT import de la configuration                      */
/* ------------------------------------------------------------------ */
process.env.SUPABASE_URL = `http://127.0.0.1:${port}`;
process.env.SUPABASE_ANON_KEY = "test-anon";
delete (process.env as Record<string, string | undefined>).DB_READ_ONLY; // absent → verrou actif

const { dbConfig, parseReadOnly } = await import("../server/src/db/config.ts");
const { PostgrestClient } = await import("../server/src/db/client.ts");
const { DbError } = await import("../server/src/db/errors.ts");

/* ------------------------------------------------------------------ */
/* 1. Sémantique de DB_READ_ONLY (fail-safe)                           */
/* ------------------------------------------------------------------ */
const truthTable: [string | undefined, boolean][] = [
  [undefined, true],
  ["", true],
  ["   ", true],
  ["true", true],
  ["TRUE", true],
  ["1", true],
  ["yes", true],
  ["on", true],
  ["no", true],
  ["off", true],
  ["0", true],
  ["flase", true], // faute de frappe → verrou maintenu
  ["false", false],
  ["FALSE", false],
  ["  false  ", false],
  ["False", false],
];
for (const [value, expected] of truthTable) {
  const actual = parseReadOnly(value);
  check(`DB_READ_ONLY=${JSON.stringify(value)} → ${expected ? "verrouillé" : "écriture autorisée"}`, actual === expected, `obtenu ${actual}`);
}
check("verrou actif à l'import (variable absente)", dbConfig.readOnly === true);

/* ------------------------------------------------------------------ */
/* 2. Chaque méthode d'écriture est refusée sans requête réseau        */
/* ------------------------------------------------------------------ */
const client = new PostgrestClient("forwarded-user-jwt");

const writes: { name: string; run: () => Promise<unknown> }[] = [
  { name: "POST insert() — /rest/v1/sor_observations", run: () => client.insert("sor_observations", { ref: "X", team_id: "t" }) },
  { name: "POST insert() — lot de lignes", run: () => client.insert("training_attendance", [{ session_id: "s", employee_id: "e" }]) },
  { name: "PATCH update() — /rest/v1/action_plans", run: () => client.update("action_plans", { id: { op: "eq", value: "a" } }, { progress: 100 }) },
  { name: "DELETE delete() — /rest/v1/sor_observations", run: () => client.delete("sor_observations", { id: { op: "eq", value: "s" } }) },
  {
    name: "POST upsert() — merge-duplicates /assessment_scores",
    run: () => client.upsert("assessment_scores", [{ assessment_id: "a", criterion_id: "c", score: 3 }], "assessment_id,criterion_id"),
  },
  { name: "POST rpc() — /rest/v1/rpc/employee_overall_score", run: () => client.rpc("employee_overall_score", { id: "e" }) },
];

for (const write of writes) {
  const before = received.length;
  let error: unknown = null;
  try {
    await write.run();
  } catch (err) {
    error = err;
  }
  const isGate = error instanceof DbError && error.code === "DB_READ_ONLY";
  check(`${write.name} → refusé DB_READ_ONLY`, isGate, isGate ? "" : `erreur obtenue : ${String(error)}`);
  check(`${write.name} → aucune requête émise`, received.length === before, `${received.length - before} requête(s)`);
}

/* La lecture reste autorisée */
const beforeRead = received.length;
await client.select("teams", { select: "id", limit: 1 });
check("GET select() → autorisé en lecture seule", received.length === beforeRead + 1, `${received.length - beforeRead} requête(s)`);

/* ------------------------------------------------------------------ */
/* 3. Contrôle négatif : verrou levé → la requête part bien            */
/* ------------------------------------------------------------------ */
dbConfig.readOnly = false;
const beforeOpen = received.length;
try {
  await client.insert("sor_observations", { ref: "OPEN-1", team_id: "t" });
} catch {
  /* le faux serveur répond 200 ; seule la réception nous intéresse */
}
check("verrou levé → INSERT émet bien une requête POST", received.length === beforeOpen + 1 && received.at(-1)?.method === "POST", `${received.at(-1)?.method}`);
dbConfig.readOnly = true;

const beforeClosed = received.length;
try {
  await client.insert("sor_observations", { ref: "CLOSED-1", team_id: "t" });
} catch {
  /* attendu */
}
check("verrou rétabli → plus aucune requête", received.length === beforeClosed);

/* ------------------------------------------------------------------ */
/* 4. Aucune voie d'écriture parallèle dans le code serveur            */
/* ------------------------------------------------------------------ */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : /\.ts$/.test(entry) ? [full] : [];
  });
}

const serverFiles = walk(path.join(root, "server/src"));
const fetchOffenders = serverFiles
  .filter((file) => !file.endsWith(path.join("db", "client.ts")))
  .filter((file) => /\bfetch\s*\(/.test(readFileSync(file, "utf8")));
check(
  "aucun fetch direct vers la base hors db/client.ts",
  fetchOffenders.length === 0,
  fetchOffenders.map((f) => path.relative(root, f)).join(", ")
);

const clientSource = readFileSync(path.join(root, "server/src/db/client.ts"), "utf8");
check("client : DELETE passe par request()", /async delete[\s\S]{0,300}this\.request/.test(clientSource));
check("client : RPC passe par request() en POST", /async rpc[\s\S]{0,200}this\.request[^;]*"POST"/.test(clientSource));
check("client : garde présente dans request()", /assertWritesAllowed\(method\)/.test(clientSource));

const routeSource = readFileSync(path.join(root, "server/src/routes/index.ts"), "utf8");
check("routeur : verrou en premier middleware", /apiRouter\.use\(\(req[\s\S]{0,200}assertWritesAllowed\(req\.method\)/.test(routeSource));

/* ------------------------------------------------------------------ */
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} vérifications réussies.`);
if (failed.length) {
  console.error("Échecs :", failed.map((f) => f.name).join(" | "));
  process.exit(1);
}
