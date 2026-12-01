import { cn } from "../../utils/format";

export function Tabs({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { key: string; label: string; count?: number }[];
  value: string;
  onChange: (k: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("scroll-thin -mb-px flex gap-1 overflow-x-auto border-b border-line", className)}>
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cn(
              "relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[12.5px] font-medium transition-colors",
              active ? "text-ink" : "text-ink2 hover:text-ink"
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={cn(
                  "rounded px-1 py-px text-[10.5px] font-semibold num",
                  active ? "bg-brandsoft text-brand" : "bg-surface2 text-ink3"
                )}
              >
                {t.count}
              </span>
            )}
            <span
              className={cn(
                "absolute inset-x-2 -bottom-px h-[2px] rounded-full transition-all",
                active ? "bg-brand" : "bg-transparent"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
