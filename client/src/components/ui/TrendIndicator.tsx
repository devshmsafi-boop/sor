import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { cn, trendTone } from "../../utils/format";

export function TrendIndicator({
  value,
  suffix = "%",
  className,
  showLabel = true,
  invert = false,
}: {
  value: number;
  suffix?: string;
  className?: string;
  showLabel?: boolean;
  invert?: boolean;
}) {
  const effective = invert ? -value : value;
  const tone = trendTone(effective);
  const Icon = value > 0.4 ? ArrowUpRight : value < -0.4 ? ArrowDownRight : ArrowRight;
  const color = tone === "ok" ? "text-ok" : tone === "bad" ? "text-bad" : "text-ink3";
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[11.5px] font-semibold num", color, className)}>
      <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
      {showLabel && (
        <>
          {value > 0 ? "+" : ""}
          {value.toFixed(1)}
          {suffix}
        </>
      )}
    </span>
  );
}
