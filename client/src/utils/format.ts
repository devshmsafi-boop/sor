import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { PeriodKey } from "../types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));

export const avg = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

export const round1 = (v: number) => Math.round(v * 10) / 10;

export const fmt1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "—");

export const fmtPct = (v: number, digits = 1) => `${v.toFixed(digits)}%`;

export type Tone = "ok" | "warn" | "bad" | "neutral" | "brand";

export function scoreTone(score: number): Tone {
  if (score >= 85) return "ok";
  if (score >= 75) return "brand";
  if (score >= 60) return "warn";
  return "bad";
}

export const TONE_STYLES: Record<Tone, { text: string; bg: string; ring: string; dot: string; hex: string }> = {
  ok: { text: "text-ok", bg: "bg-oksoft", ring: "ring-ok/25", dot: "bg-ok", hex: "var(--green)" },
  warn: { text: "text-warn", bg: "bg-warnsoft", ring: "ring-warn/25", dot: "bg-warn", hex: "var(--amber)" },
  bad: { text: "text-bad", bg: "bg-badsoft", ring: "ring-bad/25", dot: "bg-bad", hex: "var(--red)" },
  brand: { text: "text-brand", bg: "bg-brandsoft", ring: "ring-brand/25", dot: "bg-brand", hex: "var(--blue)" },
  neutral: { text: "text-ink2", bg: "bg-[color-mix(in_srgb,var(--ink-2)_10%,transparent)]", ring: "ring-line", dot: "bg-ink3", hex: "var(--ink-3)" },
};

export function trendTone(trend: number): Tone {
  if (trend > 0.4) return "ok";
  if (trend < -0.4) return "bad";
  return "neutral";
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

const AVATAR_TONES = [
  "bg-[#e4f3ea] text-[#116b45]",
  "bg-[#fcf3dc] text-[#96690f]",
  "bg-[#e9f0e2] text-[#4d6b3a]",
  "bg-[#fdeee0] text-[#95601f]",
  "bg-[#eef2ef] text-[#4a5f55]",
  "bg-[#e2f2ec] text-[#1b6e63]",
];

export function avatarTone(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 997;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

export function formatDate(value: string | Date | null | undefined, opts?: Intl.DateTimeFormatOptions) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length <= 10 ? `${value}T00:00:00` : value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", opts ?? { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string) {
  if (!value) return "—";
  const d = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function relativeTime(value: string) {
  const d = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  const diff = Date.now() - d.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return formatDate(d);
}

export function daysUntil(date: string) {
  const d = new Date(`${date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  "this-month": "This month",
  "last-month": "Last month",
  quarter: "This quarter",
  year: "This year",
  custom: "Custom",
};

export function periodCaption(period: PeriodKey) {
  const now = new Date();
  switch (period) {
    case "this-month":
      return now.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    case "last-month": {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 1);
      return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    }
    case "quarter":
      return `Q${Math.floor(now.getMonth() / 3) + 1} ${now.getFullYear()}`;
    case "year":
      return `FY ${now.getFullYear()}`;
    default:
      return "Custom range";
  }
}

export function csvEscape(value: string | number) {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map(csvEscape).join(",")).join("\n");
}

export function download(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function scoreHex(score: number) {
  return TONE_STYLES[scoreTone(score)].hex;
}

export function statusTone(status: string): Tone {
  const s = status.toLowerCase();
  if (["completed", "validated", "closed", "active", "positive"].includes(s)) return "ok";
  if (["in progress", "assigned", "action assigned", "pending verification", "pending validation", "in review", "training"].includes(s)) return "brand";
  if (["overdue", "critical", "needs improvement", "expired", "review"].includes(s)) return "bad";
  if (["new", "scheduled", "on-leave", "draft"].includes(s)) return "neutral";
  return "neutral";
}
