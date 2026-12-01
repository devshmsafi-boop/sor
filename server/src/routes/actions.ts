import { Router } from "express";
import { z } from "zod";
import { REFERENCE } from "../db/schema";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { loadRawDataset, toDtos } from "../repositories/read";
import { createAction, updateAction } from "../repositories/write";
import { dbFrom } from "./_db";

export const actionsRouter = Router();

const priorityValues = REFERENCE.actionPriorities as unknown as [string, ...string[]];
const statusValues = REFERENCE.actionStatuses as unknown as [string, ...string[]];

const actionInputSchema = z.object({
  ref: z.string().min(1).optional(),
  title: z.string().min(5, "Le titre doit contenir au moins 5 caractères."),
  description: z.string().nullish(),
  sorId: z.string().uuid().nullish(),
  teamId: z.string().uuid("Identifiant d'équipe invalide."),
  ownerId: z.string().uuid().nullish(),
  priority: z.enum(priorityValues).default("Medium"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format attendu : YYYY-MM-DD"),
  status: z.enum(statusValues).optional(),
  progress: z.number().int().min(0).max(100).optional(),
});

actionsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, priority, teamId } = req.query as Record<string, string | undefined>;
    const { actions } = toDtos(await loadRawDataset(dbFrom(req)));
    let list = actions;
    if (status) list = list.filter((a) => a.status === status);
    if (priority) list = list.filter((a) => a.priority === priority);
    if (teamId) list = list.filter((a) => a.teamId === teamId);
    return ok(res, list, { count: list.length, total: actions.length });
  })
);

actionsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = actionInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Action invalide.", parsed.error.flatten().fieldErrors);
    }
    const record = await createAction(dbFrom(req), parsed.data);
    return created(res, record);
  })
);

actionsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      title: z.string().min(5).optional(),
      description: z.string().nullish(),
      ownerId: z.string().uuid().nullish(),
      priority: z.enum(priorityValues).optional(),
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      status: z.enum(statusValues).optional(),
      progress: z.number().int().min(0).max(100).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Mise à jour invalide.", parsed.error.flatten().fieldErrors);
    }
    const record = await updateAction(dbFrom(req), String(req.params.id), parsed.data);
    return ok(res, record);
  })
);
