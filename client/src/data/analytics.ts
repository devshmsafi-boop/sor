import type { ActionPlan, Assessment, Employee, SorObservation, TrainingSession } from "../types";
import { getDataset, teamAverage, teamById, teamMetricAverage, weightedScore } from "./dataset";
import { MONTHS } from "./reference";
import { avg, round1 } from "../utils/format";

/* ----------------------------- Aggregations ---------------------------- */
export function performanceTrend(scope: Employee[]) {
  // Aucun historique de performance n'est stocké dans le schéma de référence :
  // sans historique réel, la courbe est vide (aucune valeur inventée).
  if (!scope.some((e) => e.history.length > 0)) return [];
  return MONTHS.map((label, i) => {
    const pick = (k: "overall" | "productivity" | "quality" | "behavior" | "hse" | "teamwork") =>
      round1(avg(scope.filter((e) => e.history[i]).map((e) => e.history[i][k])));
    return {
      label,
      overall: pick("overall"),
      productivity: pick("productivity"),
      quality: pick("quality"),
      behavior: pick("behavior"),
      hse: pick("hse"),
    };
  });
}

export function overallDelta(scope: Employee[]) {
  const trend = performanceTrend(scope);
  if (trend.length < 2) return 0;
  return round1(trend[trend.length - 1].overall - trend[trend.length - 2].overall);
}

export function metricDelta(scope: Employee[], key: "productivity" | "quality" | "hse" | "behavior" | "teamwork") {
  const trend = performanceTrend(scope);
  if (trend.length < 2) return 0;
  const a = trend[trend.length - 1] as unknown as Record<string, number>;
  const b = trend[trend.length - 2] as unknown as Record<string, number>;
  return round1(a[key] - b[key]);
}

export function teamComparison() {
  return [...getDataset().teams]
    .map((t) => ({ id: t.id, name: t.name, value: teamAverage(t.id) }))
    .sort((a, b) => b.value - a.value);
}

export function behaviorDistribution(assessments: Assessment[]) {
  const buckets = [
    { name: "Excellent", range: "85–100", min: 85, max: 100, value: 0 },
    { name: "Good", range: "75–84", min: 75, max: 84.99, value: 0 },
    { name: "Satisfactory", range: "60–74", min: 60, max: 74.99, value: 0 },
    { name: "Needs improvement", range: "45–59", min: 45, max: 59.99, value: 0 },
    { name: "Critical", range: "< 45", min: 0, max: 44.99, value: 0 },
  ];
  assessments
    .filter((a) => a.status !== "Draft")
    .forEach((a) => {
      const b = buckets.find((x) => a.overall >= x.min && a.overall <= x.max);
      if (b) b.value += 1;
    });
  return buckets.map(({ name, range, value }) => ({ name: `${name} (${range})`, value }));
}

export function hseSummary(sors: SorObservation[], actions: ActionPlan[]) {
  const positives = sors.filter((s) => s.type === "Positive").length;
  const improvements = sors.filter((s) => s.type === "Improvement").length;
  const linkedActions = actions.filter((a) => a.sorId && sors.some((s) => s.id === a.sorId));
  return {
    total: sors.length,
    positives,
    improvements,
    openActions: actions.filter((a) => a.status !== "Completed").length,
    overdueActions: actions.filter((a) => a.status === "Overdue").length,
    completionRate: actions.length ? round1((actions.filter((a) => a.status === "Completed").length / actions.length) * 100) : 0,
    linkedActions: linkedActions.length,
    highRisk: sors.filter((s) => s.riskLevel === "High" || s.riskLevel === "Critical").length,
    closureRate: sors.length ? round1((sors.filter((s) => s.status === "Closed").length / sors.length) * 100) : 0,
  };
}

export function sorByMonth(sors: SorObservation[]) {
  const buckets = MONTHS.map((label) => ({ label, positive: 0, improvement: 0 }));
  sors.forEach((s) => {
    const d = new Date(`${s.date}T00:00:00`);
    const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    const b = buckets.find((x) => x.label === label);
    if (b) b[s.type === "Positive" ? "positive" : "improvement"] += 1;
  });
  return buckets;
}

export function countBy<T>(list: T[], key: (item: T) => string) {
  const map = new Map<string, number>();
  list.forEach((i) => map.set(key(i), (map.get(key(i)) ?? 0) + 1));
  return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export function sorByTeam(sors: SorObservation[]) {
  return [...getDataset().teams]
    .map((t) => ({
      id: t.id,
      name: t.name,
      value: sors.filter((s) => s.teamId === t.id).length,
      positive: sors.filter((s) => s.teamId === t.id && s.type === "Positive").length,
    }))
    .sort((a, b) => b.value - a.value);
}

export function actionStats(actions: ActionPlan[]) {
  return {
    total: actions.length,
    open: actions.filter((a) => a.status !== "Completed").length,
    completed: actions.filter((a) => a.status === "Completed").length,
    overdue: actions.filter((a) => a.status === "Overdue").length,
    pendingVerification: actions.filter((a) => a.status === "Pending verification").length,
    closureRate: actions.length ? round1((actions.filter((a) => a.status === "Completed").length / actions.length) * 100) : 0,
    byStatus: (["New", "In progress", "Pending verification", "Completed", "Overdue"] as const).map((s) => ({
      name: s,
      value: actions.filter((a) => a.status === s).length,
    })),
    byPriority: (["Critical", "High", "Medium", "Low"] as const).map((p) => ({
      name: p,
      value: actions.filter((a) => a.priority === p).length,
    })),
  };
}

export function trainingStats(trainings: TrainingSession[], scope: Employee[]) {
  const scopedIds = new Set(scope.map((e) => e.id));
  const relevant = trainings.filter((t) => t.participantIds.some((id) => scopedIds.has(id)));
  const trainees = new Set(relevant.flatMap((t) => t.participantIds).filter((id) => scopedIds.has(id)));
  const completed = relevant.filter((t) => t.status === "Completed");
  return {
    total: relevant.length,
    trained: trainees.size,
    completionRate: relevant.length ? round1(avg(relevant.map((t) => t.completionRate))) : 0,
    upcoming: relevant.filter((t) => t.status === "Scheduled").length,
    hours: relevant.reduce((a, t) => a + t.durationHours, 0),
    skills: new Set(relevant.flatMap((t) => t.skills)).size,
    completedSessions: completed.length,
    mandatory: relevant.filter((t) => t.required).length,
  };
}

export function topPerformers(scope: Employee[], count = 5) {
  return [...scope].sort((a, b) => b.overall - a.overall).slice(0, count);
}

export type AttentionReason = {
  employee: Employee;
  label: "Requires follow-up" | "Improvement needed" | "Pending review";
  reason: string;
  tone: "warn" | "bad" | "neutral";
};

export function attentionRequired(scope: Employee[], actions: ActionPlan[], limit = 5): AttentionReason[] {
  const items: AttentionReason[] = [];
  scope.forEach((e) => {
    const teamActions = actions.filter((a) => a.ownerId === e.id);
    const overdue = teamActions.filter((a) => a.status === "Overdue").length;
    const lowest = (Object.entries(e.scores) as [keyof typeof e.scores, number][]).sort((a, b) => a[1] - b[1])[0];
    if (e.trend < -2 && e.overall >= 70) {
      items.push({ employee: e, label: "Requires follow-up", reason: `Performance down ${Math.abs(e.trend).toFixed(1)} pts vs last period`, tone: "warn" });
    } else if (e.overall < 72) {
      items.push({
        employee: e,
        label: "Improvement needed",
        reason: `Lowest dimension: ${lowest[0]} at ${lowest[1].toFixed(1)}/100`,
        tone: "bad",
      });
    } else if (overdue > 0) {
      items.push({ employee: e, label: "Requires follow-up", reason: `${overdue} action${overdue > 1 ? "s" : ""} past due date`, tone: "warn" });
    } else if (!e.evaluationCoverage) {
      items.push({ employee: e, label: "Pending review", reason: "Behavioural assessment missing for the period", tone: "neutral" });
    }
  });
  return items.slice(0, limit);
}

export function evaluationCoverage(scope: Employee[], _assessments?: Assessment[]) {
  const covered = scope.filter((e) => e.evaluationCoverage).length;
  return { covered, total: scope.length, rate: scope.length ? round1((covered / scope.length) * 100) : 0 };
}

export function skillAverages(scope: Employee[]) {
  const keys = scope[0]?.skills.map((s) => s.skill) ?? [];
  return keys.map((skill) => ({
    skill,
    value: Math.round(avg(scope.map((e) => e.skills.find((s) => s.skill === skill)?.value ?? 0))),
  }));
}

export function teamMetricMatrix() {
  const teams = getDataset().teams;
  const rows = teams.map((t) => ({ id: t.id, label: t.name }));
  const values: Record<string, Record<string, number>> = {};
  teams.forEach((t) => {
    values[t.id] = {
      overall: teamAverage(t.id),
      productivity: teamMetricAverage(t.id, "productivity"),
      quality: teamMetricAverage(t.id, "quality"),
      behavior: teamMetricAverage(t.id, "behavior"),
      hse: teamMetricAverage(t.id, "hse"),
      teamwork: teamMetricAverage(t.id, "teamwork"),
    };
  });
  return {
    rows,
    columns: [
      { key: "overall", label: "Overall" },
      { key: "productivity", label: "Productivity" },
      { key: "quality", label: "Quality" },
      { key: "behavior", label: "Behaviour" },
      { key: "hse", label: "HSE" },
      { key: "teamwork", label: "Teamwork" },
    ],
    values,
  };
}

export function recomputeOverall(employee: Employee) {
  return weightedScore(employee.scores);
}

export function orgAggregate(scope: Employee[]) {
  const n = scope.length || 1;
  return {
    overall: round1(scope.reduce((a, e) => a + e.overall, 0) / n),
    productivity: round1(scope.reduce((a, e) => a + e.scores.productivity, 0) / n),
    quality: round1(scope.reduce((a, e) => a + e.scores.quality, 0) / n),
    behavior: round1(scope.reduce((a, e) => a + e.scores.behavior, 0) / n),
    hse: round1(scope.reduce((a, e) => a + e.scores.hse, 0) / n),
    teamwork: round1(scope.reduce((a, e) => a + e.scores.teamwork, 0) / n),
    teamCount: new Set(scope.map((e) => e.teamId)).size,
  };
}

export const allTeams = () => getDataset().teams;
export const allEmployeesList = () => getDataset().employees;
export const teamLabel = (id: string) => teamById(id)?.name ?? "";
