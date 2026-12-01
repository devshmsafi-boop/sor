import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ClipboardCheck, ListChecks, Search, ShieldCheck, Users } from "lucide-react";
import { useApp } from "../../hooks/useApp";
import { ALL_NAV } from "../../config/navigation";
import { cn, formatDate } from "../../utils/format";
import { Avatar } from "../ui/primitives";

interface Result {
  id: string;
  group: string;
  label: string;
  hint: string;
  path: string;
  icon?: React.ReactNode;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { employees, sors, actions, teams } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const results = React.useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    const pageResults: Result[] = ALL_NAV.filter((n) => !q || n.label.toLowerCase().includes(q)).map((n) => ({
      id: `nav-${n.path}`,
      group: "Navigation",
      label: n.label,
      hint: n.path,
      path: n.path,
      icon: <n.icon className="h-3.5 w-3.5" />,
    }));

    const empResults: Result[] = employees
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.badge.toLowerCase().includes(q) || e.jobTitle.toLowerCase().includes(q))
      .slice(0, q ? 6 : 4)
      .map((e) => ({
        id: e.id,
        group: "Employees",
        label: e.name,
        hint: `${e.badge} · ${e.jobTitle}`,
        path: `/admin/performance/employees/${e.id}`,
        icon: <Avatar name={e.name} size="xs" />,
      }));

    const teamResults: Result[] = teams
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.department.toLowerCase().includes(q))
      .slice(0, q ? 4 : 2)
      .map((t) => ({
        id: t.id,
        group: "Teams",
        label: `${t.name} team`,
        hint: `${t.department} · ${t.zone}`,
        path: `/admin/teams/${t.id}`,
        icon: <Users className="h-3.5 w-3.5" />,
      }));

    const sorResults: Result[] = sors
      .filter((s) => q && (s.ref.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)))
      .slice(0, 5)
      .map((s) => ({
        id: s.id,
        group: "Safety observations",
        label: s.ref,
        hint: `${s.category} · ${formatDate(s.date)}`,
        path: `/admin/hse?focus=${s.id}`,
        icon: <ShieldCheck className="h-3.5 w-3.5" />,
      }));

    const actionResults: Result[] = actions
      .filter((a) => q && (a.ref.toLowerCase().includes(q) || a.title.toLowerCase().includes(q)))
      .slice(0, 5)
      .map((a) => ({
        id: a.id,
        group: "Action plans",
        label: a.title,
        hint: `${a.ref} · ${a.status}`,
        path: `/admin/actions?focus=${a.id}`,
        icon: <ListChecks className="h-3.5 w-3.5" />,
      }));

    if (!q) return [...pageResults, ...empResults, ...teamResults];
    return [...empResults, ...teamResults, ...sorResults, ...actionResults, ...pageResults];
  }, [query, employees, sors, actions, teams]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, Result[]>();
    results.forEach((r) => {
      map.set(r.group, [...(map.get(r.group) ?? []), r]);
    });
    return [...map.entries()];
  }, [results]);

  const flat = grouped.flatMap(([, items]) => items);

  React.useEffect(() => setActive(0), [query]);

  if (!open) return null;

  const go = (r: Result) => {
    navigate(r.path);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[10vh]">
      <div className="absolute inset-0 bg-[#05100c]/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-lg)] animate-[rise_0.18s_ease-out]">
        <div className="flex items-center gap-2 border-b border-line px-3.5">
          <Search className="h-4 w-4 text-ink3" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(flat.length - 1, a + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              }
              if (e.key === "Enter" && flat[active]) go(flat[active]);
              if (e.key === "Escape") onClose();
            }}
            placeholder="Search employees, teams, observations, actions, pages…"
            className="h-11 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink3 focus:outline-none"
          />
          <kbd className="rounded border border-line bg-surface2 px-1.5 py-0.5 text-[10px] text-ink3">ESC</kbd>
        </div>
        <div className="scroll-thin max-h-[52vh] overflow-y-auto py-1.5">
          {grouped.length === 0 && <p className="px-4 py-8 text-center text-[12.5px] text-ink2">No result for “{query}”.</p>}
          {grouped.map(([group, items]) => (
            <div key={group} className="mb-1">
              <p className="px-3.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-ink3">{group}</p>
              {items.map((r) => {
                const idx = flat.indexOf(r);
                return (
                  <button
                    key={r.id}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => go(r)}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition-colors",
                      active === idx ? "bg-brandsoft text-ink" : "text-ink hover:bg-surface2"
                    )}
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded text-ink2">{r.icon ?? <ClipboardCheck className="h-3.5 w-3.5" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium">{r.label}</span>
                      <span className="block truncate text-[11px] text-ink3">{r.hint}</span>
                    </span>
                    {active === idx && <ArrowRight className="h-3.5 w-3.5 text-brand" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-line bg-surface2 px-3.5 py-1.5 text-[10.5px] text-ink3">
          <span>↑↓ to navigate · ↵ to open</span>
          <span>{flat.length} results</span>
        </div>
      </div>
    </div>
  );
}
