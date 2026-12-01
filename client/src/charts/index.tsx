import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Pie,
  PieChart,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "../hooks/useApp";
import { cn, scoreTone, TONE_STYLES } from "../utils/format";

const LIGHT = {
  green: "#128b5c",
  lime: "#93bf3d",
  amber: "#e8b52c",
  red: "#d2544e",
  blue: "#12a594",
  navy: "#0a3b2b",
  ink2: "#64756c",
  ink3: "#94a29b",
  line: "#e4ebe5",
  grid: "#edf3ee",
  surface: "#ffffff",
  ink: "#14201a",
};
const DARK = {
  green: "#45c48f",
  lime: "#b6d867",
  amber: "#e9be55",
  red: "#e06b62",
  blue: "#3fc4ad",
  navy: "#dcf0e4",
  ink2: "#9db0a6",
  ink3: "#77897f",
  line: "#1e3129",
  grid: "#17281f",
  surface: "#111d18",
  ink: "#e9f1ec",
};

/** État vide partagé : aucune donnée → aucun tracé, aucun chiffre inventé. */
export function ChartEmpty({ height = 200, label = "No data available" }: { height?: number; label?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-center"
      style={{ height }}
    >
      <span className="text-[12px] font-medium text-ink3">{label}</span>
      <span className="text-[10.5px] text-ink3">The database returned no records for this period.</span>
    </div>
  );
}

export function useChartTheme() {
  const { theme } = useApp();
  return theme === "dark" ? DARK : LIGHT;
}

function ChartTooltip({ active, payload, label, unit = "" }: any) {
  const c = useChartTheme();
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-lg border px-2.5 py-2 text-[11.5px] shadow-lg"
      style={{ background: c.surface, borderColor: c.line, color: c.ink }}
    >
      <p className="mb-1 font-semibold">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5" style={{ color: c.ink2 }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color || p.fill }} />
            {p.name}
          </span>
          <span className="num font-semibold">
            {typeof p.value === "number" ? p.value.toFixed(1) : p.value}
            {unit}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------- Multi-series trend ------------------------- */
export function PerformanceTrendChart({
  data,
  series,
  height = 260,
  yDomain = [60, 100],
  unit = "",
}: {
  data: Record<string, any>[];
  series: { key: string; label: string; color: keyof ReturnType<typeof useChartTheme> }[];
  height?: number;
  yDomain?: [number, number];
  unit?: string;
}) {
  const c = useChartTheme();
  const [hidden, setHidden] = React.useState<string[]>([]);
  if (!data || data.length === 0) return <ChartEmpty height={height} />;
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: c.line }} tick={{ fill: c.ink2, fontSize: 11 }} dy={4} />
            <YAxis
              domain={yDomain}
              tickLine={false}
              axisLine={false}
              tick={{ fill: c.ink3, fontSize: 11 }}
              width={44}
              tickFormatter={(v) => `${v}`}
            />
            <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ stroke: c.line }} />
            {series
              .filter((s) => !hidden.includes(s.key))
              .map((s) => (
                <Line
                  animationDuration={650}
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={c[s.color]}
                  strokeWidth={s.key === "overall" ? 2.6 : 1.9}
                  dot={{ r: 2.5, fill: c.surface, stroke: c[s.color], strokeWidth: 2 }}
                  activeDot={{ r: 4, strokeWidth: 0, fill: c[s.color] }}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1">
        {series.map((s) => {
          const off = hidden.includes(s.key);
          return (
            <button
              key={s.key}
              onClick={() => setHidden((p) => (off ? p.filter((k) => k !== s.key) : [...p, s.key]))}
              className={cn(
                "flex items-center gap-1.5 text-[11.5px] transition-opacity",
                off ? "opacity-40" : "opacity-100"
              )}
            >
              <span className="h-1.5 w-3 rounded-full" style={{ background: c[s.color] }} />
              <span className="text-ink2">{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* --------------------------- Area trend ------------------------------ */
export function AreaTrendChart({
  data,
  dataKey = "value",
  color = "blue",
  height = 160,
}: {
  data: Record<string, any>[];
  dataKey?: string;
  color?: keyof ReturnType<typeof useChartTheme>;
  height?: number;
}) {
  const c = useChartTheme();
  if (!data || data.length === 0) return <ChartEmpty height={height} />;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 4, left: -28, bottom: 0 }}>
          <defs>
            <linearGradient id={`area-${dataKey}-${color}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c[color]} stopOpacity={0.24} />
              <stop offset="100%" stopColor={c[color]} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.ink3, fontSize: 10.5 }} dy={3} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: c.ink3, fontSize: 10.5 }} width={36} domain={["auto", "auto"]} />
          <Tooltip content={<ChartTooltip />} />
          <Area
            animationDuration={650}
            type="monotone"
            dataKey={dataKey}
            stroke={c[color]}
            strokeWidth={1.8}
            fill={`url(#area-${dataKey}-${color})`}
            dot={false}
            activeDot={{ r: 3.5, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------ Horizontal team bars ----------------------- */
export function TeamComparisonChart({
  data,
  height = 240,
  max = 100,
  onClick,
}: {
  data: { name: string; value: number }[];
  height?: number;
  max?: number;
  onClick?: (name: string) => void;
}) {
  const c = useChartTheme();
  if (!data || data.length === 0) return <ChartEmpty height={height} />;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 34, left: 0, bottom: 0 }} barCategoryGap={10}>
          <CartesianGrid stroke={c.grid} horizontal={false} />
          <XAxis type="number" domain={[0, max]} hide />
          <YAxis
            type="category"
            dataKey="name"
            tickLine={false}
            axisLine={false}
            width={64}
            tick={{ fill: c.ink2, fontSize: 11.5, fontWeight: 500 }}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: c.grid, opacity: 0.5 }} />
          <Bar dataKey="value" name="Score" animationDuration={650} radius={[0, 4, 4, 0]} barSize={12} onClick={(d: any) => onClick?.(d.name)}>
            {data.map((d) => (
              <Cell key={d.name} fill={c[scoreTone(d.value) === "ok" ? "green" : scoreTone(d.value) === "brand" ? "blue" : scoreTone(d.value) === "warn" ? "amber" : "red"]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------- Donut -------------------------------- */
export function DonutChart({
  data,
  height = 210,
  centerLabel,
  centerValue,
  colors,
}: {
  data: { name: string; value: number }[];
  height?: number;
  centerLabel?: string;
  centerValue?: string;
  colors?: string[];
}) {
  const c = useChartTheme();
  const palette = colors ?? [c.green, c.amber, c.navy, c.lime, c.red];
  const total = data.reduce((a, d) => a + d.value, 0);
  if (!data || data.length === 0 || total === 0) return <ChartEmpty height={height} />;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              animationDuration={650}
              nameKey="name"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={1.5}
              stroke={c.surface}
              strokeWidth={1.5}
            >
              {data.map((d, i) => (
                <Cell key={d.name} fill={palette[i % palette.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[20px] font-semibold leading-none text-ink num">{centerValue ?? total}</span>
          <span className="mt-1 text-[10.5px] uppercase tracking-wide text-ink3">{centerLabel ?? "total"}</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-1">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center justify-between gap-2 text-[11.5px]">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: palette[i % palette.length] }} />
              <span className="truncate text-ink2">{d.name}</span>
            </span>
            <span className="shrink-0 num font-semibold text-ink">
              {d.value}
              <span className="ml-1 text-ink3">{total ? Math.round((d.value / total) * 100) : 0}%</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- Radar -------------------------------- */
export function SkillsRadar({
  data,
  height = 240,
  comparison,
  comparisonLabel,
  color = "blue",
}: {
  data: { skill: string; value: number }[];
  height?: number;
  comparison?: { skill: string; value: number }[];
  comparisonLabel?: string;
  color?: keyof ReturnType<typeof useChartTheme>;
}) {
  const c = useChartTheme();
  if (!data || data.length === 0) return <ChartEmpty height={height} />;
  const merged = data.map((d) => ({
    skill: d.skill,
    value: d.value,
    ...(comparison ? { reference: comparison.find((x) => x.skill === d.skill)?.value ?? 0 } : {}),
  }));
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={merged} outerRadius="72%">
          <PolarGrid stroke={c.grid} />
          <PolarAngleAxis dataKey="skill" tick={{ fill: c.ink2, fontSize: 10.5 }} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          {comparison && <Radar name={comparisonLabel ?? "Team average"} dataKey="reference" stroke={c.ink3} fill={c.ink3} fillOpacity={0.1} strokeDasharray="3 3" />}
          <Radar name="Employee" dataKey="value" stroke={c[color]} fill={c[color]} fillOpacity={0.18} strokeWidth={1.8} />
          <Tooltip content={<ChartTooltip />} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* --------------------------- Stacked bars ----------------------------- */
export function StackedBarChart({
  data,
  series,
  height = 220,
  unit = "",
}: {
  data: Record<string, any>[];
  series: { key: string; label: string; color: keyof ReturnType<typeof useChartTheme> }[];
  height?: number;
  unit?: string;
}) {
  const c = useChartTheme();
  if (!data || data.length === 0) return <ChartEmpty height={height} />;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barCategoryGap={18}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: c.line }} tick={{ fill: c.ink2, fontSize: 11 }} dy={4} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: c.ink3, fontSize: 11 }} width={40} />
          <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: c.grid, opacity: 0.5 }} />
          <Legend
            verticalAlign="bottom"
            height={24}
            iconType="circle"
            iconSize={7}
            formatter={(v) => <span style={{ color: c.ink2, fontSize: 11.5 }}>{v}</span>}
          />
          {series.map((s) => (
            <Bar key={s.key} animationDuration={650} dataKey={s.key} name={s.label} stackId="a" fill={c[s.color]} radius={[0, 0, 0, 0]} barSize={26} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------ Heatmap ------------------------------- */
export function PerformanceHeatmap({
  rows,
  columns,
  values,
  onCellClick,
}: {
  rows: { id: string; label: string }[];
  columns: { key: string; label: string }[];
  values: Record<string, Record<string, number>>;
  onCellClick?: (rowId: string, colKey: string) => void;
}) {
  if (!rows || rows.length === 0) return <ChartEmpty height={180} />;
  const colorFor = (v: number) => {
    const tone = scoreTone(v);
    const hex = TONE_STYLES[tone].hex;
    return { background: `color-mix(in srgb, ${hex} ${Math.max(12, Math.min(85, (v - 50) * 1.9))}%, transparent)`, color: v >= 78 ? "#fff" : "var(--ink)" };
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-separate border-spacing-1">
        <thead>
          <tr>
            <th className="w-24 px-1 pb-1 text-left text-[10.5px] font-semibold uppercase tracking-wide text-ink3">Team</th>
            {columns.map((c) => (
              <th key={c.key} className="px-1 pb-1 text-center text-[10.5px] font-semibold uppercase tracking-wide text-ink3">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-1 text-[11.5px] font-medium text-ink">{r.label}</td>
              {columns.map((c) => {
                const v = values[r.id]?.[c.key] ?? 0;
                return (
                  <td key={c.key}>
                    <button
                      onClick={() => onCellClick?.(r.id, c.key)}
                      className="h-9 w-full rounded-md text-[11.5px] font-semibold num transition-transform hover:scale-[1.04]"
                      style={colorFor(v)}
                      title={`${r.label} · ${c.label}: ${v.toFixed(1)}`}
                    >
                      {v.toFixed(0)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------ Gauge --------------------------------- */
export function ScoreGauge({
  score,
  size = 168,
  label = "Overall score",
  sublabel,
}: {
  score: number;
  size?: number;
  label?: string;
  sublabel?: string;
}) {
  const tone = scoreTone(score);
  const hex = TONE_STYLES[tone].hex;
  const r = size / 2 - 12;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;

  return (
    <div className="relative flex flex-col items-center" style={{ width: size }}>
      <svg width={size} height={size * 0.62} viewBox={`0 0 ${size} ${size * 0.62}`}>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="color-mix(in srgb, var(--ink-2) 14%, transparent)"
          strokeWidth={11}
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={hex}
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={`${circumference * pct} ${circumference}`}
          style={{ transition: "stroke-dasharray 0.8s cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div className="absolute inset-x-0 top-[38%] flex flex-col items-center">
        <span className="text-[30px] font-semibold leading-none tracking-tight text-ink num">{score.toFixed(1)}</span>
        <span className="mt-1 text-[11px] font-medium text-ink3">/ 100</span>
      </div>
      <p className="mt-1 text-[11.5px] font-medium text-ink2">{label}</p>
      {sublabel && <p className="text-[11px] text-ink3">{sublabel}</p>}
    </div>
  );
}
