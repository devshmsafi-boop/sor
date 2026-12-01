import * as XLSX from "xlsx";
import type { ActionPlan, SorObservation } from "../types";

/**
 * Export Excel (SheetJS/`xlsx`) côté back-office. Reproduit les colonnes des
 * classeurs fournis en référence (`SOR_PROCEDES_...xlsx` → feuille « Base
 * SOR », `Modele_Rapport_HSE_Journalier_Mensuel.xlsx` → « Synthèse
 * mensuelle »), à partir des données déjà chargées par `useApp()` — aucune
 * requête supplémentaire, aucune donnée fictive.
 *
 * Deux colonnes du modèle « Base SOR » n'ont pas d'équivalent dans le schéma
 * SOR-AB actuel (`sor_observations` ne porte ni compteur de répétition ni
 * indicateur de clôture signée sur fiche papier) : elles sont tout de même
 * présentes dans l'export, vides, avec un commentaire dans l'en-tête plutôt
 * que masquées — pour que la structure du classeur corresponde à celle
 * attendue par l'équipe HSE, sans jamais inventer une valeur.
 */

function monthLabel(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateIso;
  return d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

/** Repris de `RiskLevel` → libellé « Criticité » tel qu'utilisé dans le classeur de référence. */
function criticiteLabel(risk: SorObservation["riskLevel"]): string {
  switch (risk) {
    case "Critical":
      return "Critique";
    case "High":
      return "Élevée";
    case "Medium":
      return "Moyenne";
    default:
      return "Faible";
  }
}

function typeLabel(type: SorObservation["type"]): string {
  return type === "Positive" ? "Positive" : "Amélioration";
}

/**
 * Feuille « Base SOR » : une ligne par observation, colonnes dans l'ordre du
 * classeur de référence.
 */
export function exportBaseSorToXlsx(sors: SorObservation[], fileName = "base-sor.xlsx") {
  const header = [
    "N° SOR",
    "Mois",
    "Comportement observé",
    "Type",
    "Criticité",
    "Action corrective / valorisation",
    "Catégorie",
    "Statut",
    "Répétition",
    "Clôture signée sur la fiche",
    "Classification de la cause",
  ];

  const rows = [...sors]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => [
      s.ref,
      monthLabel(s.date),
      s.description,
      typeLabel(s.type),
      criticiteLabel(s.riskLevel),
      s.correctiveAction || "",
      s.category,
      s.status,
      // Absent du schéma actuel (pas de compteur de récurrence par SOR) :
      // laissé vide plutôt qu'estimé.
      "",
      // Absent du schéma actuel (pas de statut de signature papier distinct
      // du statut de workflow `status`) : laissé vide plutôt qu'estimé.
      "",
      s.rootCause || "",
    ]);

  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  sheet["!cols"] = [
    { wch: 12 },
    { wch: 16 },
    { wch: 42 },
    { wch: 12 },
    { wch: 10 },
    { wch: 42 },
    { wch: 16 },
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 24 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Base SOR");
  XLSX.writeFile(workbook, fileName);
}

export interface MonthlySummaryRow {
  mois: string;
  totalSor: number;
  positives: number;
  ameliorations: number;
  criticitesElevees: number;
  tauxCloture: number;
  actionsLiees: number;
  actionsEnRetard: number;
}

/** Calcule la synthèse mensuelle à partir des SOR et actions déjà chargées. */
export function computeMonthlySummary(sors: SorObservation[], actions: ActionPlan[]): MonthlySummaryRow[] {
  const buckets = new Map<string, SorObservation[]>();
  for (const s of sors) {
    const label = monthLabel(s.date);
    const list = buckets.get(label) ?? [];
    list.push(s);
    buckets.set(label, list);
  }

  return [...buckets.entries()]
    .sort(([, a], [, b]) => a[0].date.localeCompare(b[0].date))
    .map(([mois, list]) => {
      const ids = new Set(list.map((s) => s.id));
      const linkedActions = actions.filter((a) => a.sorId && ids.has(a.sorId));
      const closed = list.filter((s) => s.status === "Closed").length;
      return {
        mois,
        totalSor: list.length,
        positives: list.filter((s) => s.type === "Positive").length,
        ameliorations: list.filter((s) => s.type === "Improvement").length,
        criticitesElevees: list.filter((s) => s.riskLevel === "High" || s.riskLevel === "Critical").length,
        tauxCloture: list.length ? Math.round((closed / list.length) * 1000) / 10 : 0,
        actionsLiees: linkedActions.length,
        actionsEnRetard: linkedActions.filter((a) => a.status === "Overdue").length,
      };
    });
}

/** Feuille « Synthèse mensuelle » : une ligne par mois. */
export function exportSyntheseToXlsx(
  sors: SorObservation[],
  actions: ActionPlan[],
  fileName = "synthese-mensuelle.xlsx"
) {
  const header = [
    "Mois",
    "Total SOR",
    "Positives",
    "Améliorations",
    "Criticités élevées/critiques",
    "Taux de clôture (%)",
    "Actions liées",
    "Actions en retard",
  ];

  const summary = computeMonthlySummary(sors, actions);
  const rows = summary.map((r) => [
    r.mois,
    r.totalSor,
    r.positives,
    r.ameliorations,
    r.criticitesElevees,
    r.tauxCloture,
    r.actionsLiees,
    r.actionsEnRetard,
  ]);

  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  sheet["!cols"] = [{ wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 22 }, { wch: 16 }, { wch: 12 }, { wch: 14 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Synthèse mensuelle");
  XLSX.writeFile(workbook, fileName);
}
