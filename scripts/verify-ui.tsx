/**
 * Vérification de rendu (React SSR) de tous les écrans SOR-AB.
 *
 * Objectif : garantir que chaque page reste fonctionnelle lorsque la base est
 * vide, non configurée ou en erreur — sans jamais afficher de données fictives
 * ni planter (tableaux vides, graphiques vides, sélecteurs sans option).
 *
 * Usage : npx tsx scripts/verify-ui.tsx
 */
import React from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

/* ------------------------- environnement DOM minimal --------------- */
const store = new Map<string, string>();
const element = {
  classList: { toggle: () => {}, add: () => {}, remove: () => {}, contains: () => false },
  style: {},
  setAttribute: () => {},
  appendChild: () => {},
};
const g = globalThis as unknown as Record<string, unknown>;
g.document = {
  documentElement: element,
  body: element,
  addEventListener: () => {},
  removeEventListener: () => {},
  createElement: () => element,
  querySelector: () => null,
};
g.window = {
  setTimeout: (fn: () => void) => 0,
  clearTimeout: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  location: { pathname: "/", hash: "" },
  innerWidth: 1440,
  innerHeight: 900,
};
g.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};
g.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
g.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
g.requestAnimationFrame = (fn: () => void) => setTimeout(fn, 0);

/* ------------------------------ données ---------------------------- */
type Mode = "empty" | "populated" | "error";

const UUID = {
  team: "11111111-1111-4111-8111-111111111111",
  supervisor: "22222222-2222-4222-8222-222222222222",
  employee: "33333333-3333-4333-8333-333333333333",
  sor: "55555555-5555-4555-8555-555555555555",
  action: "66666666-6666-4666-8666-666666666666",
  assessment: "77777777-7777-4777-8777-777777777777",
  training: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
};

const reference = {
  sorCategories: ["Safe behavior", "At-risk behavior", "Environment", "Equipment", "Work procedure", "PPE", "Organization", "Other"],
  sorTypes: ["Positive", "Improvement"],
  riskLevels: ["Low", "Medium", "High", "Critical"],
  sorStatuses: ["Open", "In review", "Action assigned", "Closed"],
  actionPriorities: ["Low", "Medium", "High", "Critical"],
  actionStatuses: ["New", "In progress", "Pending verification", "Completed", "Overdue"],
  assessmentStatuses: ["Draft", "Pending validation", "Validated"],
  trainingCategories: ["HSE", "Technical", "Behavioral", "Operational", "Leadership"],
  trainingStatuses: ["Completed", "In progress", "Scheduled", "Expired", "Cancelled"],
  employeeStatuses: ["active", "training", "on-leave", "review"],
  scoreWeights: { productivity: 30, quality: 25, behavior: 20, hse: 15, teamwork: 10 },
};

const populated = {
  teams: [
    { id: UUID.team, code: "ALP", name: "Alpha", supervisorId: UUID.supervisor, department: "Operations", zone: "Zone A", site: "Site Test", shift: "Day" },
  ],
  supervisors: [
    {
      id: UUID.supervisor,
      name: "Supervisor One",
      role: "",
      email: "sup@example.test",
      phone: "",
      teamId: UUID.team,
      department: "Operations",
      hiredAt: "2020-01-05",
      leadership: null,
      organization: null,
      operationalFollowUp: null,
      hseManagement: null,
      communication: null,
      development: null,
    },
  ],
  employees: [
    {
      id: UUID.employee,
      badge: "E-1",
      firstName: "Employee",
      lastName: "One",
      name: "Employee One",
      jobTitle: "Operator",
      teamId: UUID.team,
      supervisorId: UUID.supervisor,
      department: "Operations",
      hiredAt: "2021-03-01",
      email: "",
      phone: "",
      shift: "Day",
      status: "active",
      scores: { productivity: 90, quality: 80, behavior: 70, hse: 60, teamwork: 50 },
      overall: 75,
      trend: 1.5,
      history: [],
      goals: [],
      skills: [],
      evaluationCoverage: true,
    },
  ],
  sors: [
    {
      id: UUID.sor,
      ref: "SOR-2024-0001",
      observedAt: "2024-05-02T08:30:00+00:00",
      date: "2024-05-02",
      time: "08:30",
      observerId: UUID.supervisor,
      employeeId: UUID.employee,
      teamId: UUID.team,
      department: "Operations",
      zone: "Zone A",
      category: "PPE",
      type: "Improvement",
      riskLevel: "High",
      description: "Casque non attaché observé à proximité du convoyeur principal.",
      immediateAction: "Zone sécurisée.",
      rootCause: "Oubli",
      correctiveAction: "Rappel",
      status: "Open",
      attachments: [],
      validatedBy: null,
    },
  ],
  actions: [
    {
      id: UUID.action,
      ref: "ACT-1",
      title: "Rappel PPE",
      description: "Briefing",
      sorId: UUID.sor,
      teamId: UUID.team,
      ownerId: UUID.employee,
      priority: "High",
      createdAt: "2024-05-03",
      dueDate: "2024-05-20",
      status: "In progress",
      progress: 40,
      history: [],
    },
  ],
  assessments: [
    {
      id: UUID.assessment,
      ref: "BA-1",
      employeeId: UUID.employee,
      evaluatorId: UUID.supervisor,
      period: "Period 2024-05",
      createdAt: "2024-05-01",
      submittedAt: "2024-05-10",
      status: "Validated",
      scores: { "safety.ppe": { criterionId: "safety.ppe", score: 2, evidence: "Deux écarts constatés." } },
      overall: 60,
      strengths: "Rigoureux",
      improvements: "",
      recommendedActions: "",
      employeeFeedback: "",
      justification: "",
    },
  ],
  trainings: [
    {
      id: UUID.training,
      ref: "TRN-1",
      title: "LOTO",
      category: "HSE",
      trainer: "Internal",
      date: "2024-04-01",
      durationHours: 4,
      participantIds: [UUID.employee],
      teamId: UUID.team,
      status: "Completed",
      completionRate: 90,
      skills: ["LOTO"],
      location: "",
      required: true,
      description: "",
    },
  ],
  reference,
  org: { name: "Org From Config", site: "Site Test", country: "", employees: 1, since: null, certifications: [] },
  user: { name: "Configured User", role: "", email: "", initials: "CU" },
  meta: { generatedAt: new Date().toISOString(), source: "database", counts: {} },
};

let mode: Mode = "empty";
g.fetch = async () => {
  if (mode === "error") {
    return new Response(JSON.stringify({ error: { code: "DB_UNAVAILABLE", message: "Base injoignable." } }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
  const payload = mode === "empty" ? { ...populated, teams: [], supervisors: [], employees: [], sors: [], actions: [], assessments: [], trainings: [], org: { ...populated.org, employees: 0 }, user: { name: "", role: "", email: "", initials: "" } } : populated;
  return new Response(JSON.stringify({ data: payload }), { status: 200, headers: { "Content-Type": "application/json" } });
};

/* ------------------------------ rendu ------------------------------ */
const load = async () => {
  const { AppProvider } = await import("../client/src/hooks/useApp");
  const datasetModule = await import("../client/src/data/dataset");
  const modules = await Promise.all([
    import("../client/src/pages/Overview"),
    import("../client/src/pages/EmployeePerformance"),
    import("../client/src/pages/EmployeeProfile"),
    import("../client/src/pages/Employees"),
    import("../client/src/pages/Supervisors"),
    import("../client/src/pages/Teams"),
    import("../client/src/pages/TeamDetail"),
    import("../client/src/pages/Behavioral"),
    import("../client/src/pages/Hse"),
    import("../client/src/pages/Actions"),
    import("../client/src/pages/Training"),
    import("../client/src/pages/Reports"),
    import("../client/src/pages/Settings"),
  ]);
  return { AppProvider, modules, datasetModule };
};

const routes: [string, number][] = [
  ["/", 0],
  ["/performance", 1],
  [`/performance/employees/${UUID.employee}`, 2],
  ["/employees", 3],
  ["/supervisors", 4],
  ["/teams", 5],
  [`/teams/${UUID.team}`, 6],
  ["/behavioral", 7],
  ["/hse", 8],
  ["/actions", 9],
  ["/training", 10],
  ["/reports", 11],
  ["/settings", 12],
];

const failures: string[] = [];
const { AppProvider, modules, datasetModule } = await load();

async function renderAll(label: Mode) {
  mode = label;
  // Le dataset est la source de vérité : on le remplit exactement comme le
  // ferait `/api/bootstrap` pour tester le rendu des données réelles.
  if (label === "populated") datasetModule.setDataset(populated as never);
  else datasetModule.resetDataset();
  for (const [route, index] of routes) {
    const Page = (modules[index] as { default: React.ComponentType }).default;
    try {
      const html = renderToString(
        React.createElement(
          AppProvider,
          null,
          React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(Page))
        )
      );
      if (html.includes("NaN")) failures.push(`${label} ${route} : "NaN" affiché`);
      if (html.includes("undefined</")) failures.push(`${label} ${route} : "undefined" affiché`);
      // Les données réelles doivent apparaître quand elles existent, et
      // JAMAIS quand la base est vide ou en erreur.
      if (route === "/employees") {
        if (label === "populated" && !html.includes("Employee One")) failures.push(`${label} ${route} : employé réel absent du rendu`);
        if (label !== "populated" && html.includes("Employee One")) failures.push(`${label} ${route} : donnée affichée sans base`);
      }
      if (route === "/teams" && label === "populated" && !html.includes("Alpha")) failures.push(`${label} ${route} : équipe réelle absente du rendu`);
      console.log(`PASS  ${label.padEnd(9)} ${route}`);
    } catch (err) {
      failures.push(`${label} ${route} : ${(err as Error).message}`);
      console.log(`FAIL  ${label.padEnd(9)} ${route} — ${(err as Error).message}`);
    }
  }
}

await renderAll("empty");
await renderAll("populated");
await renderAll("error");

if (failures.length) {
  console.error(`\n${failures.length} échec(s) :`);
  failures.forEach((f) => console.error(` - ${f}`));
  process.exit(1);
}
console.log(`\n${routes.length * 3} rendus réussis (base vide, base remplie, erreur de connexion).`);
