import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { loadSorPdfPathById, loadSors } from "../repositories/read";
import { createPublicSorSubmission } from "../repositories/write";
import { createSignedReportPdfUrl, uploadSorPdf } from "../services/pdfStorage";
import { dbFrom, dbPublicSorWriter } from "./_db";

export const sorsRouter = Router();
const publicSorSchema = z.object({
  ref: z.string().max(40).optional(),
  observedAt: z.string().datetime(),
  observerName: z.string().trim().min(2).max(120),
  responsibleName: z.string().trim().min(2).max(120),
  zone: z.string().trim().min(1).max(120),
  category: z.enum(["Safe behavior", "At-risk behavior", "Environment", "Equipment", "Work procedure", "PPE", "Organization", "Other"]),
  riskLevel: z.enum(["Low", "Medium", "High", "Critical"]),
  description: z.string().trim().min(20).max(3000),
  immediateActionRequired: z.boolean(),
  personUnderstands: z.boolean(),
  rootCause: z.string().trim().min(2).max(2000),
  causeClassification: z.string().trim().min(2).max(120),
  preventionAction: z.string().trim().min(2).max(2000),
  actionOwner: z.string().trim().max(120).optional().default(""),
  actionDate: z.string().date(),
  reportPdfBase64: z.string().max(7_000_000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
const sorPdfUploadWindows = new Map<string, { count: number; resetAt: number }>();

function allowSorPdfUpload(ip: string): boolean {
  const now = Date.now();
  const current = sorPdfUploadWindows.get(ip);
  if (current && current.resetAt > now) {
    if (current.count >= 10) return false;
    current.count += 1;
  } else {
    sorPdfUploadWindows.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 });
  }
  return true;
}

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

sorsRouter.get(
  "/:id/pdf",
  asyncHandler(async (req, res) => {
    const report = await loadSorPdfPathById(dbFrom(req), String(req.params.id));
    if (!report?.pdf_url) return fail(res, 404, "PDF_NOT_FOUND", "Aucun PDF archivé pour ce rapport SOR.");
    const signedUrl = await createSignedReportPdfUrl(report.pdf_url);
    return ok(res, { signedUrl });
  })
);

sorsRouter.post(
  "/public",
  asyncHandler(async (req, res) => {
    const parsed = publicSorSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, "VALIDATION_ERROR", "Rapport SOR invalide.", parsed.error.flatten().fieldErrors);
    const input = parsed.data;
    const pdf = Buffer.from(input.reportPdfBase64, "base64");
    if (pdf.length > 5 * 1024 * 1024 || pdf.toString("base64") !== input.reportPdfBase64 || pdf.subarray(0, 5).toString() !== "%PDF-") {
      return fail(res, 422, "VALIDATION_ERROR", "Le fichier doit être un PDF de 5 Mo maximum.");
    }
    if (!allowSorPdfUpload(req.ip ?? "unknown")) return fail(res, 429, "UPLOAD_RATE_LIMIT", "Limite de rapports SOR atteinte. Réessayez plus tard.");
    const pdfUrl = await uploadSorPdf(pdf, input.observedAt.slice(0, 10));
    const submission = await createPublicSorSubmission(dbPublicSorWriter(), { ...input, ref: input.ref || `PR-${randomUUID().slice(0, 8).toUpperCase()}`, pdfUrl });
    return created(res, { ...submission, pdfUrl });
  })
);
