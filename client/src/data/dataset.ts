import type {
  ActionPlan,
  AppUser,
  Assessment,
  Employee,
  FilterState,
  NotificationItem,
  ScoreSet,
  SorObservation,
  Supervisor,
  Team,
  TrainingSession,
} from "../types";
import { DEFAULT_WEIGHTS } from "./reference";

/**
 * ════════════════════════════════════════════════════════════════════
 *  DATASET — source de vérité unique côté client
 * ════════════════════════════════════════════════════════════════════
 *
 * Le dataset démarre VIDE. Il est rempli exclusivement par la réponse de
 * `GET /api/bootstrap`, c'est-à-dire par la base de données.
 *
 * Aucune valeur métier n'est définie ici : ni employé, ni équipe, ni
 * observation, ni KPI. En cas d'erreur de chargement, le dataset reste vide
 * et l'interface affiche 0 / "" / [] — jamais de données de démonstration.
 */

export interface ReferenceLists {
  sorCategories: string[];
  sorTypes: string[];
  riskLevels: string[];
  sorStatuses: string[];
  actionPriorities: string[];
  actionStatuses: string[];
  assessmentStatuses: string[];
  trainingCategories: string[];
  trainingStatuses: string[];
  employeeStatuses: string[];
  scoreWeights: ScoreSet;
}

export interface OrgInfo {
  name: string;
  site: string;
  country: string;
  employees: number;
  since: number | null;
  certifications: string[];
}

export interface Dataset {
  teams: Team[];
  supervisors: Supervisor[];
  employees: Employee[];
  sors: SorObservation[];
  actions: ActionPlan[];
  assessments: Assessment[];
  trainings: TrainingSession[];
  reference: ReferenceLists;
  org: OrgInfo;
  user: AppUser;
  loadedAt: string | null;
}

const EMPTY_REFERENCE: ReferenceLists = {
  sorCategories: [],
  sorTypes: [],
  riskLevels: [],
  sorStatuses: [],
  actionPriorities: [],
  actionStatuses: [],
  assessmentStatuses: [],
  trainingCategories: [],
  trainingStatuses: [],
  employeeStatuses: [],
  scoreWeights: DEFAULT_WEIGHTS,
};

export const EMPTY_DATASET: Dataset = {
  teams: [],
  supervisors: [],
  employees: [],
  sors: [],
  actions: [],
  assessments: [],
  trainings: [],
  reference: EMPTY_REFERENCE,
  org: { name: "", site: "", country: "", employees: 0, since: null, certifications: [] },
  user: { name: "", role: "", email: "", initials: "" },
  loadedAt: null,
};

let current: Dataset = EMPTY_DATASET;
const listeners = new Set<() => void>();

export function getDataset(): Dataset {
  return current;
}

export function setDataset(next: Partial<Dataset>): Dataset {
  current = { ...current, ...next };
  listeners.forEach((listener) => listener());
  return current;
}

export function resetDataset(): void {
  current = EMPTY_DATASET;
  listeners.forEach((listener) => listener());
}

export function subscribeDataset(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* ------------------------------------------------------------------ */
/* Sélecteurs — lisent toujours le dataset courant                     */
/* ------------------------------------------------------------------ */
export const teamById = (id: string | null | undefined) =>
  id ? current.teams.find((t) => t.id === id) : undefined;
export const employeeById = (id: string | null | undefined) =>
  id ? current.employees.find((e) => e.id === id) : undefined;
export const supervisorById = (id: string | null | undefined) =>
  id ? current.supervisors.find((s) => s.id === id) : undefined;
export const sorById = (id: string | null | undefined) => (id ? current.sors.find((s) => s.id === id) : undefined);
export const actionById = (id: string | null | undefined) =>
  id ? current.actions.find((a) => a.id === id) : undefined;
export const trainingById = (id: string | null | undefined) =>
  id ? current.trainings.find((t) => t.id === id) : undefined;
export const assessmentById = (id: string | null | undefined) =>
  id ? current.assessments.find((a) => a.id === id) : undefined;

/** Nom de l'observateur : superviseur ou employé réel, sinon chaîne vide. */
export const observerName = (id: string | null | undefined) =>
  supervisorById(id)?.name ?? employeeById(id)?.name ?? "";

export const teamName = (id: string | null | undefined) => teamById(id)?.name ?? "";

export const weightedScore = (scores: ScoreSet, weights = DEFAULT_WEIGHTS) => {
  const total =
    weights.productivity + weights.quality + weights.behavior + weights.hse + weights.teamwork || 1;
  return (
    Math.round(
      ((scores.productivity * weights.productivity +
        scores.quality * weights.quality +
        scores.behavior * weights.behavior +
        scores.hse * weights.hse +
        scores.teamwork * weights.teamwork) /
        total) *
        10
    ) / 10
  );
};

export const teamEmployees = (teamId: string) => current.employees.filter((e) => e.teamId === teamId);

const round1 = (v: number) => Math.round(v * 10) / 10;
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

export function teamAverage(teamId: string) {
  return round1(mean(teamEmployees(teamId).map((e) => e.overall)));
}

export function teamMetricAverage(teamId: string, metric: keyof ScoreSet) {
  return round1(mean(teamEmployees(teamId).map((e) => e.scores[metric])));
}

/** Liste des services réellement présents dans les données. */
export function departments(): string[] {
  const values = new Set<string>();
  current.employees.forEach((e) => e.department && values.add(e.department));
  current.teams.forEach((t) => t.department && values.add(t.department));
  return [...values].sort((a, b) => a.localeCompare(b));
}

/** Zones réellement présentes dans les données (aucune liste prédéfinie). */
export function zones(): string[] {
  const values = new Set<string>();
  current.sors.forEach((s) => s.zone && values.add(s.zone));
  current.teams.forEach((t) => t.zone && values.add(t.zone));
  return [...values].sort((a, b) => a.localeCompare(b));
}

/**
 * Notifications dérivées de l'état réel de la base : aucune alerte n'est
 * inventée. Sans données, la liste est vide.
 */
export function derivedNotifications(): NotificationItem[] {
  const items: NotificationItem[] = [];
  const overdue = current.actions.filter((a) => a.status === "Overdue");
  if (overdue.length) {
    items.push({
      id: "ntf-overdue",
      at: new Date().toISOString(),
      title: `${overdue.length} action(s) overdue`,
      body: "Corrective actions are past their due date.",
      kind: "alert",
      read: false,
      link: "/admin/actions",
    });
  }
  const pending = current.assessments.filter((a) => a.status === "Pending validation");
  if (pending.length) {
    items.push({
      id: "ntf-pending",
      at: new Date().toISOString(),
      title: `${pending.length} assessment(s) awaiting validation`,
      body: "Behavioural assessments are waiting for manager validation.",
      kind: "info",
      read: false,
      link: "/admin/behavioral",
    });
  }
  const openHighRisk = current.sors.filter(
    (s) => (s.riskLevel === "High" || s.riskLevel === "Critical") && s.status !== "Closed"
  );
  if (openHighRisk.length) {
    items.push({
      id: "ntf-sor",
      at: new Date().toISOString(),
      title: `${openHighRisk.length} open high-risk observation(s)`,
      body: "High or critical risk observations are not closed yet.",
      kind: "alert",
      read: false,
      link: "/admin/hse",
    });
  }
  return items;
}

/** Filtres : constants (aucune donnée métier). */
export const DEFAULT_FILTERS: FilterState = {
  period: "this-month",
  department: "all",
  teamId: "all",
  supervisorId: "all",
};

/**
 * Score superviseur : moyenne pondérée des critères RÉELLEMENT renseignés.
 * Le schéma de référence ne stocke aucune note de superviseur → `null`
 * (affiché « — »), jamais une note inventée.
 */
export function supervisorScore(supervisor: Supervisor): number | null {
  const results = teamAverage(supervisor.teamId);
  const parts: { value: number; weight: number }[] = [
    { value: results, weight: 30 },
    { value: supervisor.organization, weight: 20 },
    { value: supervisor.operationalFollowUp, weight: 15 },
    { value: supervisor.hseManagement, weight: 15 },
    { value: supervisor.communication, weight: 10 },
    { value: supervisor.development, weight: 10 },
  ].filter((p): p is { value: number; weight: number } => typeof p.value === "number");
  if (parts.length === 0) return null;
  const totalWeight = parts.reduce((a, p) => a + p.weight, 0);
  return round1(parts.reduce((a, p) => a + p.value * p.weight, 0) / totalWeight);
}

/**
 * Flux d'activité dérivé des enregistrements réels (aucun élément inventé).
 * Les entités absentes ne produisent aucune ligne.
 */
export function derivedActivity(limit = 16) {
  const items: {
    id: string;
    at: string;
    actor: string;
    kind: "assessment" | "sor" | "action" | "training" | "feedback";
    label: string;
    detail: string;
    refId?: string;
    link?: string;
  }[] = [];

  current.sors.forEach((sor) => {
    items.push({
      id: `act-sor-${sor.id}`,
      at: sor.observedAt,
      actor: observerName(sor.observerId),
      kind: "sor",
      label: `${sor.type === "Positive" ? "Positive observation" : "Improvement observation"} ${sor.ref}`,
      detail: sor.description,
      refId: sor.id,
      link: "/admin/hse",
    });
  });

  current.actions.forEach((action) => {
    items.push({
      id: `act-action-${action.id}`,
      at: `${action.createdAt}T00:00:00`,
      actor: employeeById(action.ownerId)?.name ?? "",
      kind: "action",
      label: `Action plan ${action.ref} · ${action.status}`,
      detail: action.title,
      refId: action.id,
      link: "/admin/actions",
    });
  });

  current.assessments.forEach((assessment) => {
    items.push({
      id: `act-asm-${assessment.id}`,
      at: `${assessment.submittedAt ?? assessment.createdAt}T00:00:00`,
      actor: supervisorById(assessment.evaluatorId)?.name ?? "",
      kind: "assessment",
      label: `Assessment ${assessment.ref} · ${assessment.status}`,
      detail: employeeById(assessment.employeeId)?.name ?? "",
      refId: assessment.id,
      link: "/admin/behavioral",
    });
  });

  current.trainings.forEach((training) => {
    items.push({
      id: `act-trn-${training.id}`,
      at: `${training.date}T00:00:00`,
      actor: training.trainer,
      kind: "training",
      label: `Training ${training.ref} · ${training.status}`,
      detail: training.title,
      refId: training.id,
      link: "/admin/training",
    });
  });

  return items
    .filter((item) => Boolean(item.at))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}
