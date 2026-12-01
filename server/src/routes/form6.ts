import { Router } from "express";
import { z } from "zod";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { createForm6Submission } from "../repositories/write";
import { loadForm6SubmissionById, loadForm6Submissions } from "../repositories/read";
import { dbFrom } from "./_db";

export const form6Router = Router();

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
  heuresTravaillees: z.number().nonnegative("Le nombre d'heures travaillées doit être positif ou nul."),
  accidentsAvecArret: z.number().int().nonnegative(),
  accidentsSansArret: z.number().int().nonnegative(),
  tauxActionsAccident: z.number().min(0).max(100).nullish(),
  nbSpa: z.number().int().nonnegative().nullish(),
  nbSor: z.number().int().nonnegative(),
  tauxActionsSor: z.number().min(0).max(100).nullish(),
  tauxActionsEvaluations: z.number().min(0).max(100).nullish(),
  observations: z.record(z.string(), z.string()).optional(),
  signatureImageUrl: z.string().min(1, "La signature est obligatoire.").nullish(),
  pdfUrl: z.string().url().nullish(),
});

/**
 * Réservé admin : historique des soumissions, consommé par le back-office
 * (page Reports ou équivalent) pour la liste / l'export Excel. Protégé par la
 * policy RLS `read authenticated` sur `form6_submissions`.
 */
form6Router.get(
  "/",
  asyncHandler(async (req, res) => {
    const submissions = await loadForm6Submissions(dbFrom(req));
    return ok(res, submissions, { count: submissions.length });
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
 * Point d'entrée public : aucune authentification. `dbFrom(req)` transmet
 * l'en-tête `Authorization` s'il existe (il n'existe pas depuis la page
 * publique) ; sans JWT, le client PostgREST utilise la clé anon, et c'est la
 * policy RLS `insert to anon` de `form6_submissions` qui autorise
 * l'écriture — voir `supabase/migrations/0002_formulaire6.sql`. Si le mode
 * lecture seule (`DB_READ_ONLY`) est actif, la requête est refusée avant
 * d'atteindre ce handler (middleware global de `routes/index.ts`).
 */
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
    const record = await createForm6Submission(dbFrom(req), {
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
    return created(res, record);
  })
);
