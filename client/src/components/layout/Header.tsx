import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Command,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  UserCircle2,
  X,
  CalendarDays,
} from "lucide-react";
import { useApp } from "../../hooks/useApp";
import { pageMeta } from "../../config/navigation";
import { cn, avatarTone, formatDate, formatDateTime, initials, PERIOD_LABELS, periodCaption, relativeTime } from "../../utils/format";
import { Button, Select } from "../ui/primitives";
import type { PeriodKey } from "../../types";

export function Header({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { user, org, filters, setFilters, theme, toggleTheme, notifications, unreadCount, markAllRead, setMobileNavOpen, pushToast } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const meta = pageMeta(pathname);

  const [notifOpen, setNotifOpen] = React.useState(false);
  const [userOpen, setUserOpen] = React.useState(false);
  const [periodOpen, setPeriodOpen] = React.useState(false);
  const [customFrom, setCustomFrom] = React.useState("");
  const [customTo, setCustomTo] = React.useState("");

  const actionRoute: Record<string, string> = {
    "New assessment": "/admin/behavioral?new=1",
    "New observation": "/admin/hse?new=1",
    "New action": "/admin/actions?new=1",
    "Schedule session": "/admin/training?new=1",
  };

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-line bg-surface/85 px-3 backdrop-blur-md sm:px-5">
      <button
        onClick={() => setMobileNavOpen(true)}
        className="-ml-1 rounded-lg p-1.5 text-ink2 transition-colors hover:bg-surface2 hover:text-ink lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Breadcrumb */}
      <nav className="flex min-w-0 items-center gap-1 text-[11.5px] text-ink3" aria-label="Breadcrumb">
        {org.name && <span className="hidden sm:inline">{org.name}</span>}
        {meta.breadcrumb.map((b, i) => (
          <React.Fragment key={b}>
            <ChevronRight className="hidden h-3 w-3 sm:block" />
            <span className={cn("truncate", i === meta.breadcrumb.length - 1 ? "font-medium text-ink" : "hidden sm:inline")}>{b}</span>
          </React.Fragment>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        {/* Period selector */}
        <div className="relative">
          <button
            onClick={() => setPeriodOpen((v) => !v)}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2 text-[12px] font-medium text-ink transition-colors hover:border-linestrong"
          >
            <CalendarDays className="h-3.5 w-3.5 text-ink3" />
            <span className="hidden sm:inline">{filters.period === "custom" ? "Custom range" : PERIOD_LABELS[filters.period]}</span>
            <ChevronDown className="h-3 w-3 text-ink3" />
          </button>
          {periodOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setPeriodOpen(false)} />
              <div className="absolute right-0 z-50 mt-1.5 w-64 rounded-xl border border-line bg-surface p-2 shadow-[var(--shadow-lg)] animate-[rise_0.16s_ease-out]">
                <p className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-ink3">Reporting period</p>
                {(Object.keys(PERIOD_LABELS) as PeriodKey[]).filter((k) => k !== "custom").map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      setFilters({ period: k });
                      setPeriodOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12.5px] transition-colors hover:bg-surface2",
                      filters.period === k ? "text-brand" : "text-ink"
                    )}
                  >
                    <span>{PERIOD_LABELS[k]}</span>
                    <span className="text-[10.5px] text-ink3">{periodCaption(k)}</span>
                    {filters.period === k && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
                <div className="mt-1.5 border-t border-line pt-2">
                  <p className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wide text-ink3">Custom range</p>
                  <div className="flex items-center gap-1.5 px-1">
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="h-7 w-full rounded-md border border-line bg-surface px-1.5 text-[11px] text-ink"
                    />
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="h-7 w-full rounded-md border border-line bg-surface px-1.5 text-[11px] text-ink"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    className="mt-1.5 w-full"
                    disabled={!customFrom || !customTo}
                    onClick={() => {
                      setFilters({ period: "custom" });
                      setPeriodOpen(false);
                      pushToast({
                        title: "Custom period applied",
                        description: `${formatDate(customFrom)} → ${formatDate(customTo)}`,
                        tone: "info",
                      });
                    }}
                  >
                    Apply range
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Search */}
        <button
          onClick={onOpenSearch}
          className="flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-2 text-[12px] text-ink3 transition-colors hover:border-linestrong hover:text-ink"
          aria-label="Search"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search…</span>
          <kbd className="hidden items-center gap-0.5 rounded border border-line bg-surface2 px-1 py-px text-[10px] font-medium text-ink3 md:flex">
            <Command className="h-2.5 w-2.5" />K
          </kbd>
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink2 transition-colors hover:border-linestrong hover:text-ink"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[9.5px] font-semibold text-white">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 z-50 mt-1.5 w-[320px] rounded-xl border border-line bg-surface shadow-[var(--shadow-lg)] animate-[rise_0.16s_ease-out] sm:w-[360px]">
                <div className="flex items-center justify-between border-b border-line px-3 py-2">
                  <p className="text-[12.5px] font-semibold text-ink">Notifications</p>
                  <button onClick={markAllRead} className="text-[11px] font-medium text-brand hover:underline">
                    Mark all as read
                  </button>
                </div>
                <div className="scroll-thin max-h-[330px] overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        if (n.link) navigate(n.link);
                        setNotifOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-start gap-2.5 border-b border-line/70 px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-surface2",
                        !n.read && "bg-[color-mix(in_srgb,var(--blue)_4%,transparent)]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                          n.kind === "alert" ? "bg-bad" : n.kind === "success" ? "bg-ok" : "bg-brand"
                        )}
                      />
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium leading-4 text-ink">{n.title}</p>
                        <p className="mt-0.5 text-[11.5px] leading-4 text-ink2">{n.body}</p>
                        <p className="mt-1 text-[10.5px] text-ink3">{relativeTime(n.at)}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Contextual quick action */}
        {meta.actionLabel && actionRoute[meta.actionLabel] && (
          <Button size="sm" variant="primary" className="hidden h-8 sm:inline-flex" onClick={() => navigate(actionRoute[meta.actionLabel as string])}>
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{meta.actionLabel}</span>
          </Button>
        )}

        {/* User menu */}
        <div className="relative">
          <button onClick={() => setUserOpen((v) => !v)} className="flex items-center gap-1.5 rounded-lg p-0.5 transition-colors hover:bg-surface2">
            <span className={cn("flex h-7.5 w-7.5 items-center justify-center rounded-full text-[11px] font-semibold", avatarTone(user.name))}>
              {initials(user.name)}
            </span>
            <ChevronDown className="hidden h-3 w-3 text-ink3 sm:block" />
          </button>
          {userOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setUserOpen(false)} />
              <div className="absolute right-0 z-50 mt-1.5 w-56 rounded-xl border border-line bg-surface py-1.5 shadow-[var(--shadow-lg)] animate-[rise_0.16s_ease-out]">
                <div className="border-b border-line px-3 pb-2">
                  <p className="text-[12.5px] font-semibold text-ink">{user.name}</p>
                  <p className="text-[11px] text-ink2">{user.email}</p>
                </div>
                <button
                  onClick={() => {
                    navigate("/admin/settings");
                    setUserOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-ink hover:bg-surface2"
                >
                  <UserCircle2 className="h-4 w-4 text-ink3" /> My profile
                </button>
                <button
                  onClick={() => {
                    navigate("/admin/settings");
                    setUserOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-ink hover:bg-surface2"
                >
                  <Settings className="h-4 w-4 text-ink3" /> Settings
                </button>
                <button onClick={toggleTheme} className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-ink hover:bg-surface2">
                  {theme === "dark" ? <Sun className="h-4 w-4 text-ink3" /> : <Moon className="h-4 w-4 text-ink3" />}
                  {theme === "dark" ? "Light theme" : "Dark theme"}
                </button>
                <div className="my-1 border-t border-line" />
                <button
                  onClick={() => {
                    pushToast({ title: "Sign-out unavailable", description: "Authentication is handled by the existing ecosystem, not by SOR-AB.", tone: "info" });
                    setUserOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-bad hover:bg-badsoft"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
