import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  api,
  bootstrapToDataset,
  toApiError,
  type ActionCreateInput,
  type ApiError,
  type AssessmentSavePayload,
  type SorCreateInput,
  type TrainingCreateInput,
} from "../api/client";
import {
  DEFAULT_FILTERS,
  derivedNotifications,
  getDataset,
  setDataset,
  subscribeDataset,
  type Dataset,
  type OrgInfo,
  type ReferenceLists,
} from "../data/dataset";
import { DEFAULT_WEIGHTS } from "../data/reference";
import type {
  ActionPlan,
  ActionStatus,
  AppUser,
  Assessment,
  Employee,
  FilterState,
  NotificationItem,
  ScoreWeights,
  SorObservation,
  SorStatus,
  Supervisor,
  Team,
  TrainingSession,
} from "../types";

export type Toast = { id: string; title: string; description?: string; tone: "success" | "info" | "error" };
export type LoadStatus = "loading" | "ready" | "error";

interface AppContextValue {
  user: AppUser;
  org: OrgInfo;
  reference: ReferenceLists;
  filters: FilterState;
  setFilters: (patch: Partial<FilterState>) => void;
  resetFilters: () => void;
  teams: Team[];
  supervisors: Supervisor[];
  employees: Employee[];
  sors: SorObservation[];
  actions: ActionPlan[];
  assessments: Assessment[];
  trainings: TrainingSession[];
  weights: ScoreWeights;
  setWeights: (w: ScoreWeights) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;
  notifications: NotificationItem[];
  markAllRead: () => void;
  unreadCount: number;
  toasts: Toast[];
  pushToast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;
  /** État du chargement initial depuis l'API. */
  status: LoadStatus;
  /** Erreur de chargement (null si aucune). */
  loadError: ApiError | null;
  refresh: () => Promise<void>;
  loadedAt: string | null;
  isEmpty: boolean;
  createSor: (input: SorCreateInput) => Promise<SorObservation | null>;
  updateSorStatus: (id: string, status: SorStatus) => Promise<boolean>;
  createAction: (input: ActionCreateInput) => Promise<ActionPlan | null>;
  updateActionProgress: (id: string, progress: number, note?: string, status?: ActionStatus) => Promise<boolean>;
  updateActionDetails: (id: string, patch: Record<string, unknown>) => Promise<boolean>;
  saveAssessment: (assessment: Assessment, submit: boolean) => Promise<boolean>;
  validateAssessment: (id: string) => Promise<boolean>;
  createTraining: (input: TrainingCreateInput) => Promise<TrainingSession | null>;
  updateTrainingStatus: (id: string, status: TrainingSession["status"]) => Promise<boolean>;
  scopedEmployees: Employee[];
  scopedSors: SorObservation[];
  scopedActions: ActionPlan[];
}

const AppContext = createContext<AppContextValue | null>(null);

let toastSeq = 0;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const dataset = useSyncExternalStore(subscribeDataset, getDataset, getDataset);
  const [filters, setFiltersState] = useState<FilterState>(DEFAULT_FILTERS);
  const [weights, setWeights] = useState<ScoreWeights>(DEFAULT_WEIGHTS);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const stored = typeof localStorage !== "undefined" ? localStorage.getItem("wfi-theme") : null;
    return stored === "dark" ? "dark" : "light";
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [readNotifications, setReadNotifications] = useState<string[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    localStorage.setItem("wfi-theme", theme);
  }, [theme]);

  const pushToast = useCallback((t: Omit<Toast, "id">) => {
    const id = `t-${++toastSeq}`;
    setToasts((prev) => [...prev, { ...t, id }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4200);
  }, []);

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  /** Chargement depuis l'API — jamais de repli sur des données locales. */
  const refresh = useCallback(async () => {
    try {
      const payload = await api.bootstrap();
      setDataset(bootstrapToDataset(payload));
      setLoadError(null);
      setStatus("ready");
    } catch (err) {
      const apiError = toApiError(err);
      // On conserve les données déjà chargées, mais on ne fabrique rien :
      // si rien n'a encore été chargé, le dataset reste vide.
      setLoadError(apiError);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setFilters = useCallback((patch: Partial<FilterState>) => {
    setFiltersState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => setFiltersState(DEFAULT_FILTERS), []);

  const failToast = useCallback(
    (title: string, err: unknown) => {
      pushToast({ title, description: toApiError(err).userMessage, tone: "error" });
    },
    [pushToast]
  );

  const createSor = useCallback(
    async (input: SorCreateInput) => {
      try {
        const record = await api.createSor(input);
        setDataset({ sors: [record, ...getDataset().sors] });
        pushToast({
          title: "Observation recorded",
          description: `${record.ref} saved and available in the SOR register.`,
          tone: "success",
        });
        void refresh();
        return record;
      } catch (err) {
        failToast("Observation not saved", err);
        return null;
      }
    },
    [failToast, pushToast, refresh]
  );

  const updateSorStatus = useCallback(
    async (id: string, nextStatus: SorStatus) => {
      try {
        const record = await api.updateSorStatus(id, nextStatus);
        setDataset({ sors: getDataset().sors.map((s) => (s.id === id ? record : s)) });
        pushToast({ title: "SOR status updated", description: `Observation set to “${nextStatus}”.`, tone: "success" });
        return true;
      } catch (err) {
        failToast("SOR status not updated", err);
        return false;
      }
    },
    [failToast, pushToast]
  );

  const createAction = useCallback(
    async (input: ActionCreateInput) => {
      try {
        const record = await api.createAction(input);
        setDataset({ actions: [record, ...getDataset().actions] });
        if (record.sorId) {
          try {
            const sor = await api.updateSorStatus(record.sorId, "Action assigned");
            setDataset({ sors: getDataset().sors.map((s) => (s.id === sor.id ? sor : s)) });
          } catch (err) {
            pushToast({
              title: "Action created, observation status unchanged",
              description: toApiError(err).userMessage,
              tone: "error",
            });
          }
        }
        pushToast({ title: "Action plan created", description: `${record.ref} assigned and tracked.`, tone: "success" });
        void refresh();
        return record;
      } catch (err) {
        failToast("Action not created", err);
        return null;
      }
    },
    [failToast, pushToast, refresh]
  );

  const updateActionProgress = useCallback(
    async (id: string, progress: number, _note?: string, nextStatus?: ActionStatus) => {
      const clamped = Math.min(100, Math.max(0, progress));
      const derived: ActionStatus =
        nextStatus ?? (clamped >= 100 ? "Pending verification" : clamped === 0 ? "New" : "In progress");
      try {
        const record = await api.updateAction(id, { progress: clamped, status: derived });
        setDataset({ actions: getDataset().actions.map((a) => (a.id === id ? record : a)) });
        pushToast({ title: "Action updated", description: "Progress and status saved.", tone: "success" });
        return true;
      } catch (err) {
        failToast("Action not updated", err);
        return false;
      }
    },
    [failToast, pushToast]
  );

  const updateActionDetails = useCallback(
    async (id: string, patch: Record<string, unknown>) => {
      try {
        const record = await api.updateAction(id, patch);
        setDataset({ actions: getDataset().actions.map((a) => (a.id === id ? record : a)) });
        pushToast({ title: "Action updated", description: "Changes saved to the database.", tone: "success" });
        return true;
      } catch (err) {
        failToast("Action not updated", err);
        return false;
      }
    },
    [failToast, pushToast]
  );

  const saveAssessment = useCallback(
    async (assessment: Assessment, submit: boolean) => {
      const payload: AssessmentSavePayload = {
        employeeId: assessment.employeeId,
        evaluatorId: assessment.evaluatorId,
        period: assessment.period,
        status: submit ? "Pending validation" : "Draft",
        overall: assessment.overall || null,
        strengths: assessment.strengths,
        improvements: assessment.improvements,
        recommendedActions: assessment.recommendedActions,
        employeeFeedback: assessment.employeeFeedback,
        justification: assessment.justification,
        submittedAt: submit ? new Date().toISOString() : null,
        scores: Object.values(assessment.scores).map((s) => ({
          criterionId: s.criterionId,
          score: s.score,
          evidence: s.evidence,
        })),
      };
      const existing = getDataset().assessments.some((a) => a.id === assessment.id);
      try {
        const record = existing ? await api.updateAssessment(assessment.id, payload) : await api.createAssessment(payload);
        setDataset({
          assessments: existing
            ? getDataset().assessments.map((a) => (a.id === record.id ? record : a))
            : [record, ...getDataset().assessments],
        });
        pushToast({
          title: submit ? "Assessment submitted" : "Draft saved",
          description: submit
            ? "The assessment is now pending manager validation."
            : "You can resume this assessment at any time.",
          tone: "success",
        });
        void refresh();
        return true;
      } catch (err) {
        failToast("Assessment not saved", err);
        return false;
      }
    },
    [failToast, pushToast, refresh]
  );

  const validateAssessment = useCallback(
    async (id: string) => {
      const current = getDataset().assessments.find((a) => a.id === id);
      if (!current) {
        pushToast({ title: "Assessment not validated", description: "Assessment not found in the loaded data.", tone: "error" });
        return false;
      }
      try {
        const record = await api.updateAssessment(id, {
          employeeId: current.employeeId,
          evaluatorId: current.evaluatorId,
          period: current.period,
          status: "Validated",
          overall: current.overall || null,
          strengths: current.strengths,
          improvements: current.improvements,
          recommendedActions: current.recommendedActions,
          employeeFeedback: current.employeeFeedback,
          justification: current.justification,
          submittedAt: current.submittedAt,
          scores: Object.values(current.scores).map((s) => ({
            criterionId: s.criterionId,
            score: s.score,
            evidence: s.evidence,
          })),
        });
        setDataset({ assessments: getDataset().assessments.map((a) => (a.id === id ? record : a)) });
        pushToast({ title: "Assessment validated", description: "Score is now included in the analytics.", tone: "success" });
        return true;
      } catch (err) {
        failToast("Assessment not validated", err);
        return false;
      }
    },
    [failToast, pushToast]
  );

  const createTraining = useCallback(
    async (input: TrainingCreateInput) => {
      try {
        const record = await api.createTraining(input);
        setDataset({ trainings: [record, ...getDataset().trainings] });
        pushToast({ title: "Training session scheduled", description: `${record.ref} saved.`, tone: "success" });
        void refresh();
        return record;
      } catch (err) {
        failToast("Training session not saved", err);
        return null;
      }
    },
    [failToast, pushToast, refresh]
  );

  const updateTrainingStatus = useCallback(
    async (id: string, nextStatus: TrainingSession["status"]) => {
      try {
        const record = await api.updateTrainingStatus(id, nextStatus);
        setDataset({ trainings: getDataset().trainings.map((t) => (t.id === id ? record : t)) });
        pushToast({ title: "Training updated", description: `Session marked as “${nextStatus}”.`, tone: "success" });
        return true;
      } catch (err) {
        failToast("Training not updated", err);
        return false;
      }
    },
    [failToast, pushToast]
  );

  const notifications = useMemo(
    () => derivedNotifications().map((n) => ({ ...n, read: readNotifications.includes(n.id) })),
    [dataset, readNotifications]
  );

  const markAllRead = useCallback(() => {
    setReadNotifications(derivedNotifications().map((n) => n.id));
  }, []);

  const { employees, sors, actions } = dataset;

  const scopedEmployees = useMemo(
    () =>
      employees.filter((e) => {
        if (filters.department !== "all" && e.department !== filters.department) return false;
        if (filters.teamId !== "all" && e.teamId !== filters.teamId) return false;
        if (filters.supervisorId !== "all" && e.supervisorId !== filters.supervisorId) return false;
        return true;
      }),
    [employees, filters]
  );

  const scopedSors = useMemo(
    () =>
      sors.filter((s) => {
        if (filters.department !== "all" && s.department !== filters.department) return false;
        if (filters.teamId !== "all" && s.teamId !== filters.teamId) return false;
        if (filters.supervisorId !== "all" && employees.find((e) => e.id === s.employeeId)?.supervisorId !== filters.supervisorId)
          return false;
        return true;
      }),
    [sors, filters, employees]
  );

  const scopedActions = useMemo(
    () =>
      actions.filter((a) => {
        if (filters.teamId !== "all" && a.teamId !== filters.teamId) return false;
        if (filters.department !== "all") {
          const owner = employees.find((e) => e.id === a.ownerId);
          if (owner && owner.department !== filters.department) return false;
        }
        if (filters.supervisorId !== "all" && employees.find((e) => e.id === a.ownerId)?.supervisorId !== filters.supervisorId)
          return false;
        return true;
      }),
    [actions, filters, employees]
  );

  const value: AppContextValue = {
    user: dataset.user,
    org: dataset.org,
    reference: dataset.reference,
    filters,
    setFilters,
    resetFilters,
    teams: dataset.teams,
    supervisors: dataset.supervisors,
    employees,
    sors,
    actions,
    assessments: dataset.assessments,
    trainings: dataset.trainings,
    weights,
    setWeights,
    theme,
    toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    notifications,
    markAllRead,
    unreadCount: notifications.filter((n) => !n.read).length,
    toasts,
    pushToast,
    dismissToast,
    status,
    loadError,
    refresh,
    loadedAt: dataset.loadedAt,
    isEmpty:
      employees.length === 0 &&
      sors.length === 0 &&
      actions.length === 0 &&
      dataset.assessments.length === 0 &&
      dataset.trainings.length === 0,
    createSor,
    updateSorStatus,
    createAction,
    updateActionProgress,
    updateActionDetails,
    saveAssessment,
    validateAssessment,
    createTraining,
    updateTrainingStatus,
    scopedEmployees,
    scopedSors,
    scopedActions,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

/** Accès réactif au dataset complet (hors contexte applicatif). */
export function useDatasetState(): Dataset {
  return useSyncExternalStore(subscribeDataset, getDataset, getDataset);
}
