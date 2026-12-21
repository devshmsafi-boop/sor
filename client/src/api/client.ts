import type {
  ActionPlan,
  Assessment,
  AssessmentStatus,
  Employee,
  SorObservation,
  Team,
  TrainingSession,
  Supervisor,
} from "../types";
import type { Dataset, OrgInfo, ReferenceLists } from "../data/dataset";
import type { AppUser } from "../types";

/**
 * Client HTTP de l'application. Il n'y a AUCUN repli local : si l'API échoue,
 * l'erreur est remontée telle quelle et l'interface affiche un état d'erreur
 * avec des valeurs neutres (0 / "" / []).
 */

const BASE = ((import.meta.env?.VITE_API_URL as string | undefined) ?? "/api").replace(/\/+$/, "");
const PDF_ARCHIVE_BASE = ((import.meta.env?.VITE_PDF_ARCHIVE_URL as string | undefined) ?? BASE).replace(/\/+$/, "");
export const ADMIN_SESSION_STORAGE_KEY = "sor-admin-session";

export type ApiErrorCode =
  | "NETWORK_ERROR"
  | "DB_NOT_CONFIGURED"
  | "DB_UNAVAILABLE"
  | "DB_FORBIDDEN"
  | "DB_READ_ONLY"
  | "DB_SCHEMA_MISMATCH"
  | "DB_CONSTRAINT_VIOLATION"
  | "DB_UPSTREAM_ERROR"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "UNKNOWN_ERROR"
  | (string & {});

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status = 0, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }

  /** Message utilisateur, sans masquer la cause technique. */
  get userMessage(): string {
    switch (this.code) {
      case "DB_NOT_CONFIGURED":
        return "Base de données non configurée sur le serveur. Aucune donnée ne peut être affichée.";
      case "DB_UNAVAILABLE":
        return "Base de données injoignable. Les données affichées sont vides jusqu'au rétablissement de la connexion.";
      case "DB_FORBIDDEN":
        return "Accès refusé par les politiques RLS pour cet utilisateur.";
      case "DB_READ_ONLY":
        return "Mode lecture seule : aucune écriture n'est envoyée à la base tant que la compatibilité du schéma n'est pas validée.";
      case "DB_SCHEMA_MISMATCH":
        return "Le schéma de la base ne correspond pas aux colonnes attendues.";
      case "NETWORK_ERROR":
        return "API injoignable. Vérifiez que le serveur SOR-AB est démarré.";
      default:
        return this.message;
    }
  }
}

type Envelope<T> = { data: T; meta?: Record<string, unknown> };
type ErrorBody = { error?: { code?: string; message?: string; details?: unknown } };

async function request<T>(path: string, init?: RequestInit, base = BASE): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(typeof sessionStorage !== "undefined" && sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)
          ? { Authorization: `Bearer ${sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY)}` }
          : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    throw new ApiError("NETWORK_ERROR", err instanceof Error ? err.message : "Réseau indisponible.", 0);
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const body = (payload ?? {}) as ErrorBody;
    throw new ApiError(
      body.error?.code ?? "UNKNOWN_ERROR",
      body.error?.message ?? `Requête refusée (HTTP ${response.status}).`,
      response.status,
      body.error?.details
    );
  }

  const envelope = payload as Envelope<T> | null;
  if (!envelope || !("data" in envelope)) {
    throw new ApiError("UNKNOWN_ERROR", "Réponse API inattendue.", response.status);
  }
  return envelope.data;
}

/* ------------------------------------------------------------------ */
/* Contrat de /api/bootstrap                                          */
/* ------------------------------------------------------------------ */
export interface BootstrapPayload {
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
  meta: { generatedAt: string; source: string; counts: Record<string, number> };
}

/* ------------------------------------------------------------------ */
/* Entrées d'écriture — validées à nouveau côté serveur               */
/* ------------------------------------------------------------------ */
export interface SorCreateInput {
  teamId: string;
  observerId: string | null;
  employeeId: string | null;
  zone: string;
  category: string;
  type: "Positive" | "Improvement";
  riskLevel: string;
  description: string;
  immediateAction: string;
  rootCause: string | null;
  correctiveAction: string | null;
}

export interface PublicSorSubmissionInput {
  ref: string;
  observedAt?: string;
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
  actionDate?: string;
  reportPdfBase64: string;
}

export interface ActionCreateInput {
  title: string;
  description: string | null;
  sorId: string | null;
  teamId: string;
  ownerId: string | null;
  priority: string;
  dueDate: string;
}

export interface TrainingCreateInput {
  title: string;
  category: string;
  trainer: string;
  date: string;
  durationHours: number;
  teamId: string | null;
  participantIds: string[];
  required: boolean;
}

export interface ContractDTO {
  id: string;
  numeroContrat: string;
  libelle: string;
  chefDeProjet: string;
  entreprise: string;
  dureeTravaux: string;
  frequenceSuivi: string;
  createdAt: string;
}

export interface Form6SubmissionInput {
  contractId: string;
  periodeDebut: string;
  periodeFin: string;
  heuresTravaillees?: number;
  accidentsAvecArret?: number;
  accidentsSansArret?: number;
  tauxActionsAccident: number | null;
  nbSpa: number | null;
  nbSor?: number;
  tauxActionsSor: number | null;
  tauxActionsEvaluations: number | null;
  observations: Record<string, string>;
  signatureImageUrl: string | null;
  pdfUrl?: string | null;
}

export interface Form6SubmissionDTO extends Form6SubmissionInput {
  id: string;
  createdAt: string;
  pdfUrl: string | null;
}

export type Form6SubmissionSummaryDTO = Omit<Form6SubmissionDTO, "signatureImageUrl">;

export interface ReportZoneOptionDTO {
  sector: string;
  unit: string;
  location: string;
}

export interface AssessmentSavePayload {
  employeeId: string;
  evaluatorId: string | null;
  period: string;
  status: AssessmentStatus;
  overall: number | null;
  strengths: string;
  improvements: string;
  recommendedActions: string;
  employeeFeedback: string;
  justification: string;
  submittedAt: string | null;
  scores: { criterionId: string; score: number | null; evidence: string }[];
}

const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

export const api = {
  adminLogin: (pin: string) => request<{ token: string }>("/auth/login", { method: "POST", ...json({ pin }) }),
  adminSession: () => request<{ authenticated: boolean }>("/auth/session"),
  adminLogout: () => request<{ authenticated: boolean }>("/auth/logout", { method: "POST" }),
  bootstrap: () => request<BootstrapPayload>("/bootstrap"),
  listSors: () => request<SorObservation[]>("/sors"),
  submitPublicSor: (input: PublicSorSubmissionInput) =>
    request<{ ref: string | null; pdfUrl: string; saved: boolean }>("/sors/public", { method: "POST", ...json(input) }),
  getSorPdfUrl: (id: string) => request<{ signedUrl: string }>(`/sors/${encodeURIComponent(id)}/pdf`),

  createSor: (input: SorCreateInput) => request<SorObservation>("/sors", { method: "POST", ...json(input) }),
  updateSorStatus: (id: string, status: string) =>
    request<SorObservation>(`/sors/${id}`, { method: "PATCH", ...json({ status }) }),

  createAction: (input: ActionCreateInput) => request<ActionPlan>("/actions", { method: "POST", ...json(input) }),
  updateAction: (id: string, patch: Record<string, unknown>) =>
    request<ActionPlan>(`/actions/${id}`, { method: "PATCH", ...json(patch) }),

  createAssessment: (input: AssessmentSavePayload) =>
    request<Assessment>("/assessments", { method: "POST", ...json(input) }),
  updateAssessment: (id: string, input: AssessmentSavePayload) =>
    request<Assessment>(`/assessments/${id}`, { method: "PATCH", ...json(input) }),

  createTraining: (input: TrainingCreateInput) =>
    request<TrainingSession>("/trainings", { method: "POST", ...json(input) }),
  updateTrainingStatus: (id: string, status: string) =>
    request<TrainingSession>(`/trainings/${id}`, { method: "PATCH", ...json({ status }) }),

  // Formulaire n°6 — `getContract` est appelé depuis la page PUBLIQUE, sans
  // session : la lecture est autorisée par la policy RLS `read anon` sur
  // `contracts` (voir `supabase/migrations/0002_formulaire6.sql`).
  listContracts: () => request<ContractDTO[]>("/contracts"),
  listReportZoneOptions: () => request<ReportZoneOptionDTO[]>("/form6/zones"),
  getContract: (id: string) => request<ContractDTO>(`/contracts/${id}`),
  uploadForm6Pdf: (input: { periodeDebut: string; pdfBase64: string }) =>
    request<{ objectPath: string }>("/form6/pdf", { method: "POST", ...json(input) }, PDF_ARCHIVE_BASE),
  submitForm6: (input: Form6SubmissionInput) =>
    request<{ saved: boolean }>("/form6", { method: "POST", ...json(input) }),
  listForm6Submissions: () => request<Form6SubmissionSummaryDTO[]>("/form6"),
  getForm6PdfUrl: (id: string) => request<{ signedUrl: string }>(`/form6/${encodeURIComponent(id)}/pdf`),
};

/** Convertit une erreur inconnue en ApiError (pour les toasts). */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  return new ApiError("UNKNOWN_ERROR", err instanceof Error ? err.message : "Erreur inattendue.");
}

/** Applique une réponse bootstrap au dataset (une seule source de vérité). */
export function bootstrapToDataset(payload: BootstrapPayload): Partial<Dataset> {
  return {
    teams: payload.teams,
    supervisors: payload.supervisors,
    employees: payload.employees,
    sors: payload.sors,
    actions: payload.actions,
    assessments: payload.assessments,
    trainings: payload.trainings,
    reference: payload.reference,
    org: payload.org,
    user: payload.user,
    loadedAt: payload.meta?.generatedAt ?? new Date().toISOString(),
  };
}

export type { Employee };
