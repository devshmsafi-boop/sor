import { Router } from "express";
import { asyncHandler, fail, ok } from "../lib/http";
import { scoreBand } from "../lib/score";
import { loadRawDataset, toDtos } from "../repositories/read";
import { dbFrom } from "./_db";

export const employeesRouter = Router();

employeesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { teamId, department, search, band } = req.query as Record<string, string | undefined>;
    const dtos = toDtos(await loadRawDataset(dbFrom(req)));
    const teamNameById = new Map(dtos.teams.map((team) => [team.id, team.name]));
    let list = dtos.employees;

    if (teamId) list = list.filter((e) => e.teamId === teamId);
    if (department) list = list.filter((e) => e.department === department);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((e) => `${e.name} ${e.badge} ${e.jobTitle}`.toLowerCase().includes(q));
    }
    if (band) list = list.filter((e) => scoreBand(e.overall) === band);

    return ok(
      res,
      list.map((e) => ({ ...e, team: teamNameById.get(e.teamId) ?? null, band: scoreBand(e.overall) })),
      { count: list.length, total: dtos.employees.length }
    );
  })
);

employeesRouter.get(
  "/reference/teams",
  asyncHandler(async (req, res) => {
    const dtos = toDtos(await loadRawDataset(dbFrom(req)));
    return ok(res, dtos.teams, { count: dtos.teams.length });
  })
);

employeesRouter.get(
  "/team/:teamId",
  asyncHandler(async (req, res) => {
    const dtos = toDtos(await loadRawDataset(dbFrom(req)));
    const team = dtos.teams.find((t) => t.id === req.params.teamId);
    if (!team) return fail(res, 404, "TEAM_NOT_FOUND", "Équipe inconnue.");
    return ok(res, { team, members: dtos.employees.filter((e) => e.teamId === team.id) });
  })
);

employeesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const dtos = toDtos(await loadRawDataset(dbFrom(req)));
    const employee = dtos.employees.find((e) => e.id === req.params.id);
    if (!employee) return fail(res, 404, "EMPLOYEE_NOT_FOUND", "Aucun employé ne correspond à cet identifiant.");
    return ok(res, {
      ...employee,
      team: dtos.teams.find((t) => t.id === employee.teamId) ?? null,
      band: scoreBand(employee.overall),
    });
  })
);
