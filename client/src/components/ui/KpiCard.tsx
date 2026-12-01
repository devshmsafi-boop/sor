import React from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Card } from "./primitives";
import { cn, scoreTone, TONE_STYLES, trendTone } from "../../utils/format";

function Sparkline({ data, color, invert }: { data: number[]; color: string; invert?: boolean }) {
  if (!data.length) return null;
  const w = 84;
  const h = 30;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1 || 1)) * (w - 2) + 1;
    const y = h - 3 - ((v - min) / range) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const id = React.useId();
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={invert ? 0.16 : 0.22} />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`1,${h} ${points.join(" ")} ${w - 1},${h}`} fill={`url(#${id})`} />
      <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={points[points.length - 1].split(",")[0]} cy={points[points.length - 1].split(",")[1]} r="2" fill={color} />
    </svg>
  );
}

export function KpiCard({
  label,
  value,
  unit,
  delta,
  deltaLabel = "vs last month",
  icon,
  trend,
  footer,
  onClick,
  className,
  invertDelta = false,
}: {
  label: string;
  value: string | number;
  unit?: string;
  delta?: number;
  deltaLabel?: string;
  icon: React.ReactNode;
  trend?: number[];
  footer?: React.ReactNode;
  onClick?: () => void;
  className?: string;
  invertDelta?: boolean;
}) {
  const numeric = typeof value === "number" ? value : parseFloat(String(value));
  const tone = Number.isFinite(numeric) ? scoreTone(numeric) : "brand";
  const effective = delta === undefined ? 0 : invertDelta ? -delta : delta;
  const dTone = trendTone(effective);
  const dColor = dTone === "ok" ? "text-ok" : dTone === "bad" ? "text-bad" : "text-ink3";
  const DIcon = delta === undefined ? null : delta > 0.4 ? ArrowUpRight : delta < -0.4 ? ArrowDownRight : ArrowRight;

  return (
    <Card
      onClick={onClick}
      className={cn(
        "@container group relative flex flex-col gap-3 p-4 transition-all duration-200",
        onClick && "cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_6px_20px_-10px_rgba(23,43,77,0.28)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brandsoft text-brand ring-1 ring-inset ring-[color-mix(in_srgb,var(--blue)_13%,transparent)] transition-colors group-hover:bg-accentsoft group-hover:text-[color-mix(in_srgb,var(--amber)_75%,black)]">
            {icon}
          </span>
          <span className="text-[12px] font-medium leading-tight text-ink2">{label}</span>
        </div>
        {trend && trend.length > 1 && (
          <span className="hidden shrink-0 @min-[186px]:block">
            <Sparkline data={trend} color={TONE_STYLES[tone].hex} invert={invertDelta} />
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-1">
          <span className="text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink num">{value}</span>
          {unit && <span className="text-[12.5px] font-medium text-ink3">{unit}</span>}
        </div>
        {delta !== undefined && DIcon && (
          <span className={cn("mb-0.5 inline-flex items-center gap-0.5 text-[11.5px] font-semibold num", dColor)}>
            <DIcon className="h-3.5 w-3.5" strokeWidth={2.4} />
            {Math.abs(delta).toFixed(1)}%
          </span>
        )}
      </div>

      {(deltaLabel || footer) && (
        <div className="flex min-h-[16px] items-center justify-between gap-2">
          {footer ? (
            <div className="text-[11.5px] text-ink2">{footer}</div>
          ) : (
            <span className="text-[11.5px] text-ink3">{deltaLabel}</span>
          )}
        </div>
      )}
    </Card>
  );
}
