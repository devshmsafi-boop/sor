export type ID = string;

export type PeriodKey = "this-month" | "last-month" | "quarter" | "year" | "custom";

export interface PeriodOption {
  key: PeriodKey;
  label: string;
  months: number;
}

/**
 * Le service est une colonne texte libre dans le schéma de référence :
 * aucune liste de services n'est codée en dur, elle est déduite des données.
 */
export type DepartmentName = string;

export type TrendDirection = "up" | "down" | "flat";

export interface ScoreSet {
  productivity: number;
  quality: number;
  behavior: number;
  hse: number;
  teamwork: number;
}

export type EmployeeStatus = "active" | "on-leave" | "training" | "review";

export interface Supervisor {
  id: ID;
  name: string;
  role: string;
  email: string;
  phone: string;
  teamId: ID;
  department: DepartmentName;
  hiredAt: string;
  /** null = non mesuré : le schéma de référence ne stocke pas ces notes. */
  leadership: number | null;
  organization: number | null;
  operationalFollowUp: number | null;
  hseManagement: number | null;
  communication: number | null;
  development: number | null;
}

export interface Team {
  id: ID;
  code: string;
  name: string;
  supervisorId: ID;
  department: DepartmentName;
  zone: string;
  site: string;
  shift: string;
}

export interface Employee {
  id: ID;
  badge: string;
  firstName: string;
  lastName: string;
  name: string;
  jobTitle: string;
  teamId: ID;
  supervisorId: ID | null;
  department: DepartmentName;
  hiredAt: string;
  email: string;
  phone: string;
  shift: string;
  status: EmployeeStatus;
  scores: ScoreSet;
  overall: number;
  trend: number;
  history: { label: string; overall: number; productivity: number; quality: number; behavior: number; hse: number; teamwork: number }[];
  goals: { id: ID; title: string; target: string; progress: number; dueDate: string; status: ActionStatus }[];
  skills: { skill: string; value: number }[];
  evaluationCoverage: boolean;
}

export type SorCategory =
  | "Safe behavior"
  | "At-risk behavior"
  | "Environment"
  | "Equipment"
  | "Work procedure"
  | "PPE"
  | "Organization"
  | "Other";

export type RiskLevel = "Low" | "Medium" | "High" | "Critical";
export type SorStatus = "Open" | "In review" | "Action assigned" | "Closed";

export interface SorObservation {
  id: ID;
  ref: string;
  /** Horodatage complet (`observed_at`), seul stocké en base. */
  observedAt: string;
  date: string;
  time: string;
  observerId: ID | null;
  observerName: string;
  employeeId: ID | null;
  teamId: ID;
  department: DepartmentName;
  zone: string;
  category: SorCategory;
  type: "Positive" | "Improvement";
  riskLevel: RiskLevel;
  description: string;
  immediateAction: string;
  rootCause: string;
  correctiveAction: string;
  causeClassification: string;
  reportDetails: Record<string, string | boolean>;
  pdfUrl: string | null;
  status: SorStatus;
  attachments: { name: string; kind: "photo" | "document" }[];
  validatedBy: string | null;
}

export type ActionPriority = "Low" | "Medium" | "High" | "Critical";
export type ActionStatus = "New" | "In progress" | "Pending verification" | "Completed" | "Overdue";

export interface ActionPlan {
  id: ID;
  ref: string;
  title: string;
  description: string;
  sorId: ID | null;
  teamId: ID;
  ownerId: ID | null;
  priority: ActionPriority;
  createdAt: string;
  dueDate: string;
  status: ActionStatus;
  progress: number;
  history: { at: string; by: string; label: string; note?: string }[];
}

export interface RatingCriterion {
  id: string;
  label: string;
  hint?: string;
}

export interface RatingCategory {
  id: string;
  name: string;
  description: string;
  criteria: RatingCriterion[];
}

export type AssessmentStatus = "Draft" | "Pending validation" | "Validated";

export interface AssessmentScore {
  criterionId: string;
  score: number | null;
  evidence: string;
}

export interface Assessment {
  id: ID;
  ref: string;
  employeeId: ID;
  evaluatorId: ID | null;
  period: string;
  createdAt: string;
  submittedAt: string | null;
  status: AssessmentStatus;
  scores: Record<string, AssessmentScore>;
  overall: number;
  strengths: string;
  improvements: string;
  recommendedActions: string;
  employeeFeedback: string;
  justification: string;
}

export type TrainingCategory = "HSE" | "Technical" | "Behavioral" | "Operational" | "Leadership";
export type TrainingStatus = "Completed" | "In progress" | "Scheduled" | "Expired" | "Cancelled";

export interface TrainingSession {
  id: ID;
  ref: string;
  title: string;
  category: TrainingCategory;
  trainer: string;
  date: string;
  durationHours: number;
  participantIds: ID[];
  teamId: ID | null;
  status: TrainingStatus;
  completionRate: number;
  skills: string[];
  location: string;
  required?: boolean;
  description: string;
}

export interface ActivityItem {
  id: ID;
  at: string;
  actor: string;
  kind: "assessment" | "sor" | "action" | "training" | "feedback";
  label: string;
  detail: string;
  refId?: ID;
  link?: string;
}

export interface NotificationItem {
  id: ID;
  at: string;
  title: string;
  body: string;
  kind: "alert" | "info" | "success";
  read: boolean;
  link?: string;
}

export interface AppUser {
  name: string;
  role: string;
  email: string;
  initials: string;
}

export interface FilterState {
  period: PeriodKey;
  department: string;
  teamId: string;
  supervisorId: string;
}

export interface ScoreWeights {
  productivity: number;
  quality: number;
  behavior: number;
  hse: number;
  teamwork: number;
}

export interface SupervisorWeights {
  results: number;
  planning: number;
  followUp: number;
  hse: number;
  leadership: number;
  development: number;
}
