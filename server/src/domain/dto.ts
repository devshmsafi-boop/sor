/**
 * Contrat de données exposé par l'API (ce que le frontend consomme).
 *
 * Chaque champ absent du schéma de référence est explicitement typé `null`,
 * `""` ou `[]` : l'application ne fabrique jamais une valeur plausible.
 */

export interface TeamDTO {
  id: string;
  code: string;
  name: string;
  supervisorId: string | null;
  department: string;
  zone: string;
  site: string;
  shift: string;
}

export interface SupervisorDTO {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  teamId: string;
  department: string;
  hiredAt: string | null;
  /** Le schéma `supervisors` ne porte aucune note : null = non mesuré. */
  leadership: number | null;
  organization: number | null;
  operationalFollowUp: number | null;
  hseManagement: number | null;
  communication: number | null;
  development: number | null;
}

export interface EmployeeDTO {
  id: string;
  badge: string;
  firstName: string;
  lastName: string;
  name: string;
  jobTitle: string;
  teamId: string;
  supervisorId: string | null;
  department: string;
  hiredAt: string | null;
  email: string;
  phone: string;
  shift: string;
  status: string;
  scores: {
    productivity: number;
    quality: number;
    behavior: number;
    hse: number;
    teamwork: number;
  };
  overall: number;
  trend: number;
  /** Non stocké par le schéma de référence. */
  history: never[];
  goals: never[];
  skills: never[];
  evaluationCoverage: boolean;
}

export interface SorDTO {
  id: string;
  ref: string;
  observedAt: string;
  date: string;
  time: string;
  observerId: string | null;
  observerName: string;
  employeeId: string | null;
  teamId: string;
  causeClassification: string;
  reportDetails: Record<string, string | boolean>;
  pdfUrl: string | null;
  department: string;
  zone: string;
  category: string;
  type: string;
  riskLevel: string;
  description: string;
  immediateAction: string;
  rootCause: string;
  correctiveAction: string;
  status: string;
  /** Aucune table de pièces jointes dans le schéma de référence. */
  attachments: never[];
  validatedBy: string | null;
}

export interface ActionDTO {
  id: string;
  ref: string;
  title: string;
  description: string;
  sorId: string | null;
  teamId: string;
  ownerId: string | null;
  priority: string;
  createdAt: string;
  dueDate: string;
  status: string;
  progress: number;
  /** Aucune table d'historique d'action dans le schéma de référence. */
  history: never[];
}

export interface AssessmentDTO {
  id: string;
  ref: string;
  employeeId: string;
  evaluatorId: string | null;
  period: string;
  createdAt: string;
  submittedAt: string | null;
  status: string;
  scores: Record<string, { criterionId: string; score: number | null; evidence: string }>;
  overall: number;
  strengths: string;
  improvements: string;
  recommendedActions: string;
  employeeFeedback: string;
  justification: string;
}

export interface TrainingDTO {
  id: string;
  ref: string;
  title: string;
  category: string;
  trainer: string;
  date: string;
  durationHours: number;
  participantIds: string[];
  teamId: string | null;
  status: string;
  completionRate: number;
  skills: string[];
  location: string;
  required: boolean;
  description: string;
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

export interface Form6SubmissionDTO {
  id: string;
  contractId: string;
  periodeDebut: string;
  periodeFin: string;
  heuresTravaillees: number;
  accidentsAvecArret: number;
  accidentsSansArret: number;
  tauxActionsAccident: number | null;
  nbSpa: number | null;
  nbSor: number;
  tauxActionsSor: number | null;
  tauxActionsEvaluations: number | null;
  observations: Record<string, string>;
  signatureImageUrl: string | null;
  pdfUrl: string | null;
  createdAt: string;
}

export type Form6SubmissionSummaryDTO = Omit<Form6SubmissionDTO, "signatureImageUrl">;

export interface OrgDTO {
  /** Nom et site proviennent de la configuration de déploiement et des données réelles, jamais d'un jeu de démonstration. */
  name: string;
  site: string;
  country: string;
  employees: number;
  since: number | null;
  certifications: string[];
}

export interface AppUserDTO {
  name: string;
  role: string;
  email: string;
  initials: string;
}

export interface BootstrapDTO {
  teams: TeamDTO[];
  supervisors: SupervisorDTO[];
  employees: EmployeeDTO[];
  sors: SorDTO[];
  actions: ActionDTO[];
  assessments: AssessmentDTO[];
  trainings: TrainingDTO[];
  reference: typeof import("../db/schema").REFERENCE;
  org: OrgDTO;
  user: AppUserDTO;
  meta: {
    generatedAt: string;
    source: "database";
    counts: Record<string, number>;
  };
}
