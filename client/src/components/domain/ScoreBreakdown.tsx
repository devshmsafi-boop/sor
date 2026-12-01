import type { ScoreSet, ScoreWeights } from "../../types";
import { cn, scoreTone, TONE_STYLES } from "../../utils/format";

const LABELS: { key: keyof ScoreSet; label: string }[] = [
  { key: "productivity", label: "Productivity" },
  { key: "quality", label: "Quality" },
  { key: "behavior", label: "Behaviour" },
  { key: "hse", label: "HSE" },
  { key: "teamwork", label: "Teamwork" },
];

export function ScoreBreakdown({
  scores,
  weights,
  showContribution = true,
  className,
}: {
  scores: ScoreSet;
  weights: ScoreWeights;
  showContribution?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {LABELS.map(({ key, label }) => {
        const value = scores[key];
        const tone = scoreTone(value);
        const contribution = (value * weights[key]) / 100;
        return (
          <div key={key}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
                {label}
                <span className="rounded bg-surface2 px-1 py-px text-[10px] font-semibold text-ink3 num">{weights[key]}%</span>
              </span>
              <span className="flex items-baseline gap-1.5">
                {showContribution && (
                  <span className="text-[10.5px] text-ink3 num">+{contribution.toFixed(1)} pts</span>
                )}
                <span className={cn("text-[12.5px] font-semibold num", TONE_STYLES[tone].text)}>{value.toFixed(1)}</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink-2)_11%,transparent)]">
              <div
                className={cn("h-full rounded-full transition-all duration-700", TONE_STYLES[tone].dot)}
                style={{ width: `${Math.min(100, value)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WeightSumBadge({ weights }: { weights: Record<string, number> | ScoreWeights }) {
  const total = Object.values(weights as Record<string, number>).reduce((a, b) => a + b, 0);
  const ok = total === 100;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold num ring-1 ring-inset",
        ok ? "bg-oksoft text-ok ring-ok/25" : "bg-badsoft text-bad ring-bad/25"
      )}
    >
      Total {total}%{ok ? " ✓" : " — must equal 100%"}
    </span>
  );
}
