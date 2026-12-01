import { useNavigate } from "react-router-dom";
import { ClipboardCheck, GraduationCap, ListChecks, MessageSquareQuote, ShieldCheck } from "lucide-react";
import type { ActivityItem } from "../../types";
import { cn, relativeTime } from "../../utils/format";

const KIND_META = {
  assessment: { icon: ClipboardCheck, tone: "text-brand bg-brandsoft" },
  sor: { icon: ShieldCheck, tone: "text-warn bg-warnsoft" },
  action: { icon: ListChecks, tone: "text-ok bg-oksoft" },
  training: { icon: GraduationCap, tone: "text-[#a07d12] bg-[#fdf3d8]" },
  feedback: { icon: MessageSquareQuote, tone: "text-ink2 bg-surface2" },
} as const;

export function ActivityFeed({ items, limit = 8, dense }: { items: ActivityItem[]; limit?: number; dense?: boolean }) {
  const navigate = useNavigate();
  return (
    <ol className="relative">
      {items.slice(0, limit).map((a, i, arr) => {
        const meta = KIND_META[a.kind];
        const Icon = meta.icon;
        return (
          <li key={a.id} className="relative flex gap-2.5 pb-3 last:pb-0">
            {i < arr.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-16px)] w-px bg-line" />}
            <span className={cn("relative z-10 mt-0.5 flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-lg", meta.tone)}>
              <Icon className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[12.5px] font-medium leading-4 text-ink">{a.label}</p>
                <span className="shrink-0 whitespace-nowrap text-[10.5px] text-ink3">{relativeTime(a.at)}</span>
              </div>
              <p className={cn("text-[11.5px] leading-4 text-ink2", dense ? "truncate" : "")}>{a.detail}</p>
              <button
                onClick={() => a.link && navigate(a.link)}
                className="mt-0.5 text-[10.5px] font-medium text-ink3 transition-colors hover:text-brand"
              >
                {a.actor}
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
