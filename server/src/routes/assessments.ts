import { Router } from "express";
import { z } from "zod";
import { REFERENCE } from "../db/schema";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { loadRawDataset, toDtos } from "../repositories/read";
import { createAssessment, updateAssessment, type AssessmentInput } from "../repositories/write";
import { dbFrom } from "./_db";

export const assessmentsRouter = Router();

const statusValues = REFERENCE.assessmentStatuses as unknown as [string, ...string[]];

const scoreSchema = z.object({
  criterionId: z.string().min(1),
  score: z.number().int().min(1).max(5).nullable(),
  evidence: z.string().default(""),
});

const assessmentSchema = z.object({
  ref: z.string().min(1).optional(),
  employeeId: z.string().uuid("Identifiant employé invalide."),
  evaluatorId: z.string().uuid().nullish(),
  period: z.string().min(1, "La période est obligatoire."),
  status: z.enum(statusValues).default("Draft"),
  overall: z.number().min(0).max(100).nullish(),
  strengths: z.string().nullish(),
  improvements: z.string().nullish(),
  recommendedActions: z.string().nullish(),
  employeeFeedback: z.string().nullish(),
  justification: z.string().nullish(),
  submittedAt: z.string().nullish(),
  scores: z.array(scoreSchema).default([]),
});

/**
 * Contrainte `extreme_rating_requires_evidence` : une note 1, 2 ou 5 exige
 * une preuve factuelle d'au moins 10 caractères. On la valide ici pour
 * renvoyer un message clair avant d'atteindre la base.
 */
function extremeRatingError(input: AssessmentInput): string | null {
  const missing = input.scores.filter(
    (s) => s.score !== null && (s.score === 1 || s.score === 2 || s.score === 5) && s.evidence.trim().length < 10
  );
  if (missing.length === 0) return null;
  return `${missing.length} note(s) extrême(s) exigent une justification factuelle d'au moins 10 caractères (${missing
    .map((s) => s.criterionId)
    .slice(0, 3)
    .join(", ")}).`;
}

function parse(body: unknown) {
  return assessmentSchema.safeParse(body);
}

assessmentsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { employeeId, status } = req.query as Record<string, string | undefined>;
    const { assessments } = toDtos(await loadRawDataset(dbFrom(req)));
    let list = assessments;
    if (employeeId) list = list.filter((a) => a.employeeId === employeeId);
    if (status) list = list.filter((a) => a.status === status);
    return ok(res, list, { count: list.length, total: assessments.length });
  })
);

assessmentsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = parse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Évaluation invalide.", parsed.error.flatten().fieldErrors);
    }
    const input = parsed.data as AssessmentInput;
    const evidenceError = extremeRatingError(input);
    if (evidenceError) return fail(res, 422, "EVIDENCE_REQUIRED", evidenceError);
    const record = await createAssessment(dbFrom(req), input);
    return created(res, record);
  })
);

assessmentsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const parsed = parse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Évaluation invalide.", parsed.error.flatten().fieldErrors);
    }
    const input = parsed.data as AssessmentInput;
    const evidenceError = extremeRatingError(input);
    if (evidenceError) return fail(res, 422, "EVIDENCE_REQUIRED", evidenceError);
    const record = await updateAssessment(dbFrom(req), String(req.params.id), input);
    return ok(res, record);
  })
);
