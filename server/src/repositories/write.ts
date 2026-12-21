import type { PostgrestClient } from "../db/client";
import { randomUUID } from "node:crypto";
import { DbError } from "../db/errors";
import { TABLE } from "../db/schema";
import type {
  ActionRow,
  AssessmentRow,
  AssessmentScoreRow,
  SorRow,
  TrainingAttendanceRow,
  TrainingRow,
} from "../db/schema";
import { mapAction, mapSor } from "../domain/map";
import {
  contractExists,
  loadActionById,
  loadAssessmentById,
  loadSorById,
  loadTrainingById,
  teamExists,
} from "./read";

/* ------------------------------------------------------------------ */
/* Références métier                                                   */
/* ------------------------------------------------------------------ */
/**
 * `sor_observations.ref`, `action_plans.ref`, `assessments.ref` et
 * `training_sessions.ref` sont NOT NULL + UNIQUE sans valeur par défaut :
 * l'application doit fournir un identifiant. On génère un identifiant
 * technique (année + base36) et on réessaie en cas de collision (23505).
 * Si l'écosystème existant impose un format, `input.ref` peut être fourni et
 * sera utilisé tel quel.
 */
function makeRef(prefix: string): string {
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, "0");
  return `${prefix}-${year}-${random}`;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof DbError &&
    err.code === "DB_CONSTRAINT_VIOLATION" &&
    (err.details as { code?: string } | undefined)?.code === "23505"
  );
}

async function insertWithRef<T>(
  db: PostgrestClient,
  table: string,
  prefix: string,
  build: (ref: string) => Record<string, unknown>,
  providedRef?: string
): Promise<T> {
  let lastError: unknown = null;
  const attempts = providedRef ? 1 : 5;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const ref = providedRef ?? makeRef(prefix);
    try {
      const rows = await db.insert<T>(table, build(ref));
      const row = rows[0];
      if (!row) {
        throw new DbError("DB_UPSTREAM_ERROR", "La base n'a retourné aucune ligne après insertion.", 502);
      }
      return row;
    } catch (err) {
      lastError = err;
      if (!isUniqueViolation(err) || providedRef) throw err;
    }
  }
  throw lastError instanceof DbError
    ? lastError
    : new DbError("DB_CONSTRAINT_VIOLATION", "Impossible de générer une référence unique.", 422);
}

/* ------------------------------------------------------------------ */
/* Observations SOR                                                    */
/* ------------------------------------------------------------------ */
export interface SorInput {
  ref?: string;
  observedAt?: string;
  teamId: string;
  observerId?: string | null;
  employeeId?: string | null;
  zone: string;
  category: string;
  type: string;
  riskLevel: string;
  description: string;
  immediateAction: string;
  rootCause?: string | null;
  correctiveAction?: string | null;
  status?: string;
}

export interface PublicSorInput {
  ref?: string;
  observedAt: string;
  observerName: string;
  responsibleName: string;
  zone: string;
  category: string;
  riskLevel: string;
  description: string;
  immediateActionRequired: boolean | null;
  personUnderstands: boolean | null;
  rootCause: string;
  causeClassification: string;
  preventionAction: string;
  actionOwner: string;
  actionDate: string;
  pdfUrl: string;
}

export async function createPublicSorSubmission(db: PostgrestClient, input: PublicSorInput) {
  const ref = input.ref?.trim() || `SOR-${new Date(input.observedAt).getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  await db.insertMinimal(TABLE.sors, {
    ref,
    observed_at: input.observedAt,
    observer_name: input.observerName,
    team_id: null,
    observer_id: null,
    employee_id: null,
    zone: input.zone,
    category: input.category,
    type: "Improvement",
    risk_level: input.riskLevel,
    description: input.description,
    immediate_action: input.immediateActionRequired === null ? "" : input.immediateActionRequired ? "Oui" : "Non",
    root_cause: input.rootCause,
    corrective_action: input.preventionAction,
    cause_classification: input.causeClassification,
    report_details: {
      personUnderstands: input.personUnderstands,
      responsibleName: input.responsibleName,
      actionOwner: input.actionOwner,
      actionDate: input.actionDate,
    },
    pdf_url: input.pdfUrl,
    status: "Open",
  });
  return { ref };
}

export async function createSor(db: PostgrestClient, input: SorInput) {
  if (!(await teamExists(db, input.teamId))) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "L'équipe référencée n'existe pas dans la base.", 422, {
      code: "UNKNOWN_TEAM",
    });
  }
  const row = await insertWithRef<SorRow>(
    db,
    TABLE.sors,
    "SOR",
    (ref) => ({
      ref,
      ...(input.observedAt ? { observed_at: input.observedAt } : {}),
      team_id: input.teamId,
      observer_id: input.observerId || null,
      employee_id: input.employeeId || null,
      zone: input.zone,
      category: input.category,
      type: input.type,
      risk_level: input.riskLevel,
      description: input.description,
      immediate_action: input.immediateAction,
      root_cause: input.rootCause || null,
      corrective_action: input.correctiveAction || null,
      status: input.status ?? "Open",
    }),
    input.ref
  );
  const stored = await loadSorById(db, row.id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Observation introuvable après insertion.", 502);
  const teams = await db.select<{ id: string; department: string }>(TABLE.teams, {
    select: "id,department",
    filters: { id: { op: "eq", value: stored.team_id } },
    limit: 1,
  });
  return mapSor(stored, teams[0]?.department ?? "");
}

export async function updateSorStatus(
  db: PostgrestClient,
  id: string,
  patch: { status?: string; validatedBy?: string | null }
) {
  const values: Record<string, unknown> = {};
  if (patch.status) {
    values.status = patch.status;
    if (patch.status === "Closed") values.validated_at = new Date().toISOString();
  }
  if (patch.validatedBy !== undefined) values.validated_by = patch.validatedBy;
  if (Object.keys(values).length === 0) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "Aucun champ à mettre à jour.", 422, { code: "EMPTY_PATCH" });
  }
  const updated = await db.update<SorRow>(TABLE.sors, { id: { op: "eq", value: id } }, values);
  if (updated.length === 0) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "Observation introuvable ou mise à jour refusée.", 404, {
      code: "SOR_NOT_FOUND_OR_FORBIDDEN",
    });
  }
  const stored = await loadSorById(db, id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Observation introuvable après mise à jour.", 502);
  const teams = await db.select<{ id: string; department: string }>(TABLE.teams, {
    select: "id,department",
    filters: { id: { op: "eq", value: stored.team_id } },
    limit: 1,
  });
  return mapSor(stored, teams[0]?.department ?? "");
}

/* ------------------------------------------------------------------ */
/* Plans d'action                                                      */
/* ------------------------------------------------------------------ */
export interface ActionInput {
  ref?: string;
  title: string;
  description?: string | null;
  sorId?: string | null;
  teamId: string;
  ownerId?: string | null;
  priority: string;
  dueDate: string;
  status?: string;
  progress?: number;
}

export async function createAction(db: PostgrestClient, input: ActionInput) {
  if (!(await teamExists(db, input.teamId))) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "L'équipe référencée n'existe pas dans la base.", 422, {
      code: "UNKNOWN_TEAM",
    });
  }
  const row = await insertWithRef<ActionRow>(
    db,
    TABLE.actions,
    "ACT",
    (ref) => ({
      ref,
      title: input.title,
      description: input.description || null,
      sor_id: input.sorId || null,
      team_id: input.teamId,
      owner_id: input.ownerId || null,
      priority: input.priority,
      due_date: input.dueDate,
      status: input.status ?? "New",
      progress: input.progress ?? 0,
    }),
    input.ref
  );
  const stored = await loadActionById(db, row.id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Action introuvable après insertion.", 502);
  return mapAction(stored);
}

export async function updateAction(
  db: PostgrestClient,
  id: string,
  patch: Partial<{
    title: string;
    description: string | null;
    ownerId: string | null;
    priority: string;
    dueDate: string;
    status: string;
    progress: number;
  }>
) {
  const values: Record<string, unknown> = {};
  if (patch.title !== undefined) values.title = patch.title;
  if (patch.description !== undefined) values.description = patch.description || null;
  if (patch.ownerId !== undefined) values.owner_id = patch.ownerId || null;
  if (patch.priority !== undefined) values.priority = patch.priority;
  if (patch.dueDate !== undefined) values.due_date = patch.dueDate;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.progress !== undefined) values.progress = Math.max(0, Math.min(100, Math.round(patch.progress)));
  if (Object.keys(values).length === 0) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "Aucun champ à mettre à jour.", 422, { code: "EMPTY_PATCH" });
  }
  const updated = await db.update<ActionRow>(TABLE.actions, { id: { op: "eq", value: id } }, values);
  if (updated.length === 0) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "Action introuvable ou mise à jour refusée.", 404, {
      code: "ACTION_NOT_FOUND_OR_FORBIDDEN",
    });
  }
  const stored = await loadActionById(db, id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Action introuvable après mise à jour.", 502);
  return mapAction(stored);
}

/* ------------------------------------------------------------------ */
/* Évaluations comportementales                                        */
/* ------------------------------------------------------------------ */
export interface AssessmentInput {
  ref?: string;
  employeeId: string;
  evaluatorId?: string | null;
  period: string;
  status: "Draft" | "Pending validation" | "Validated";
  overall?: number | null;
  strengths?: string | null;
  improvements?: string | null;
  recommendedActions?: string | null;
  employeeFeedback?: string | null;
  justification?: string | null;
  submittedAt?: string | null;
  scores: { criterionId: string; score: number | null; evidence: string }[];
}

async function syncScores(db: PostgrestClient, assessmentId: string, scores: AssessmentInput["scores"]) {
  const rows = scores.map((score) => ({
    assessment_id: assessmentId,
    criterion_id: score.criterionId,
    score: score.score,
    evidence: score.evidence?.trim() ? score.evidence : null,
  }));
  if (rows.length === 0) return;
  await db.upsert<AssessmentScoreRow>(TABLE.assessmentScores, rows, "assessment_id,criterion_id");
}

export async function createAssessment(db: PostgrestClient, input: AssessmentInput) {
  const row = await insertWithRef<AssessmentRow>(
    db,
    TABLE.assessments,
    "BA",
    (ref) => ({
      ref,
      employee_id: input.employeeId,
      evaluator_id: input.evaluatorId || null,
      period: input.period,
      status: input.status,
      overall: input.overall ?? null,
      strengths: input.strengths || null,
      improvements: input.improvements || null,
      recommended_actions: input.recommendedActions || null,
      employee_feedback: input.employeeFeedback || null,
      justification: input.justification || null,
      submitted_at: input.submittedAt || null,
    }),
    input.ref
  );
  await syncScores(db, row.id, input.scores);
  const stored = await loadAssessmentById(db, row.id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Évaluation introuvable après insertion.", 502);
  return stored;
}

export async function updateAssessment(db: PostgrestClient, id: string, input: AssessmentInput) {
  const values: Record<string, unknown> = {
    employee_id: input.employeeId,
    evaluator_id: input.evaluatorId || null,
    period: input.period,
    status: input.status,
    overall: input.overall ?? null,
    strengths: input.strengths || null,
    improvements: input.improvements || null,
    recommended_actions: input.recommendedActions || null,
    employee_feedback: input.employeeFeedback || null,
    justification: input.justification || null,
    submitted_at: input.submittedAt || null,
  };
  const updated = await db.update<AssessmentRow>(TABLE.assessments, { id: { op: "eq", value: id } }, values);
  if (updated.length === 0) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "Évaluation introuvable ou mise à jour refusée.", 404, {
      code: "ASSESSMENT_NOT_FOUND_OR_FORBIDDEN",
    });
  }
  await syncScores(db, id, input.scores);
  const stored = await loadAssessmentById(db, id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Évaluation introuvable après mise à jour.", 502);
  return stored;
}

/* ------------------------------------------------------------------ */
/* Formation                                                           */
/* ------------------------------------------------------------------ */
export interface TrainingInput {
  ref?: string;
  title: string;
  category: string;
  trainer: string;
  date: string;
  durationHours: number;
  teamId?: string | null;
  status?: string;
  completionRate?: number;
  skills?: string[];
  required?: boolean;
  participantIds: string[];
}

export async function createTraining(db: PostgrestClient, input: TrainingInput) {
  const row = await insertWithRef<TrainingRow>(
    db,
    TABLE.trainings,
    "TRN",
    (ref) => ({
      ref,
      title: input.title,
      category: input.category,
      trainer: input.trainer,
      session_date: input.date,
      duration_hours: input.durationHours,
      team_id: input.teamId || null,
      status: input.status ?? "Scheduled",
      completion_rate: input.completionRate ?? 0,
      skills: input.skills ?? [],
      required: input.required ?? false,
    }),
    input.ref
  );
  if (input.participantIds.length > 0) {
    await db.insert<TrainingAttendanceRow>(
      TABLE.trainingAttendance,
      input.participantIds.map((employeeId) => ({
        session_id: row.id,
        employee_id: employeeId,
        attended: false,
      }))
    );
  }
  const stored = await loadTrainingById(db, row.id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Session introuvable après insertion.", 502);
  return stored;
}

export async function updateTrainingStatus(db: PostgrestClient, id: string, status: string) {
  const updated = await db.update<TrainingRow>(TABLE.trainings, { id: { op: "eq", value: id } }, { status });
  if (updated.length === 0) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "Session introuvable ou mise à jour refusée.", 404, {
      code: "TRAINING_NOT_FOUND_OR_FORBIDDEN",
    });
  }
  const stored = await loadTrainingById(db, id);
  if (!stored) throw new DbError("DB_UPSTREAM_ERROR", "Session introuvable après mise à jour.", 502);
  return stored;
}

/* ------------------------------------------------------------------ */
/* Formulaire n°6 — soumission publique                                */
/* ------------------------------------------------------------------ */
export interface Form6SubmissionInput {
  contractId: string;
  periodeDebut: string;
  periodeFin: string;
  heuresTravaillees?: number;
  accidentsAvecArret?: number;
  accidentsSansArret?: number;
  tauxActionsAccident?: number | null;
  nbSpa?: number | null;
  nbSor?: number;
  tauxActionsSor?: number | null;
  tauxActionsEvaluations?: number | null;
  observations?: Record<string, string>;
  signatureImageUrl?: string | null;
  pdfUrl?: string | null;
}

/**
 * Insertion depuis la page publique du Formulaire n°6. Aucune authentification
 * n'accompagne cette requête (page sans session) : c'est la policy RLS
 * `insert to anon` sur `form6_submissions` qui autorise l'écriture — voir
 * `supabase/migrations/0002_formulaire6.sql`. Le serveur n'élève aucun
 * privilège de son côté.
 */
export async function createForm6Submission(db: PostgrestClient, input: Form6SubmissionInput): Promise<void> {
  if (!(await contractExists(db, input.contractId))) {
    throw new DbError("DB_CONSTRAINT_VIOLATION", "Le contrat référencé n'existe pas dans la base.", 422, {
      code: "UNKNOWN_CONTRACT",
    });
  }
  await db.insertMinimal(TABLE.form6Submissions, {
    contract_id: input.contractId,
    periode_debut: input.periodeDebut,
    periode_fin: input.periodeFin,
    heures_travaillees: input.heuresTravaillees,
    accidents_avec_arret: input.accidentsAvecArret,
    accidents_sans_arret: input.accidentsSansArret,
    taux_actions_accident: input.tauxActionsAccident ?? null,
    nb_spa: input.nbSpa ?? null,
    nb_sor: input.nbSor,
    taux_actions_sor: input.tauxActionsSor ?? null,
    taux_actions_evaluations: input.tauxActionsEvaluations ?? null,
    observations: input.observations ?? {},
    signature_image_url: input.signatureImageUrl || null,
    pdf_url: input.pdfUrl || null,
  });
}
