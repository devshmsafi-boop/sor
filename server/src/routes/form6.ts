import { Router } from "express";
import { z } from "zod";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { createForm6Submission } from "../repositories/write";
import { loadForm6PdfPathById, loadForm6SubmissionById, loadForm6Submissions, loadReportZoneOptions } from "../repositories/read";
import { dbFrom, dbPublicFrom } from "./_db";
import { createSignedReportPdfUrl, uploadForm6Pdf } from "../services/pdfStorage";

export const form6Router = Router();
const pdfUploadSchema = z.object({
  periodeDebut: z.string().date(),
  pdfBase64: z.string().max(7_000_000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
const pdfUploadWindows = new Map<string, { count: number; resetAt: number }>();

function allowPdfUpload(ip: string): boolean {
  const now = Date.now();
  const current = pdfUploadWindows.get(ip);
  if (current && current.resetAt > now) {
    if (current.count >= 10) return false;
    current.count += 1;
  } else {
    pdfUploadWindows.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 });
  }
  return true;
}

/**
 * Miroir du tableau d'indicateurs de l'Annexe S-HSE-27 (Formulaire n°6) :
 * 8 lignes, valeurs numériques, certaines nullables (« NA » possible sur le
 * PDF de référence pour `tauxActionsAccident` et `nbSpa` notamment).
 *
 * `observations` porte un commentaire libre par indicateur, clé = identifiant
 * d'indicateur côté client (ex. `heuresTravaillees`), valeur = texte libre.
 */
const form6InputSchema = z.object({
  contractId: z.string().uuid("Identifiant de contrat invalide."),
  periodeDebut: z.string().date("Date de début de période invalide (AAAA-MM-JJ)."),
  periodeFin: z.string().date("Date de fin de période invalide (AAAA-MM-JJ)."),
  heuresTravaillees: z.number().nonnegative("Le nombre d'heures travaillées doit être positif ou nul.").optional(),
  accidentsAvecArret: z.number().int().nonnegative().optional(),
  accidentsSansArret: z.number().int().nonnegative().optional(),
  tauxActionsAccident: z.number().min(0).max(100).nullish(),
  nbSpa: z.number().int().nonnegative().nullish(),
  nbSor: z.number().int().nonnegative().optional(),
  tauxActionsSor: z.number().min(0).max(100).nullish(),
  tauxActionsEvaluations: z.number().min(0).max(100).nullish(),
  observations: z.record(z.string(), z.string()).optional(),
  signatureImageUrl: z.string().min(1, "La signature est obligatoire.").nullish(),
  pdfUrl: z.string().regex(/^(formulaire-n6|rapport-journalier)\//).max(300).nullish(),
});

/**
 * Réservé admin : historique des soumissions, consommé par le back-office
 * (page Reports ou équivalent) pour la liste / l'export Excel. Protégé par la
 * policy RLS `read authenticated` sur `form6_submissions`.
 */
form6Router.get(
  "/zones",
  asyncHandler(async (_req, res) => {
    const options = await loadReportZoneOptions(dbPublicFrom());
    return ok(res, options, { count: options.length });
  })
);

form6Router.get(
  "/",
  asyncHandler(async (req, res) => {
    const submissions = await loadForm6Submissions(dbFrom(req));
    return ok(res, submissions, { count: submissions.length });
  })
);

form6Router.get(
  "/:id/pdf",
  asyncHandler(async (req, res) => {
    const submission = await loadForm6PdfPathById(dbFrom(req), String(req.params.id));
    if (!submission?.pdf_url) return fail(res, 404, "PDF_NOT_FOUND", "Aucun PDF archivé pour ce rapport.");
    const signedUrl = await createSignedReportPdfUrl(submission.pdf_url);
    return ok(res, { signedUrl });
  })
);

form6Router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const submission = await loadForm6SubmissionById(dbFrom(req), String(req.params.id));
    if (!submission) {
      return fail(res, 404, "NOT_FOUND", "Soumission introuvable.");
    }
    return ok(res, submission);
  })
);

/**
 * Point d'entrée public : utilise toujours la clé anon et ne lit pas la ligne
 * retournée, afin de respecter la policy RLS `insert to anon`.
 */
form6Router.post(
  "/pdf",
  asyncHandler(async (req, res) => {
    const parsed = pdfUploadSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, "VALIDATION_ERROR", "Date ou fichier PDF invalide. Vérifiez la date au format AAAA-MM-JJ.", parsed.error.flatten().fieldErrors);
    const pdf = Buffer.from(parsed.data.pdfBase64, "base64");
    if (pdf.length > 5 * 1024 * 1024 || pdf.toString("base64") !== parsed.data.pdfBase64 || pdf.subarray(0, 5).toString() !== "%PDF-") {
      return fail(res, 422, "VALIDATION_ERROR", "Le fichier doit être un PDF de 5 Mo maximum.");
    }
    if (!allowPdfUpload(req.ip ?? "unknown")) return fail(res, 429, "UPLOAD_RATE_LIMIT", "Limite d'archivage atteinte. Réessayez plus tard.");
    try {
      const objectPath = await uploadForm6Pdf(pdf, parsed.data.periodeDebut);
      return created(res, { objectPath });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Échec de l'archivage du PDF.";
      return fail(res, 502, "PDF_STORAGE_ERROR", message);
    }
  })
);

form6Router.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = form6InputSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Formulaire invalide.", parsed.error.flatten().fieldErrors);
    }
    const input = parsed.data;
    if (new Date(input.periodeFin) < new Date(input.periodeDebut)) {
      return fail(res, 422, "VALIDATION_ERROR", "La fin de période ne peut pas précéder le début de période.", {
        periodeFin: ["Doit être postérieure ou égale à la date de début."],
      });
    }
    await createForm6Submission(dbPublicFrom(true), {
      contractId: input.contractId,
      periodeDebut: input.periodeDebut,
      periodeFin: input.periodeFin,
      heuresTravaillees: input.heuresTravaillees,
      accidentsAvecArret: input.accidentsAvecArret,
      accidentsSansArret: input.accidentsSansArret,
      tauxActionsAccident: input.tauxActionsAccident ?? null,
      nbSpa: input.nbSpa ?? null,
      nbSor: input.nbSor,
      tauxActionsSor: input.tauxActionsSor ?? null,
      tauxActionsEvaluations: input.tauxActionsEvaluations ?? null,
      observations: input.observations ?? {},
      signatureImageUrl: input.signatureImageUrl ?? null,
      pdfUrl: input.pdfUrl ?? null,
    });
    return created(res, { saved: true });
  })
);
