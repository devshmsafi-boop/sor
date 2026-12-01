import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useApp } from "../../hooks/useApp";
import { cn } from "../../utils/format";

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed left-1/2 top-[68px] z-[95] flex w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => {
        const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "error" ? AlertTriangle : Info;
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-line bg-surface p-3 shadow-[var(--shadow-lg)] animate-[rise_0.2s_ease-out]"
          >
            <Icon
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                t.tone === "success" ? "text-ok" : t.tone === "error" ? "text-bad" : "text-brand"
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-ink">{t.title}</p>
              {t.description && <p className="mt-0.5 text-[11.5px] leading-4 text-ink2">{t.description}</p>}
            </div>
            <button onClick={() => dismissToast(t.id)} className="rounded p-0.5 text-ink3 hover:text-ink" aria-label="Dismiss">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
