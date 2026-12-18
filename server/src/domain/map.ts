import { REFERENCE } from "../db/schema";
import type {
  ActionRow,
  AssessmentRow,
  AssessmentScoreRow,
  ContractRow,
  EmployeeRow,
  Form6SubmissionRow,
  Form6SubmissionSummaryRow,
  SorRow,
  SupervisorRow,
  TeamRow,
  TrainingAttendanceRow,
  TrainingRow,
} from "../db/schema";
import type {
  ActionDTO,
  AssessmentDTO,
  ContractDTO,
  EmployeeDTO,
  Form6SubmissionDTO,
  Form6SubmissionSummaryDTO,
  SorDTO,
  SupervisorDTO,
  TeamDTO,
  TrainingDTO,
} from "./dto";

/* ------------------------------------------------------------------ */
/* Helpers — conversions strictes, aucune valeur inventée              */
/* ------------------------------------------------------------------ */
const round1 = (v: number) => Math.round(v * 10) / 10;

/** numeric/bigint PostgREST → number ; null reste 0 pour les colonnes NOT NULL. */
export function num(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** numeric nullable → number | null (null = information absente). */
export function numOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

const text = (value: string | null | undefined) => (typeof value === "string" ? value : "");

/** `date` → `YYYY-MM-DD` sans réinterprétation de fuseau. */
export function dateOnly(value: string | null | undefined): string {
  if (!value) return "";
  return value.slice(0, 10);
}

/** `timestamptz` → date et heure locales du serveur (affichage terrain). */
export function timestampParts(value: string | null | undefined): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { date: dateOnly(value), time: "" };
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
    time: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`,
  };
}

export function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function initialsOf(name: string): string {
  const { firstName, lastName } = splitName(name);
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

/** Score global pondéré — identique à `public.employee_overall_score()` (30/25/20/15/10). */
export function weightedOverall(scores: {
  productivity: number;
  quality: number;
  behavior: number;
  hse: number;
  teamwork: number;
}): number {
  const w = REFERENCE.scoreWeights;
  const total = w.productivity + w.quality + w.behavior + w.hse + w.teamwork || 1;
  return round1(
    (scores.productivity * w.productivity +
      scores.quality * w.quality +
      scores.behavior * w.behavior +
      scores.hse * w.hse +
      scores.teamwork * w.teamwork) /
      total
  );
}

/* ------------------------------------------------------------------ */
/* Mappers                                                             */
/* ------------------------------------------------------------------ */
export function mapTeam(row: TeamRow, supervisorId: string | null): TeamDTO {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    supervisorId,
    department: row.department,
    zone: row.zone,
    site: row.site,
    shift: row.shift,
  };
}

export function mapSupervisor(row: SupervisorRow, department: string): SupervisorDTO {
  return {
    id: row.id,
    name: row.full_name,
    // Aucune colonne "role" dans le schéma : on n'invente pas de libellé.
    role: "",
    email: row.email,
    phone: text(row.phone),
    teamId: row.team_id,
    department,
    hiredAt: row.hired_at ? dateOnly(row.hired_at) : null,
    leadership: null,
    organization: null,
    operationalFollowUp: null,
    hseManagement: null,
    communication: null,
    development: null,
  };
}

export function mapEmployee(row: EmployeeRow, teamShift: string): EmployeeDTO {
  const { firstName, lastName } = splitName(row.full_name);
  const scores = {
    productivity: num(row.productivity),
    quality: num(row.quality),
    behavior: num(row.behavior),
    hse: num(row.hse),
    teamwork: num(row.teamwork),
  };
  return {
    id: row.id,
    badge: row.badge,
    firstName,
    lastName,
    name: row.full_name,
    jobTitle: row.job_title,
    teamId: row.team_id,
    supervisorId: row.supervisor_id,
    department: row.department,
    hiredAt: row.hired_at ? dateOnly(row.hired_at) : null,
    // Ni l'e-mail ni le téléphone ne sont stockés dans `employees` (le schéma
    // n'a que les coordonnées du superviseur) : chaîne vide, pas d'invention.
    email: "",
    phone: "",
    shift: teamShift,
    status: row.status,
    scores,
    overall: weightedOverall(scores),
    trend: num(row.trend),
    history: [],
    goals: [],
    skills: [],
    evaluationCoverage: Boolean(row.evaluation_coverage),
  };
}

export function mapSor(row: SorRow, department: string): SorDTO {
  const { date, time } = timestampParts(row.observed_at);
  return {
    id: row.id,
    ref: row.ref,
    observedAt: row.observed_at,
    date,
    time,
    observerId: row.observer_id,
    observerName: text(row.observer?.full_name ?? row.observer_name),
    employeeId: row.employee_id,
    teamId: row.team_id ?? "",
    department,
    zone: row.zone,
    category: row.category,
    type: row.type,
    riskLevel: row.risk_level,
    description: row.description,
    immediateAction: row.immediate_action,
    rootCause: text(row.root_cause),
    correctiveAction: text(row.corrective_action),
    causeClassification: text(row.cause_classification),
    reportDetails: row.report_details ?? {},
    pdfUrl: row.pdf_url,
    status: row.status,
    attachments: [],
    validatedBy: row.validated_by,
  };
}

export function mapAction(row: ActionRow): ActionDTO {
  return {
    id: row.id,
    ref: row.ref,
    title: row.title,
    description: text(row.description),
    sorId: row.sor_id,
    teamId: row.team_id,
    ownerId: row.owner_id,
    priority: row.priority,
    createdAt: dateOnly(row.created_at),
    dueDate: dateOnly(row.due_date),
    status: row.status,
    progress: num(row.progress),
    history: [],
  };
}

export function mapAssessments(rows: AssessmentRow[], scoreRows: AssessmentScoreRow[]): AssessmentDTO[] {
  const byAssessment = new Map<string, AssessmentScoreRow[]>();
  for (const score of scoreRows) {
    const list = byAssessment.get(score.assessment_id);
    if (list) list.push(score);
    else byAssessment.set(score.assessment_id, [score]);
  }
  return rows.map((row) => {
    const scores: AssessmentDTO["scores"] = {};
    for (const item of byAssessment.get(row.id) ?? []) {
      scores[item.criterion_id] = {
        criterionId: item.criterion_id,
        score: numOrNull(item.score),
        evidence: text(item.evidence),
      };
    }
    const rated = Object.values(scores).filter((s): s is { criterionId: string; score: number; evidence: string } => s.score !== null);
    const stored = numOrNull(row.overall);
    const computed = rated.length
      ? round1((rated.reduce((acc, s) => acc + s.score, 0) / rated.length) * 20)
      : 0;
    return {
      id: row.id,
      ref: row.ref,
      employeeId: row.employee_id,
      evaluatorId: row.evaluator_id,
      period: row.period,
      createdAt: dateOnly(row.created_at),
      submittedAt: row.submitted_at ? dateOnly(row.submitted_at) : null,
      status: row.status,
      scores,
      overall: stored ?? computed,
      strengths: text(row.strengths),
      improvements: text(row.improvements),
      recommendedActions: text(row.recommended_actions),
      employeeFeedback: text(row.employee_feedback),
      justification: text(row.justification),
    };
  });
}

export function mapTrainings(rows: TrainingRow[], attendance: TrainingAttendanceRow[]): TrainingDTO[] {
  const participants = new Map<string, string[]>();
  for (const row of attendance) {
    // `training_attendance` porte les participants rattachés à la session
    // (`attended` distingue la présence effective, non exposée par l'UI actuelle).
    const list = participants.get(row.session_id);
    if (list) list.push(row.employee_id);
    else participants.set(row.session_id, [row.employee_id]);
  }
  return rows.map((row) => ({
    id: row.id,
    ref: row.ref,
    title: row.title,
    category: row.category,
    trainer: row.trainer,
    date: dateOnly(row.session_date),
    durationHours: num(row.duration_hours),
    participantIds: participants.get(row.id) ?? [],
    teamId: row.team_id,
    status: row.status,
    completionRate: num(row.completion_rate),
    skills: Array.isArray(row.skills) ? row.skills : [],
    // Ni lieu ni description ne sont stockés dans `training_sessions`.
    location: "",
    required: Boolean(row.required),
    description: "",
  }));
}

/* ------------------------------------------------------------------ */
/* Formulaire n°6 — contrats et soumissions                            */
/* ------------------------------------------------------------------ */
export function mapContract(row: ContractRow): ContractDTO {
  return {
    id: row.id,
    numeroContrat: row.numero_contrat,
    libelle: row.libelle,
    chefDeProjet: row.chef_de_projet,
    entreprise: row.entreprise,
    dureeTravaux: row.duree_travaux,
    frequenceSuivi: row.frequence_suivi,
    createdAt: row.created_at,
  };
}

export function mapForm6Submission(row: Form6SubmissionRow): Form6SubmissionDTO {
  return {
    id: row.id,
    contractId: row.contract_id,
    periodeDebut: dateOnly(row.periode_debut),
    periodeFin: dateOnly(row.periode_fin),
    heuresTravaillees: num(row.heures_travaillees),
    accidentsAvecArret: num(row.accidents_avec_arret),
    accidentsSansArret: num(row.accidents_sans_arret),
    tauxActionsAccident: numOrNull(row.taux_actions_accident),
    nbSpa: numOrNull(row.nb_spa),
    nbSor: num(row.nb_sor),
    tauxActionsSor: numOrNull(row.taux_actions_sor),
    tauxActionsEvaluations: numOrNull(row.taux_actions_evaluations),
    observations: row.observations ?? {},
    signatureImageUrl: row.signature_image_url,
    pdfUrl: row.pdf_url,
    createdAt: row.created_at,
  };
}

export function mapForm6SubmissionSummary(row: Form6SubmissionSummaryRow): Form6SubmissionSummaryDTO {
  return {
    id: row.id,
    contractId: row.contract_id,
    periodeDebut: dateOnly(row.periode_debut),
    periodeFin: dateOnly(row.periode_fin),
    heuresTravaillees: num(row.heures_travaillees),
    accidentsAvecArret: num(row.accidents_avec_arret),
    accidentsSansArret: num(row.accidents_sans_arret),
    tauxActionsAccident: numOrNull(row.taux_actions_accident),
    nbSpa: numOrNull(row.nb_spa),
    nbSor: num(row.nb_sor),
    tauxActionsSor: numOrNull(row.taux_actions_sor),
    tauxActionsEvaluations: numOrNull(row.taux_actions_evaluations),
    observations: row.observations ?? {},
    pdfUrl: row.pdf_url,
    createdAt: row.created_at,
  };
}
