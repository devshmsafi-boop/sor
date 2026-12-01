import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar, SidebarMobileFooter } from "./Sidebar";
import { Header } from "./Header";
import { CommandPalette } from "./CommandPalette";
import { Toasts } from "./Toasts";
import { useApp } from "../../hooks/useApp";
import { cn } from "../../utils/format";

/**
 * Bandeau d'état : indique explicitement que les données viennent de la base,
 * ou qu'elles sont indisponibles. Aucune donnée de démonstration n'est
 * affichée en cas d'erreur.
 */
function ConnectionBanner() {
  const { status, loadError, refresh, loadedAt, org } = useApp();
  if (status === "ready") {
    return (
      <div className="flex items-center gap-1.5 border-b border-line bg-surface2 px-4 py-1 text-[10.5px] text-ink3 sm:px-5">
        <span className="h-1.5 w-1.5 rounded-full bg-ok" />
        Database connected
        {loadedAt && <span className="text-ink3/80">· loaded {new Date(loadedAt).toLocaleString()}</span>}
        {org.site && <span className="text-ink3/80">· {org.site}</span>}
      </div>
    );
  }
  if (status === "loading") {
    return (
      <div className="flex items-center gap-1.5 border-b border-line bg-surface2 px-4 py-1 text-[10.5px] text-ink3 sm:px-5">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink3" />
        Loading data from the database…
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-bad/40 bg-bad/10 px-4 py-1.5 text-[10.5px] text-bad sm:px-5">
      <span className="font-semibold">Data unavailable</span>
      <span>{loadError?.userMessage ?? "Connexion à la base impossible."}</span>
      <span className="text-bad/80">Counters and lists remain empty (0 / []).</span>
      <button onClick={() => void refresh()} className="ml-auto rounded border border-bad/40 px-1.5 py-0.5 font-medium hover:bg-bad/10">
        Retry
      </button>
    </div>
  );
}

export function AppShell() {
  const { sidebarCollapsed, setSidebarCollapsed, mobileNavOpen, setMobileNavOpen, org } = useApp();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const { pathname } = useLocation();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    setMobileNavOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname, setMobileNavOpen]);

  return (
    <div className="flex min-h-screen bg-bg">
      {/* Desktop sidebar */}
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      </div>

      {/* Mobile drawer */}
      <div className={cn("fixed inset-0 z-[70] lg:hidden", mobileNavOpen ? "pointer-events-auto" : "pointer-events-none")}>
        <div
          className={cn("absolute inset-0 bg-[#05100c]/50 transition-opacity duration-200", mobileNavOpen ? "opacity-100" : "opacity-0")}
          onClick={() => setMobileNavOpen(false)}
        />
        <div
          className={cn(
            "absolute inset-y-0 left-0 flex w-[264px] flex-col transition-transform duration-250",
            mobileNavOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="min-h-0 flex-1 overflow-hidden bg-sidebar">
            <Sidebar collapsed={false} onToggle={() => {}} mobile onNavigate={() => setMobileNavOpen(false)} />
          </div>
          <div className="bg-sidebar">
            <SidebarMobileFooter />
          </div>
        </div>
      </div>

      <div className={cn("flex min-w-0 flex-1 flex-col transition-[margin] duration-200", sidebarCollapsed ? "lg:ml-[68px]" : "lg:ml-[248px]")}>
        <Header onOpenSearch={() => setSearchOpen(true)} />
        <ConnectionBanner />
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
        <footer className="border-t border-line px-4 py-3 text-[11px] text-ink3 sm:px-5">
          <div className="mx-auto flex max-w-[1560px] flex-col justify-between gap-1 sm:flex-row">
            <span>
              SOR-AB · Workforce Performance &amp; HSE Intelligence
              {org.name ? ` · ${org.name}` : ""}
              {org.site ? ` · ${org.site}` : ""}
            </span>
            <span>Data from the reference database · no demo data</span>
          </div>
        </footer>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <Toasts />
    </div>
  );
}
