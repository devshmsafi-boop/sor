import { Router } from "express";
import { asyncHandler, ok } from "../lib/http";
import { loadSors } from "../repositories/read";
import { dbFrom } from "./_db";

export const sorsRouter = Router();

sorsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { type, status, teamId } = req.query as Record<string, string | undefined>;
    let list = await loadSors(dbFrom(req));
    if (type) list = list.filter((sor) => sor.type === type);
    if (status) list = list.filter((sor) => sor.status === status);
    if (teamId) list = list.filter((sor) => sor.teamId === teamId);
    return ok(res, list, { count: list.length, total: list.length });
  })
);
