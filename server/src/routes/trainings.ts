import { Router } from "express";
import { z } from "zod";
import { REFERENCE } from "../db/schema";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { loadRawDataset, toDtos } from "../repositories/read";
import { createTraining, updateTrainingStatus } from "../repositories/write";
import { dbFrom } from "./_db";

export const trainingsRouter = Router();

const categoryValues = REFERENCE.trainingCategories as unknown as [string, ...string[]];
const statusValues = REFERENCE.trainingStatuses as unknown as [string, ...string[]];

const trainingSchema = z.object({
  ref: z.string().min(1).optional(),
  title: z.string().min(5, "Le titre doit contenir au moins 5 caractères."),
  category: z.enum(categoryValues),
  trainer: z.string().min(2, "Le formateur est obligatoire."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format attendu : YYYY-MM-DD"),
  durationHours: z.number().int().min(1).max(24),
  teamId: z.string().uuid().nullish(),
  status: z.enum(statusValues).optional(),
  completionRate: z.number().int().min(0).max(100).optional(),
  skills: z.array(z.string()).optional(),
  required: z.boolean().optional(),
  participantIds: z.array(z.string().uuid()).default([]),
});

trainingsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, teamId } = req.query as Record<string, string | undefined>;
    const { trainings } = toDtos(await loadRawDataset(dbFrom(req)));
    let list = trainings;
    if (status) list = list.filter((t) => t.status === status);
    if (teamId) list = list.filter((t) => t.teamId === teamId);
    return ok(res, list, { count: list.length, total: trainings.length });
  })
);

trainingsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = trainingSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Session de formation invalide.", parsed.error.flatten().fieldErrors);
    }
    const record = await createTraining(dbFrom(req), parsed.data);
    return created(res, record);
  })
);

trainingsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const schema = z.object({ status: z.enum(statusValues) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Statut invalide.", parsed.error.flatten().fieldErrors);
    }
    const record = await updateTrainingStatus(dbFrom(req), String(req.params.id), parsed.data.status);
    return ok(res, record);
  })
);
