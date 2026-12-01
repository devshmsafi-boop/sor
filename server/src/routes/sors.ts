import { Router } from "express";
import { z } from "zod";
import { REFERENCE } from "../db/schema";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { loadRawDataset, toDtos } from "../repositories/read";
import { createSor, updateSorStatus } from "../repositories/write";
import { dbFrom } from "./_db";

export const sorsRouter = Router();

const categoryValues = REFERENCE.sorCategories as unknown as [string, ...string[]];
const typeValues = REFERENCE.sorTypes as unknown as [string, ...string[]];
const riskValues = REFERENCE.riskLevels as unknown as [string, ...string[]];
const statusValues = REFERENCE.sorStatuses as unknown as [string, ...string[]];

/** Miroir exact des contraintes CHECK de `sor_observations`. */
const sorInputSchema = z.object({
  ref: z.string().min(1).optional(),
  observedAt: z.string().datetime().optional(),
  teamId: z.string().uuid("Identifiant d'équipe invalide."),
  observerId: z.string().uuid().nullish(),
  employeeId: z.string().uuid().nullish(),
  zone: z.string().min(1, "La zone est obligatoire."),
  category: z.enum(categoryValues),
  type: z.enum(typeValues),
  riskLevel: z.enum(riskValues),
  description: z.string().min(20, "La description doit contenir au moins 20 caractères."),
  immediateAction: z.string().min(3, "L'action immédiate est obligatoire."),
  rootCause: z.string().nullish(),
  correctiveAction: z.string().nullish(),
  status: z.enum(statusValues).optional(),
});

sorsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { type, status, teamId } = req.query as Record<string, string | undefined>;
    const { sors } = toDtos(await loadRawDataset(dbFrom(req)));
    let list = sors;
    if (type) list = list.filter((s) => s.type === type);
    if (status) list = list.filter((s) => s.status === status);
    if (teamId) list = list.filter((s) => s.teamId === teamId);
    return ok(res, list, { count: list.length, total: sors.length });
  })
);

sorsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = sorInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Observation invalide.", parsed.error.flatten().fieldErrors);
    }
    const input = parsed.data;
    if (
      input.type === "Improvement" &&
      (input.riskLevel === "High" || input.riskLevel === "Critical") &&
      !input.correctiveAction?.trim()
    ) {
      return fail(
        res,
        422,
        "CORRECTIVE_ACTION_REQUIRED",
        "Une action corrective est requise pour un risque élevé ou critique."
      );
    }
    const record = await createSor(dbFrom(req), {
      ...input,
      description: input.description.trim(),
      immediateAction: input.immediateAction.trim(),
      correctiveAction: input.correctiveAction?.trim() || null,
      rootCause: input.rootCause?.trim() || null,
    });
    return created(res, record);
  })
);

sorsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(statusValues).optional(),
      validatedBy: z.string().nullish(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Statut invalide.", parsed.error.flatten().fieldErrors);
    }
    const record = await updateSorStatus(dbFrom(req), String(req.params.id), parsed.data);
    return ok(res, record);
  })
);
