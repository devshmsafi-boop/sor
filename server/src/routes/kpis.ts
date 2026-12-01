import { Router } from "express";
import { asyncHandler, ok } from "../lib/http";
import { scoreBand } from "../lib/score";
import { loadRawDataset, toDtos } from "../repositories/read";
import { dbFrom } from "./_db";

export const kpisRouter = Router();

const round1 = (v: number) => Math.round(v * 10) / 10;
/** Moyenne d'une liste vide = 0 (aucune valeur inventée). */
const mean = (values: number[]) => (values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : 0);

/** GET /api/kpis — KPI exécutifs calculés sur les données de la base. */
kpisRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { employees, teams, sors, actions, assessments } = toDtos(await loadRawDataset(dbFrom(req)));

    const distribution: Record<string, number> = {};
    for (const employee of employees) {
      const band = scoreBand(employee.overall);
      distribution[band] = (distribution[band] ?? 0) + 1;
    }

    return ok(res, {
      overallPerformance: mean(employees.map((e) => e.overall)),
      productivity: mean(employees.map((e) => e.scores.productivity)),
      quality: mean(employees.map((e) => e.scores.quality)),
      behavior: mean(employees.map((e) => e.scores.behavior)),
      hse: mean(employees.map((e) => e.scores.hse)),
      teamwork: mean(employees.map((e) => e.scores.teamwork)),
      employees: employees.length,
      teams: teams.length,
      distribution,
      sors: {
        total: sors.length,
        positives: sors.filter((s) => s.type === "Positive").length,
        improvements: sors.filter((s) => s.type === "Improvement").length,
        highRisk: sors.filter((s) => s.riskLevel === "High" || s.riskLevel === "Critical").length,
        closed: sors.filter((s) => s.status === "Closed").length,
      },
      actions: {
        total: actions.length,
        completed: actions.filter((a) => a.status === "Completed").length,
        open: actions.filter((a) => a.status !== "Completed").length,
        overdue: actions.filter((a) => a.status === "Overdue").length,
      },
      assessments: {
        total: assessments.length,
        validated: assessments.filter((a) => a.status === "Validated").length,
        pending: assessments.filter((a) => a.status === "Pending validation").length,
      },
      topPerformers: [...employees]
        .sort((a, b) => b.overall - a.overall)
        .slice(0, 5)
        .map((e) => ({ id: e.id, name: e.name, teamId: e.teamId, overall: e.overall })),
    });
  })
);

/** GET /api/kpis/teams — classement des équipes (données réelles uniquement). */
kpisRouter.get(
  "/teams",
  asyncHandler(async (req, res) => {
    const { employees, teams } = toDtos(await loadRawDataset(dbFrom(req)));
    const payload = teams.map((team) => {
      const members = employees.filter((e) => e.teamId === team.id);
      return {
        teamId: team.id,
        name: team.name,
        code: team.code,
        headcount: members.length,
        overall: mean(members.map((e) => e.overall)),
        hse: mean(members.map((e) => e.scores.hse)),
      };
    });
    return ok(res, payload.sort((a, b) => b.overall - a.overall));
  })
);
