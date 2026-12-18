import { Router } from "express";
import { z } from "zod";
import { asyncHandler, created, fail, ok } from "../lib/http";
import { loadContractById, loadContracts } from "../repositories/read";
import { TABLE } from "../db/schema";
import type { ContractRow } from "../db/schema";
import { mapContract } from "../domain/map";
import { DbError } from "../db/errors";
import { dbFrom, dbPublicFrom } from "./_db";

export const contractsRouter = Router();

/**
 * Réservé admin : la lecture des contrats est protégée par la policy RLS
 * `read authenticated` (voir `supabase/migrations/0002_formulaire6.sql`), et
 * le JWT de l'utilisateur connecté est transmis tel quel via `dbFrom(req)`.
 * La page publique du Formulaire n°6 passe par une route dédiée (si besoin
 * d'une liste filtrée sans session) ou reçoit le contrat applicable par un
 * autre canal — ce routeur n'est monté que sous `/api/contracts`, consommé
 * depuis le back-office authentifié.
 */
const contractInputSchema = z.object({
  numeroContrat: z.string().min(1, "Le numéro de contrat est obligatoire."),
  libelle: z.string().min(1, "Le libellé est obligatoire."),
  chefDeProjet: z.string().min(1, "Le chef de projet est obligatoire."),
  entreprise: z.string().min(1, "L'entreprise est obligatoire."),
  dureeTravaux: z.string().min(1, "La durée des travaux est obligatoire."),
  frequenceSuivi: z.string().min(1, "La fréquence de suivi est obligatoire."),
});

contractsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const contracts = await loadContracts(dbPublicFrom());
    return ok(res, contracts, { count: contracts.length });
  })
);

contractsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const contract = await loadContractById(dbFrom(req), String(req.params.id));
    if (!contract) {
      return fail(res, 404, "NOT_FOUND", "Contrat introuvable.");
    }
    return ok(res, contract);
  })
);

contractsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = contractInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "VALIDATION_ERROR", "Contrat invalide.", parsed.error.flatten().fieldErrors);
    }
    const input = parsed.data;
    const db = dbFrom(req);
    const rows = await db.insert<ContractRow>(TABLE.contracts, {
      numero_contrat: input.numeroContrat,
      libelle: input.libelle,
      chef_de_projet: input.chefDeProjet,
      entreprise: input.entreprise,
      duree_travaux: input.dureeTravaux,
      frequence_suivi: input.frequenceSuivi,
    });
    const row = rows[0];
    if (!row) {
      throw new DbError("DB_UPSTREAM_ERROR", "La base n'a retourné aucune ligne après insertion.", 502);
    }
    return created(res, mapContract(row));
  })
);
