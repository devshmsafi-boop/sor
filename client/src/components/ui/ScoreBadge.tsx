import { cn, scoreTone, TONE_STYLES, type Tone } from "../../utils/format";

export function ScoreBadge({
  score,
  size = "md",
  showBar = false,
  suffix = "",
  className,
  tone,
}: {
  score: number;
  size?: "sm" | "md" | "lg";
  showBar?: boolean;
  suffix?: string;
  className?: string;
  tone?: Tone;
}) {
  const t = tone ?? scoreTone(score);
  const s = TONE_STYLES[t];
  if (showBar) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink-2)_12%,transparent)]">
          <div className={cn("h-full rounded-full", s.dot)} style={{ width: `${Math.min(100, score)}%` }} />
        </div>
        <span className={cn("text-[12.5px] font-semibold num", s.text)}>
          {score.toFixed(1)}
          {suffix}
        </span>
      </div>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md font-semibold num ring-1 ring-inset",
        s.text,
        s.bg,
        s.ring,
        size === "sm"
          ? "h-5 min-w-[38px] px-1.5 text-[11.5px]"
          : size === "md"
            ? "h-6 min-w-[46px] px-2 text-[12.5px]"
            : "h-8 min-w-[58px] px-2.5 text-[14px]",
        className
      )}
    >
      {score.toFixed(1)}
      {suffix}
    </span>
  );
}
