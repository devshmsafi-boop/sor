import React from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { cn, initials as toInitials, avatarTone, type Tone, TONE_STYLES } from "../../utils/format";

/* ------------------------------- Button ------------------------------- */
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type ButtonSize = "sm" | "md" | "icon";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-white shadow-[0_1px_2px_rgba(23,43,77,0.18)] hover:bg-[color-mix(in_srgb,var(--blue)_88%,black)] active:translate-y-px",
  secondary:
    "bg-surface text-ink border border-line hover:bg-surface2 hover:border-linestrong active:translate-y-px",
  ghost: "text-ink2 hover:bg-[color-mix(in_srgb,var(--ink-2)_9%,transparent)] hover:text-ink",
  danger: "bg-bad text-white hover:bg-[color-mix(in_srgb,var(--red)_88%,black)]",
  subtle: "bg-brandsoft text-brand hover:bg-[color-mix(in_srgb,var(--blue)_16%,transparent)]",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-[12.5px] gap-1.5 rounded-lg",
  md: "h-9.5 px-3.5 text-[13px] gap-2 rounded-[10px]",
  icon: "h-9 w-9 rounded-[10px] justify-center",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium transition-all duration-150 select-none",
        "disabled:pointer-events-none disabled:opacity-45",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ------------------------------- Badge -------------------------------- */
export function Badge({
  tone = "neutral",
  children,
  dot,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}) {
  const s = TONE_STYLES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium leading-4 whitespace-nowrap ring-1 ring-inset",
        s.text,
        s.bg,
        s.ring,
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />}
      {children}
    </span>
  );
}

/* -------------------------------- Card -------------------------------- */
export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("card", className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-4 pt-4 pb-3 sm:px-5", className)}>
      <div className="min-w-0">
        <h3 className="text-[13.5px] font-semibold text-ink">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[12px] leading-4 text-ink2">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ------------------------------- Inputs ------------------------------- */
export function Input({
  className,
  icon,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { icon?: React.ReactNode }) {
  return (
    <div className="relative">
      {icon && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink3">{icon}</span>}
      <input
        className={cn(
          "h-9 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[13px] text-ink placeholder:text-ink3",
          "transition-colors hover:border-linestrong focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15",
          icon && "pl-8",
          className
        )}
        {...props}
      />
    </div>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] leading-5 text-ink placeholder:text-ink3",
        "transition-colors hover:border-linestrong focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-9 w-full appearance-none rounded-[10px] border border-line bg-surface pl-2.5 pr-8 text-[13px] font-medium text-ink",
          "transition-colors hover:border-linestrong focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink3" />
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink3" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-[10px] border border-line bg-surface pl-8 pr-7 text-[13px] text-ink placeholder:text-ink3 transition-colors hover:border-linestrong focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded text-ink3 hover:text-ink"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
  required,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[12px] font-medium text-ink">
        {label}
        {required && <span className="text-bad">*</span>}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-[11.5px] text-bad">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-[11.5px] leading-4 text-ink3">{hint}</span>
      )}
    </label>
  );
}

/* ------------------------------- Avatar ------------------------------- */
export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = {
    xs: "h-6 w-6 text-[10px]",
    sm: "h-7.5 w-7.5 text-[11px]",
    md: "h-9 w-9 text-[12px]",
    lg: "h-12 w-12 text-[15px]",
    xl: "h-16 w-16 text-[20px]",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-inset ring-black/[0.04]",
        avatarTone(name),
        sizes[size],
        className
      )}
      title={name}
    >
      {toInitials(name)}
    </span>
  );
}

/* ------------------------------ Progress ------------------------------ */
export function Progress({
  value,
  tone = "brand",
  className,
  height = "h-1.5",
}: {
  value: number;
  tone?: Tone;
  className?: string;
  height?: string;
}) {
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink-2)_12%,transparent)]", height, className)}>
      <div
        className={cn("h-full rounded-full transition-all duration-500", TONE_STYLES[tone].dot)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

/* ------------------------------ Tooltip ------------------------------- */
export function Tooltip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="group/tt relative inline-flex">
      {children}
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-navy px-2 py-1 text-[11px] font-medium text-white shadow-lg group-hover/tt:block">
        {label}
      </span>
    </span>
  );
}

/* ---------------------------- Empty / Skeleton ------------------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon && <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-surface2 text-ink3">{icon}</div>}
      <p className="text-[13.5px] font-semibold text-ink">{title}</p>
      {description && <p className="max-w-sm text-[12.5px] leading-5 text-ink2">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-[color-mix(in_srgb,var(--ink-2)_12%,transparent)]", className)} />;
}

/* ---------------------------- Segmented tabs -------------------------- */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-0.5 rounded-[10px] border border-line bg-surface2 p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-[8px] font-medium transition-all duration-150",
            size === "sm" ? "px-2 py-1 text-[11.5px]" : "px-2.5 py-1.5 text-[12.5px]",
            value === o.value
              ? "bg-surface text-ink shadow-[0_1px_2px_rgba(23,43,77,0.08)] ring-1 ring-line"
              : "text-ink2 hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Switch -------------------------------- */
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-brand" : "bg-[color-mix(in_srgb,var(--ink-2)_28%,transparent)]"
      )}
    >
      <span
        className={cn(
          "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[19px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}
