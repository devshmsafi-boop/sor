import type { PostgrestClient } from "../db/client";
import { SELECT, TABLE } from "../db/schema";
import type {
  ActionRow,
  AssessmentRow,
  AssessmentScoreRow,
  ContractRow,
  EmployeeRow,
  Form6SubmissionRow,
  Form6SubmissionSummaryRow,
  ReportZoneOptionRow,
  SorRow,
  SupervisorRow,
  TeamRow,
  TrainingAttendanceRow,
  TrainingRow,
} from "../db/schema";
import {
  mapAction,
  mapAssessments,
  mapContract,
  mapEmployee,
  mapForm6Submission,
  mapForm6SubmissionSummary,
  mapSor,
  mapSupervisor,
  mapTeam,
  mapTrainings,
} from "../domain/map";

export interface RawDataset {
  teams: TeamRow[];
  supervisors: SupervisorRow[];
  employees: EmployeeRow[];
  sors: SorRow[];
  actions: ActionRow[];
  assessments: AssessmentRow[];
  assessmentScores: AssessmentScoreRow[];
  trainings: TrainingRow[];
  attendance: TrainingAttendanceRow[];
}

/**
 * Lecture intégrale des tables du schéma de référence.
 * Une erreur PostgREST remonte telle quelle : l'API renverra une erreur
 * explicite, jamais un jeu de données de démonstration.
 */
export async function loadRawDataset(db: PostgrestClient): Promise<RawDataset> {
  const [teams, supervisors, employees, sors, actions, assessments, assessmentScores, trainings, attendance] =
    await Promise.all([
      db.select<TeamRow>(TABLE.teams, { select: SELECT.teams, order: "name.asc" }),
      db.select<SupervisorRow>(TABLE.supervisors, { select: SELECT.supervisors, order: "full_name.asc" }),
      db.select<EmployeeRow>(TABLE.employees, { select: SELECT.employees, order: "full_name.asc" }),
      db.select<SorRow>(TABLE.sors, { select: SELECT.sors, order: "observed_at.desc" }),
      db.select<ActionRow>(TABLE.actions, { select: SELECT.actions, order: "due_date.asc" }),
      db.select<AssessmentRow>(TABLE.assessments, { select: SELECT.assessments, order: "created_at.desc" }),
      db.select<AssessmentScoreRow>(TABLE.assessmentScores, { select: SELECT.assessmentScores }),
      db.select<TrainingRow>(TABLE.trainings, { select: SELECT.trainings, order: "session_date.desc" }),
      db.select<TrainingAttendanceRow>(TABLE.trainingAttendance, { select: SELECT.trainingAttendance }),
    ]);

  return { teams, supervisors, employees, sors, actions, assessments, assessmentScores, trainings, attendance };
}

/** Mapping brut → DTO consommé par le client. */
export function toDtos(raw: RawDataset) {
  const teamById = new Map(raw.teams.map((t) => [t.id, t]));
  const supervisorByTeam = new Map<string, SupervisorRow>();
  for (const supervisor of raw.supervisors) {
    if (!supervisorByTeam.has(supervisor.team_id)) supervisorByTeam.set(supervisor.team_id, supervisor);
  }
  const departmentOfTeam = (teamId: string | null) => (teamId ? teamById.get(teamId)?.department ?? "" : "");

  const teams = raw.teams.map((team) => mapTeam(team, supervisorByTeam.get(team.id)?.id ?? null));
  const supervisors = raw.supervisors.map((supervisor) => mapSupervisor(supervisor, departmentOfTeam(supervisor.team_id)));
  const employees = raw.employees.map((employee) => mapEmployee(employee, teamById.get(employee.team_id)?.shift ?? ""));
  const sors = raw.sors.map((sor) => mapSor(sor, departmentOfTeam(sor.team_id)));
  const actions = raw.actions.map(mapAction);
  const assessments = mapAssessments(raw.assessments, raw.assessmentScores);
  const trainings = mapTrainings(raw.trainings, raw.attendance);

  return { teams, supervisors, employees, sors, actions, assessments, trainings };
}

/* ------------------------------------------------------------------ */
/* Lectures ciblées (routes unitaires)                                 */
/* ------------------------------------------------------------------ */
export async function teamExists(db: PostgrestClient, teamId: string): Promise<boolean> {
  const rows = await db.select<{ id: string }>(TABLE.teams, {
    select: "id",
    filters: { id: { op: "eq", value: teamId } },
    limit: 1,
  });
  return rows.length > 0;
}

export async function loadSors(db: PostgrestClient) {
  const rows = await db.select<SorRow>(TABLE.sors, { select: SELECT.sors, order: "observed_at.desc" });
  return rows.map((row) => mapSor(row, ""));
}

export async function loadSorById(db: PostgrestClient, id: string) {
  const rows = await db.select<SorRow>(TABLE.sors, {
    select: SELECT.sors,
    filters: { id: { op: "eq", value: id } },
    limit: 1,
  });
  return rows[0] ?? null;
}

export async function loadSorPdfPathById(db: PostgrestClient, id: string) {
  const rows = await db.select<{ id: string; pdf_url: string | null }>(TABLE.sors, {
    select: "id,pdf_url",
    filters: { id: { op: "eq", value: id } },
    limit: 1,
  });
  return rows[0] ?? null;
}

export async function loadActionById(db: PostgrestClient, id: string) {
  const rows = await db.select<ActionRow>(TABLE.actions, {
    select: SELECT.actions,
    filters: { id: { op: "eq", value: id } },
    limit: 1,
  });
  return rows[0] ?? null;
}

export async function loadAssessmentById(db: PostgrestClient, id: string) {
  const [rows, scores] = await Promise.all([
    db.select<AssessmentRow>(TABLE.assessments, {
      select: SELECT.assessments,
      filters: { id: { op: "eq", value: id } },
      limit: 1,
    }),
    db.select<AssessmentScoreRow>(TABLE.assessmentScores, {
      select: SELECT.assessmentScores,
      filters: { assessment_id: { op: "eq", value: id } },
    }),
  ]);
  if (!rows[0]) return null;
  return mapAssessments(rows, scores)[0] ?? null;
}

export async function loadTrainingById(db: PostgrestClient, id: string) {
  const [rows, attendance] = await Promise.all([
    db.select<TrainingRow>(TABLE.trainings, {
      select: SELECT.trainings,
      filters: { id: { op: "eq", value: id } },
      limit: 1,
    }),
    db.select<TrainingAttendanceRow>(TABLE.trainingAttendance, {
      select: SELECT.trainingAttendance,
      filters: { session_id: { op: "eq", value: id } },
    }),
  ]);
  if (!rows[0]) return null;
  return mapTrainings(rows, attendance)[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Formulaire n°6 — contrats et soumissions                            */
/* ------------------------------------------------------------------ */

/**
 * Lecture publique : le bloc contrat de l'en-tête du Formulaire n°6
 * (Contrat N° / Libellé / Chef de projet / Entreprise / Durée / Fréquence)
 * est chargé depuis la base, jamais saisi à la main sur la page publique.
 */
export async function loadContracts(db: PostgrestClient) {
  const rows = await db.select<ContractRow>(TABLE.contracts, {
    select: SELECT.contracts,
    order: "numero_contrat.asc",
  });
  return rows.map(mapContract);
}

export async function loadReportZoneOptions(db: PostgrestClient) {
  const rows = await db.select<ReportZoneOptionRow>(TABLE.reportZoneOptions, {
    select: SELECT.reportZoneOptions,
    order: "sort_order.asc",
  });
  return rows.map(({ sector, unit, location }) => ({ sector, unit, location }));
}

export async function loadContractById(db: PostgrestClient, id: string) {
  const rows = await db.select<ContractRow>(TABLE.contracts, {
    select: SELECT.contracts,
    filters: { id: { op: "eq", value: id } },
    limit: 1,
  });
  return rows[0] ? mapContract(rows[0]) : null;
}

export async function contractExists(db: PostgrestClient, contractId: string): Promise<boolean> {
  const rows = await db.select<{ id: string }>(TABLE.contracts, {
    select: "id",
    filters: { id: { op: "eq", value: contractId } },
    limit: 1,
  });
  return rows.length > 0;
}

/** Réservé admin : historique des soumissions du Formulaire n°6. */
export async function loadForm6Submissions(db: PostgrestClient) {
  const rows = await db.select<Form6SubmissionSummaryRow>(TABLE.form6Submissions, {
    select: "id,contract_id,periode_debut,periode_fin,heures_travaillees,accidents_avec_arret,accidents_sans_arret,taux_actions_accident,nb_spa,nb_sor,taux_actions_sor,taux_actions_evaluations,observations,pdf_url,created_at",
    order: "created_at.desc",
  });
  return rows.map(mapForm6SubmissionSummary);
}

export async function loadForm6SubmissionRowById(db: PostgrestClient, id: string) {
  const rows = await db.select<Form6SubmissionRow>(TABLE.form6Submissions, {
    select: SELECT.form6Submissions,
    filters: { id: { op: "eq", value: id } },
    limit: 1,
  });
  return rows[0] ?? null;
}

export async function loadForm6SubmissionById(db: PostgrestClient, id: string) {
  const row = await loadForm6SubmissionRowById(db, id);
  return row ? mapForm6Submission(row) : null;
}

export async function loadForm6PdfPathById(db: PostgrestClient, id: string) {
  const rows = await db.select<{ id: string; pdf_url: string | null }>(TABLE.form6Submissions, {
    select: "id,pdf_url",
    filters: { id: { op: "eq", value: id } },
    limit: 1,
  });
  return rows[0] ?? null;
}
