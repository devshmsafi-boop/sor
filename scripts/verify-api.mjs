#!/usr/bin/env node
/**
 * Vérification de bout en bout de l'API SOR-AB contre un PostgREST simulé.
 *
 * Aucune connexion à la base réelle n'est nécessaire : un faux PostgREST
 * (en mémoire) reproduit le comportement utilisé par l'application (filtres
 * `eq`/`in`/`is`, `order`, `limit`, insertion, mise à jour, upsert, codes
 * d'erreur PostgreSQL). Cela permet de valider :
 *   1. le mapping schéma → DTO ;
 *   2. l'absence totale de données de démonstration ;
 *   3. les cas d'erreur (base non configurée, injoignable, RLS, validation) ;
 *   4. que les écritures ne sont annoncées qu'après confirmation de la base.
 *
 * Usage : node scripts/verify-api.mjs
 */
import http from "node:http";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
const check = (name, condition, detail = "") => {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

/* ------------------------------------------------------------------ */
/* Faux PostgREST                                                      */
/* ------------------------------------------------------------------ */
function fixtures() {
  return {
    teams: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        code: "ALP",
        name: "Alpha",
        department: "Operations",
        site: "Site Test",
        zone: "Zone A",
        shift: "Day",
      },
    ],
    supervisors: [
      {
        id: "22222222-2222-4222-8222-222222222222",
        team_id: "11111111-1111-4111-8111-111111111111",
        full_name: "Supervisor One",
        email: "sup@example.test",
        phone: null,
        hired_at: "2020-01-05",
      },
    ],
    employees: [
      {
        id: "33333333-3333-4333-8333-333333333333",
        badge: "E-1",
        full_name: "Employee One",
        job_title: "Operator",
        team_id: "11111111-1111-4111-8111-111111111111",
        supervisor_id: "22222222-2222-4222-8222-222222222222",
        department: "Operations",
        hired_at: "2021-03-01",
        status: "active",
        productivity: 90,
        quality: 80,
        behavior: 70,
        hse: 60,
        teamwork: 50,
        trend: 1.5,
        evaluation_coverage: true,
      },
      {
        id: "44444444-4444-4444-8444-444444444444",
        badge: "E-2",
        full_name: "Second Person",
        job_title: "Technician",
        team_id: "11111111-1111-4111-8111-111111111111",
        supervisor_id: null,
        department: "Operations",
        hired_at: null,
        status: "training",
        productivity: 50,
        quality: 50,
        behavior: 50,
        hse: 50,
        teamwork: 50,
        trend: 0,
        evaluation_coverage: false,
      },
    ],
    sor_observations: [
      {
        id: "55555555-5555-4555-8555-555555555555",
        ref: "SOR-2024-0001",
        observed_at: "2024-05-02T08:30:00+00:00",
        observer_id: "22222222-2222-4222-8222-222222222222",
        employee_id: "33333333-3333-4333-8333-333333333333",
        team_id: "11111111-1111-4111-8111-111111111111",
        zone: "Zone A",
        category: "PPE",
        type: "Improvement",
        risk_level: "High",
        description: "Casque non attaché observé à proximité du convoyeur principal.",
        immediate_action: "Zone sécurisée et opérateur sensibilisé.",
        root_cause: "Oubli",
        corrective_action: "Rappel au briefing.",
        status: "Open",
        validated_by: null,
        validated_at: null,
        created_at: "2024-05-02T08:31:00+00:00",
      },
    ],
    action_plans: [
      {
        id: "66666666-6666-4666-8666-666666666666",
        ref: "ACT-1",
        title: "Rappel PPE",
        description: "Briefing",
        sor_id: "55555555-5555-4555-8555-555555555555",
        team_id: "11111111-1111-4111-8111-111111111111",
        owner_id: "33333333-3333-4333-8333-333333333333",
        priority: "High",
        created_at: "2024-05-03T00:00:00+00:00",
        due_date: "2024-05-20",
        status: "In progress",
        progress: 40,
      },
    ],
    assessments: [
      {
        id: "77777777-7777-4777-8777-777777777777",
        ref: "BA-1",
        employee_id: "33333333-3333-4333-8333-333333333333",
        evaluator_id: "22222222-2222-4222-8222-222222222222",
        period: "Period 2024-05",
        status: "Validated",
        overall: null,
        strengths: "Rigoureux",
        improvements: null,
        recommended_actions: null,
        employee_feedback: null,
        justification: null,
        submitted_at: "2024-05-10T00:00:00+00:00",
        created_at: "2024-05-01T00:00:00+00:00",
      },
    ],
    assessment_scores: [
      {
        id: "88888888-8888-4888-8888-888888888888",
        assessment_id: "77777777-7777-4777-8777-777777777777",
        criterion_id: "conduct.colleagues",
        score: 4,
        evidence: null,
      },
      {
        id: "99999999-9999-4999-8999-999999999999",
        assessment_id: "77777777-7777-4777-8777-777777777777",
        criterion_id: "safety.ppe",
        score: 2,
        evidence: "Deux écarts PPE constatés sur 10 jours.",
      },
    ],
    training_sessions: [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        ref: "TRN-1",
        title: "LOTO",
        category: "HSE",
        trainer: "Internal",
        session_date: "2024-04-01",
        duration_hours: 4,
        team_id: "11111111-1111-4111-8111-111111111111",
        status: "Completed",
        completion_rate: 90,
        skills: ["LOTO"],
        required: true,
      },
    ],
    training_attendance: [
      {
        session_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        employee_id: "33333333-3333-4333-8333-333333333333",
        attended: true,
      },
      {
        session_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        employee_id: "44444444-4444-4444-8444-444444444444",
        attended: false,
      },
    ],
  };
}

function startFakePostgrest(state, { forbidden = false } = {}) {
  /** Journal exhaustif : prouve qu'aucune requête n'a été émise. */
  const log = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    log.push({ method: req.method, path: url.pathname, query: url.search });
    const table = url.pathname.replace("/rest/v1/", "").replace(/^\//, "");
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { "Content-Type": "application/json", ...headers });
      res.end(JSON.stringify(body));
    };
    if (!req.headers.apikey) return send(401, { code: "401", message: "Missing apikey" });
    if (forbidden) return send(403, { code: "42501", message: "permission denied for table" });
    const rows = state[table];
    if (!rows) return send(404, { code: "PGRST205", message: `Could not find the table 'public.${table}'` });

    if (req.method === "GET") {
      let out = [...rows];
      for (const [key, value] of url.searchParams.entries()) {
        if (["select", "order", "limit", "on_conflict"].includes(key)) continue;
        const [op, ...rest] = value.split(".");
        const raw = rest.join(".");
        if (op === "eq") out = out.filter((r) => String(r[key]) === raw);
        if (op === "in") {
          const list = raw.replace(/^\(|\)$/g, "").split(",");
          out = out.filter((r) => list.includes(String(r[key])));
        }
        if (op === "is") out = out.filter((r) => (raw === "null" ? r[key] === null : String(r[key]) === raw));
      }
      const order = url.searchParams.get("order");
      if (order) {
        const [col, dir] = order.split(".");
        out.sort((a, b) => String(a[col] ?? "").localeCompare(String(b[col] ?? "")) * (dir === "desc" ? -1 : 1));
      }
      const limit = url.searchParams.get("limit");
      if (limit) out = out.slice(0, Number(limit));
      return send(200, out);
    }

    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const parsed = body ? JSON.parse(body) : null;
      if (req.method === "POST") {
        const incoming = Array.isArray(parsed) ? parsed : [parsed];
        const created = [];
        for (const item of incoming) {
          const onConflict = url.searchParams.get("on_conflict");
          if (onConflict) {
            const keys = onConflict.split(",");
            const existing = rows.find((r) => keys.every((k) => r[k] === item[k]));
            if (existing) {
              Object.assign(existing, item);
              created.push(existing);
              continue;
            }
          }
          if (table === "sor_observations" && rows.some((r) => r.ref === item.ref)) {
            return send(409, { code: "23505", message: "duplicate key value violates unique constraint" });
          }
          const now = new Date().toISOString();
          const defaults = {};
          if (["sor_observations", "action_plans", "assessments"].includes(table)) defaults.created_at = now;
          if (table === "sor_observations") {
            defaults.observed_at = now;
            defaults.status = "Open";
          }
          const row = { ...defaults, id: randomUUID(), ...item };
          rows.push(row);
          created.push(row);
        }
        return send(201, created);
      }
      if (req.method === "PATCH") {
        let out = [...rows];
        for (const [key, value] of url.searchParams.entries()) {
          if (["select", "order", "limit"].includes(key)) continue;
          const [op, ...rest] = value.split(".");
          if (op === "eq") out = out.filter((r) => String(r[key]) === rest.join("."));
        }
        out.forEach((row) => Object.assign(row, parsed));
        return send(200, out);
      }
      return send(405, { message: "method not allowed" });
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port, log }));
  });
}

/* ------------------------------------------------------------------ */
/* Démarrage de l'API compilée                                         */
/* ------------------------------------------------------------------ */
function startApi(port, env) {
  const child = spawn(process.execPath, ["dist-server/index.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", () => {});
  return child;
}

async function waitForApi(port) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) return true;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

const post = (port, pathName, body) =>
  fetch(`http://127.0.0.1:${port}${pathName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const get = (port, pathName) => fetch(`http://127.0.0.1:${port}${pathName}`);

/* ------------------------------------------------------------------ */
/* Scénarios                                                           */
/* ------------------------------------------------------------------ */
async function scenarioEmpty() {
  const state = Object.fromEntries(Object.keys(fixtures()).map((k) => [k, []]));
  const { server, port: dbPort } = await startFakePostgrest(state);
  const apiPort = 8811;
  const api = startApi(apiPort, {
    SUPABASE_URL: `http://127.0.0.1:${dbPort}`,
    SUPABASE_ANON_KEY: "test-anon",
  });
  await waitForApi(apiPort);

  const res = await get(apiPort, "/api/bootstrap");
  const body = await res.json();
  check("base vide → 200", res.status === 200, `HTTP ${res.status}`);
  check("base vide → collections []", ["teams", "employees", "sors", "actions"].every((k) => Array.isArray(body.data[k]) && body.data[k].length === 0));
  check("base vide → source=database", body.data.meta.source === "database");
  check("base vide → org.employees=0", body.data.org.employees === 0);
  check("base vide → user vide", body.data.user.name === "" && body.data.user.initials === "");

  const kpis = await (await get(apiPort, "/api/kpis")).json();
  check("base vide → KPI à 0", kpis.data.overallPerformance === 0 && kpis.data.employees === 0 && kpis.data.distribution && Object.keys(kpis.data.distribution).length === 0);
  check("base vide → topPerformers []", Array.isArray(kpis.data.topPerformers) && kpis.data.topPerformers.length === 0);

  api.kill();
  server.close();
}

async function scenarioPopulated() {
  const state = fixtures();
  const { server, port: dbPort } = await startFakePostgrest(state);
  const apiPort = 8812;
  const api = startApi(apiPort, {
    SUPABASE_URL: `http://127.0.0.1:${dbPort}`,
    SUPABASE_ANON_KEY: "test-anon",
    APP_USER_NAME: "Configured User",
    ORG_NAME: "Org From Config",
    // Les écritures ne sont testées qu'après validation explicite du schéma.
    DB_READ_ONLY: "false",
  });
  await waitForApi(apiPort);

  const { data } = await (await get(apiPort, "/api/bootstrap")).json();

  check("mapping équipe", data.teams.length === 1 && data.teams[0].name === "Alpha" && data.teams[0].supervisorId === "22222222-2222-4222-8222-222222222222");
  check("mapping superviseur (notes null)", data.supervisors.length === 1 && data.supervisors[0].leadership === null && data.supervisors[0].role === "");
  const emp = data.employees.find((e) => e.badge === "E-1");
  check("mapping employé (nom divisé)", emp && emp.firstName === "Employee" && emp.lastName === "One");
  check("score global pondéré 30/25/20/15/10", emp && emp.overall === 75, `overall=${emp?.overall}`);
  check("colonnes absentes → chaîne vide", emp && emp.email === "" && emp.phone === "" && emp.shift === "Day");
  check("historique non inventé", emp && Array.isArray(emp.history) && emp.history.length === 0);

  const sor = data.sors[0];
  check("mapping SOR (date/heure + département)", sor && sor.date.length === 10 && sor.time.length === 5 && sor.department === "Operations");
  check("pièces jointes non inventées", sor && sor.attachments.length === 0);

  const assessment = data.assessments[0];
  check("mapping évaluation (scores groupés)", assessment && Object.keys(assessment.scores).length === 2);
  check("overall calculé depuis les scores", assessment && assessment.overall === 60, `overall=${assessment?.overall}`);

  const training = data.trainings[0];
  check("mapping formation (participants)", training && training.participantIds.length === 2);

  check("utilisateur depuis la configuration", data.user.name === "Configured User" && data.user.initials === "CU");
  check("organisation depuis la configuration", data.org.name === "Org From Config" && data.org.employees === 2);

  /* Écritures -------------------------------------------------------- */
  const validSor = {
    teamId: "11111111-1111-4111-8111-111111111111",
    observerId: "22222222-2222-4222-8222-222222222222",
    employeeId: null,
    zone: "Zone A",
    category: "PPE",
    type: "Positive",
    riskLevel: "Low",
    description: "Observation positive avec une description suffisamment longue.",
    immediateAction: "Comportement salué.",
    rootCause: null,
    correctiveAction: null,
  };
  const created = await post(apiPort, "/api/sors", validSor);
  const createdBody = await created.json();
  check("création SOR → 201", created.status === 201, `HTTP ${created.status}`);
  check("création SOR → ref générée et persistée", createdBody.data?.ref?.startsWith("SOR-") && state.sor_observations.some((r) => r.ref === createdBody.data.ref));
  check("création SOR → mapping retourné", createdBody.data?.department === "Operations" && createdBody.data?.time?.length === 5);

  const short = await post(apiPort, "/api/sors", { ...validSor, description: "trop court" });
  check("description < 20 → 422", short.status === 422, `HTTP ${short.status}`);

  const noCorrective = await post(apiPort, "/api/sors", { ...validSor, type: "Improvement", riskLevel: "High", correctiveAction: null });
  const noCorrectiveBody = await noCorrective.json();
  check("risque élevé sans action corrective → 422", noCorrective.status === 422 && noCorrectiveBody.error.code === "CORRECTIVE_ACTION_REQUIRED");

  const action = await post(apiPort, "/api/actions", {
    title: "Nouvelle action corrective",
    description: "Test",
    sorId: null,
    teamId: "11111111-1111-4111-8111-111111111111",
    ownerId: "33333333-3333-4333-8333-333333333333",
    priority: "High",
    dueDate: "2024-06-30",
  });
  const actionBody = await action.json();
  check("création action → 201 + persistée", action.status === 201 && state.action_plans.some((r) => r.ref === actionBody.data.ref));

  const patchSor = await fetch(`http://127.0.0.1:${apiPort}/api/sors/${createdBody.data.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Closed" }),
  });
  const patchBody = await patchSor.json();
  check("changement de statut SOR confirmé par la base", patchSor.status === 200 && patchBody.data.status === "Closed");

  const badAssessment = await post(apiPort, "/api/assessments", {
    employeeId: "33333333-3333-4333-8333-333333333333",
    evaluatorId: null,
    period: "P",
    status: "Draft",
    scores: [{ criterionId: "safety.ppe", score: 5, evidence: "court" }],
  });
  check("note extrême sans preuve → 422 EVIDENCE_REQUIRED", badAssessment.status === 422 && (await badAssessment.json()).error.code === "EVIDENCE_REQUIRED");

  api.kill();
  server.close();
}

async function scenarioReadOnly() {
  const state = fixtures();
  const { server, port: dbPort, log } = await startFakePostgrest(state);
  const apiPort = 8817;
  // DB_READ_ONLY absent → verrou actif par défaut.
  const api = startApi(apiPort, {
    SUPABASE_URL: `http://127.0.0.1:${dbPort}`,
    SUPABASE_ANON_KEY: "test-anon",
  });
  await waitForApi(apiPort);

  const read = await get(apiPort, "/api/bootstrap");
  const readBody = await read.json();
  check("lecture seule → lecture autorisée", read.status === 200 && readBody.data.sors.length === 1);
  check("lecture seule → seules des requêtes GET ont été émises", log.every((entry) => entry.method === "GET"), JSON.stringify(log));

  const writes = [
    {
      name: "POST /api/sors (insert)",
      method: "POST",
      path: "/api/sors",
      body: {
        teamId: "11111111-1111-4111-8111-111111111111",
        observerId: null,
        employeeId: null,
        zone: "Zone A",
        category: "PPE",
        type: "Positive",
        riskLevel: "Low",
        description: "Tentative d'écriture en mode lecture seule, doit être refusée.",
        immediateAction: "Aucune.",
        rootCause: null,
        correctiveAction: null,
      },
    },
    { name: "PATCH /api/sors/:id (update)", method: "PATCH", path: "/api/sors/55555555-5555-4555-8555-555555555555", body: { status: "Closed" } },
    {
      name: "POST /api/actions (insert)",
      method: "POST",
      path: "/api/actions",
      body: {
        title: "Action refusée en lecture seule",
        description: null,
        sorId: null,
        teamId: "11111111-1111-4111-8111-111111111111",
        ownerId: null,
        priority: "Low",
        dueDate: "2025-01-31",
      },
    },
    { name: "PATCH /api/actions/:id (update)", method: "PATCH", path: "/api/actions/66666666-6666-4666-8666-666666666666", body: { progress: 100, status: "Completed" } },
    {
      name: "POST /api/assessments (insert + upsert scores)",
      method: "POST",
      path: "/api/assessments",
      body: {
        employeeId: "33333333-3333-4333-8333-333333333333",
        evaluatorId: null,
        period: "Period test",
        status: "Draft",
        scores: [{ criterionId: "safety.ppe", score: 3, evidence: "" }],
      },
    },
    {
      name: "PATCH /api/assessments/:id (update + upsert scores)",
      method: "PATCH",
      path: "/api/assessments/77777777-7777-4777-8777-777777777777",
      body: {
        employeeId: "33333333-3333-4333-8333-333333333333",
        evaluatorId: null,
        period: "Period test",
        status: "Validated",
        scores: [{ criterionId: "safety.ppe", score: 3, evidence: "" }],
      },
    },
    {
      name: "POST /api/trainings (insert + attendance)",
      method: "POST",
      path: "/api/trainings",
      body: {
        title: "Session refusée en lecture seule",
        category: "HSE",
        trainer: "Formateur",
        date: "2025-02-10",
        durationHours: 4,
        teamId: "11111111-1111-4111-8111-111111111111",
        participantIds: ["33333333-3333-4333-8333-333333333333"],
        required: true,
      },
    },
    { name: "PATCH /api/trainings/:id (update)", method: "PATCH", path: "/api/trainings/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", body: { status: "Completed" } },
  ];

  for (const write of writes) {
    const before = log.length;
    const res = await fetch(`http://127.0.0.1:${apiPort}${write.path}`, {
      method: write.method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(write.body),
    });
    const payload = await res.json();
    check(
      `lecture seule → ${write.name} refusé 403 DB_READ_ONLY`,
      res.status === 403 && payload?.error?.code === "DB_READ_ONLY",
      `HTTP ${res.status} ${payload?.error?.code ?? ""}`
    );
    check(`lecture seule → ${write.name} : aucune requête réseau`, log.length === before, `${log.length - before} requête(s) émise(s)`);
  }

  const sors = state.sor_observations.length;
  const actions = state.action_plans.length;
  const assessments = state.assessments.length;
  const trainings = state.training_sessions.length;
  check(
    "lecture seule → aucune ligne créée ni modifiée",
    sors === 1 && actions === 1 && assessments === 1 && trainings === 1 && state.sor_observations[0].status === "Open",
    `sors=${sors} actions=${actions} assessments=${assessments} trainings=${trainings}`
  );
  check("lecture seule → journal global sans écriture", log.every((entry) => entry.method === "GET"));

  api.kill();
  server.close();
}

async function scenarioNotConfigured() {
  const apiPort = 8813;
  const api = startApi(apiPort, { SUPABASE_URL: "", SUPABASE_ANON_KEY: "" });
  await waitForApi(apiPort);
  const res = await get(apiPort, "/api/bootstrap");
  const body = await res.json();
  check("base non configurée → 503 DB_NOT_CONFIGURED", res.status === 503 && body.error.code === "DB_NOT_CONFIGURED", `HTTP ${res.status}`);
  check("aucune donnée servie en repli", body.data === undefined);
  api.kill();
}

async function scenarioUnavailable() {
  const apiPort = 8814;
  const api = startApi(apiPort, {
    SUPABASE_URL: "http://127.0.0.1:9",
    SUPABASE_ANON_KEY: "test-anon",
  });
  await waitForApi(apiPort);
  const res = await get(apiPort, "/api/bootstrap");
  const body = await res.json();
  check("base injoignable → 503 DB_UNAVAILABLE", res.status === 503 && body.error.code === "DB_UNAVAILABLE", `HTTP ${res.status}`);
  api.kill();
}

async function scenarioForbidden() {
  const { server, port: dbPort } = await startFakePostgrest(fixtures(), { forbidden: true });
  const apiPort = 8815;
  const api = startApi(apiPort, {
    SUPABASE_URL: `http://127.0.0.1:${dbPort}`,
    SUPABASE_ANON_KEY: "test-anon",
  });
  await waitForApi(apiPort);
  const res = await get(apiPort, "/api/bootstrap");
  const body = await res.json();
  check("RLS → 403 DB_FORBIDDEN", res.status === 403 && body.error.code === "DB_FORBIDDEN", `HTTP ${res.status}`);
  api.kill();
  server.close();
}

async function scenarioSchemaMismatch() {
  const { server, port: dbPort } = await startFakePostgrest({ teams: [] });
  const apiPort = 8816;
  const api = startApi(apiPort, {
    SUPABASE_URL: `http://127.0.0.1:${dbPort}`,
    SUPABASE_ANON_KEY: "test-anon",
  });
  await waitForApi(apiPort);
  const res = await get(apiPort, "/api/bootstrap");
  const body = await res.json();
  check("table absente → 502 DB_SCHEMA_MISMATCH", res.status === 502 && body.error.code === "DB_SCHEMA_MISMATCH", `HTTP ${res.status}`);
  api.kill();
  server.close();
}

/* ------------------------------------------------------------------ */
await scenarioEmpty();
await scenarioPopulated();
await scenarioReadOnly();
await scenarioNotConfigured();
await scenarioUnavailable();
await scenarioForbidden();
await scenarioSchemaMismatch();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} vérifications réussies.`);
if (failed.length) {
  console.error("Échecs :", failed.map((f) => f.name).join(" | "));
  process.exit(1);
}
