import type { RatingCategory, ScoreWeights } from "../types";

/**
 * ════════════════════════════════════════════════════════════════════
 *  CONFIGURATION APPLICATIVE — aucune donnée métier
 * ════════════════════════════════════════════════════════════════════
 *
 * Ce module ne contient QUE :
 *  - le modèle de notation comportementale (méthodologie de l'application,
 *    stockée en base sous forme de `criterion_id` dans `assessment_scores`) ;
 *  - la pondération du score global (identique à `employee_overall_score()`);
 *  - des libellés de période calculés à partir de la date du jour.
 *
 * Les listes métier (équipes, employés, zones, services, catégories SOR…)
 * ne sont JAMAIS définies ici : elles proviennent exclusivement de la base
 * via `/api/bootstrap` (`reference` et collections).
 */

/** Pondération du score global — 30/25/20/15/10, identique au SQL. */
export const DEFAULT_WEIGHTS: ScoreWeights = {
  productivity: 30,
  quality: 25,
  behavior: 20,
  hse: 15,
  teamwork: 10,
};

/** Pondération d'affichage du module Superviseurs (méthodologie, pas une donnée). */
export const SUPERVISOR_WEIGHTS = {
  results: 30,
  planning: 20,
  followUp: 15,
  hse: 15,
  leadership: 10,
  development: 10,
};

/** Libellés des six derniers mois (calculés, jamais figés). */
export const MONTHS: string[] = (() => {
  const today = new Date();
  return [-5, -4, -3, -2, -1, 0].map((offset) => {
    const d = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    return `${d.toLocaleDateString("en-US", { month: "short" })} '${String(d.getFullYear()).slice(2)}`;
  });
})();

/* ------------------------------------------------------------------ */
/* Modèle de notation comportementale (22 critères)                    */
/* ------------------------------------------------------------------ */
export const RATING_CATEGORIES: RatingCategory[] = [
  {
    id: "conduct",
    name: "Professional conduct",
    description: "Respect for colleagues and hierarchy, professional communication and workplace attitude.",
    criteria: [
      { id: "conduct.colleagues", label: "Respect for colleagues", hint: "Courtesy, active listening, no conflict escalation." },
      { id: "conduct.hierarchy", label: "Respect for hierarchy", hint: "Follows escalation path, accepts direction." },
      { id: "conduct.communication", label: "Professional communication", hint: "Clear, factual, adapted to the audience." },
      { id: "conduct.attitude", label: "Attitude at work", hint: "Constructive, engaged, representative of the company." },
    ],
  },
  {
    id: "discipline",
    name: "Discipline & responsibility",
    description: "Compliance with instructions, punctuality, reliability and accountability.",
    criteria: [
      { id: "discipline.instructions", label: "Compliance with instructions", hint: "Applies procedures and work instructions." },
      { id: "discipline.punctuality", label: "Punctuality", hint: "Shift start, breaks, meetings." },
      { id: "discipline.reliability", label: "Reliability", hint: "Commitments met without follow-up." },
      { id: "discipline.accountability", label: "Accountability", hint: "Owns mistakes, reports deviations." },
      { id: "discipline.execution", label: "Quality of execution", hint: "Work completed to standard, first time right." },
    ],
  },
  {
    id: "teamwork",
    name: "Teamwork",
    description: "Collaboration, mutual support, information sharing and collective participation.",
    criteria: [
      { id: "teamwork.collaboration", label: "Collaboration", hint: "Works effectively across functions and shifts." },
      { id: "teamwork.support", label: "Mutual support", hint: "Helps colleagues under workload or difficulty." },
      { id: "teamwork.information", label: "Information sharing", hint: "Handovers complete, no information retention." },
      { id: "teamwork.participation", label: "Collective participation", hint: "Involved in team routines and meetings." },
    ],
  },
  {
    id: "initiative",
    name: "Initiative",
    description: "Proactivity, problem solving, appropriate autonomy and improvement suggestions.",
    criteria: [
      { id: "initiative.proactive", label: "Proactive behaviour", hint: "Anticipates issues before they occur." },
      { id: "initiative.problem", label: "Problem solving", hint: "Structures the problem, proposes options." },
      { id: "initiative.autonomy", label: "Appropriate autonomy", hint: "Acts within his/her scope and escalates correctly." },
      { id: "initiative.suggestions", label: "Improvement suggestions", hint: "Contributes ideas, tests them." },
    ],
  },
  {
    id: "safety",
    name: "Safety behaviour",
    description: "PPE, safety rules, hazard reporting, preventive behaviour and safety participation.",
    criteria: [
      { id: "safety.ppe", label: "PPE compliance", hint: "Correct PPE worn and maintained." },
      { id: "safety.rules", label: "Safety rules compliance", hint: "Permits, LOTO, exclusion zones." },
      { id: "safety.reporting", label: "Hazard reporting", hint: "Reports near misses and unsafe conditions." },
      { id: "safety.preventive", label: "Preventive behaviour", hint: "Checks before acting, stops unsafe work." },
      { id: "safety.participation", label: "Safety participation", hint: "SOR, toolbox talks, safety walks." },
    ],
  },
];

export const RATING_SCALE = [
  { value: 1, label: "Unsatisfactory", tone: "bad" as const },
  { value: 2, label: "Needs improvement", tone: "warn" as const },
  { value: 3, label: "Meets expectations", tone: "neutral" as const },
  { value: 4, label: "Very good", tone: "ok" as const },
  { value: 5, label: "Excellent", tone: "ok" as const },
];

export const ALL_CRITERIA = RATING_CATEGORIES.flatMap((c) => c.criteria);
