import { REFERENCE } from "../db/schema";

/**
 * Pondération du score global — identique à `public.employee_overall_score()`
 * de la migration de référence (30/25/20/15/10).
 */
export const DEFAULT_WEIGHTS = REFERENCE.scoreWeights;

export type ScoreSet = { productivity: number; quality: number; behavior: number; hse: number; teamwork: number };

export function weightedScore(scores: ScoreSet, weights = DEFAULT_WEIGHTS): number {
  const total = Object.values(weights).reduce((a, b) => a + b, 0) || 1;
  const sum = (Object.keys(weights) as (keyof typeof weights)[]).reduce(
    (acc, key) => acc + scores[key] * weights[key],
    0
  );
  return Math.round((sum / total) * 10) / 10;
}

export function scoreBand(score: number): "excellent" | "good" | "satisfactory" | "improvement" | "critical" {
  if (score >= 85) return "excellent";
  if (score >= 75) return "good";
  if (score >= 60) return "satisfactory";
  if (score >= 45) return "improvement";
  return "critical";
}
