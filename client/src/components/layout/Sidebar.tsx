import { NavLink } from "react-router-dom";
import { ChevronsLeft, ChevronsRight, Hexagon, LogOut, Moon, Sun, UserCircle2 } from "lucide-react";
import { NAV_SECTIONS } from "../../config/navigation";
import { useApp } from "../../hooks/useApp";
import { useAuth } from "../../auth/AuthProvider";
import { cn, avatarTone, initials } from "../../utils/format";

export function Sidebar({
  collapsed,
  onToggle,
  mobile = false,
  onNavigate,
}: {
  collapsed: boolean;
  onToggle: () => void;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const { theme, toggleTheme, user, sors, actions, assessments } = useApp();
  const { signOut } = useAuth();
  const badges: Record<string, number> = {
    sor: sors.filter((s) => s.status !== "Closed").length,
    actions: actions.filter((a) => a.status === "Overdue").length,
    assessments: assessments.filter((a) => a.status === "Pending validation").length,
  };
  const isCollapsed = collapsed && !mobile;

  return (
    <aside
      className={cn(
        "flex h-full flex-col bg-sidebar text-sidebarink transition-[width] duration-200",
        isCollapsed ? "w-[68px]" : "w-[248px]"
      )}
    >
      {/* Brand */}
      <div className={cn("flex h-14 items-center gap-2.5 border-b border-white/[0.08] px-3.5", isCollapsed && "justify-center px-0")}>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#12784f] ring-1 ring-inset ring-white/20 shadow-[0_2px_8px_rgba(0,0,0,0.25)]">
          <Hexagon className="h-[18px] w-[18px] text-[#f7d574]" strokeWidth={2.3} />
        </span>
        {!isCollapsed && (
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight tracking-[0.01em] text-white">SOR-AB</p>
            <p className="truncate text-[10px] leading-tight text-white/45">Workforce &amp; HSE Intelligence</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="scroll-thin flex-1 overflow-y-auto px-2 py-3">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="mb-4 last:mb-1">
            {!isCollapsed && (
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/35">{section.label}</p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const badge = item.badge ? badges[item.badge] : 0;
                return (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.path === "/admin"}
                      onClick={onNavigate}
                      title={isCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          "group relative flex items-center gap-2.5 rounded-lg py-2 text-[12.5px] font-medium transition-colors",
                          isCollapsed ? "justify-center px-0" : "px-2.5",
                          isActive
                            ? "bg-white/[0.13] text-white"
                            : "text-white/65 hover:bg-white/[0.07] hover:text-white"
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={cn(
                              "absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r bg-[#f2c344] transition-opacity",
                              isActive ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <item.icon className={cn("h-4 w-4 shrink-0", isActive ? "text-[#f7d574]" : "text-white/55 group-hover:text-white/85")} strokeWidth={1.9} />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                          {!isCollapsed && badge > 0 && (
                            <span className="ml-auto rounded bg-[#f2c344]/20 px-1 py-px text-[10px] font-semibold num text-[#f7d574]">
                              {badge}
                            </span>
                          )}
                          {isCollapsed && badge > 0 && (
                            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#f2c344]" />
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-white/[0.07] p-2">
        {!mobile && (
          <button
            onClick={onToggle}
            className={cn(
              "mb-1 flex w-full items-center gap-2 rounded-lg py-1.5 text-[11.5px] text-white/45 transition-colors hover:bg-white/[0.07] hover:text-white/80",
              isCollapsed ? "justify-center px-0" : "px-2.5"
            )}
          >
            {isCollapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!isCollapsed && <span>Collapse sidebar</span>}
          </button>
        )}
        <div className={cn("flex items-center gap-2 rounded-lg p-1.5", isCollapsed ? "justify-center" : "bg-white/[0.05]")}>
          <span className={cn("flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", avatarTone(user.name))}>
            {initials(user.name)}
          </span>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium leading-tight text-white/90">{user.name}</p>
              <p className="truncate text-[10px] leading-tight text-white/40">{user.role}</p>
            </div>
          )}
          {!isCollapsed && (
            <button
              onClick={toggleTheme}
              className="rounded p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
              title="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          )}
          {!isCollapsed && (
            <button
              onClick={() => void signOut()}
              className="rounded p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
              title="Déconnexion"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

export function SidebarMobileFooter() {
  const { user, toggleTheme, theme } = useApp();
  const { signOut } = useAuth();
  return (
    <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
      <div className="flex items-center gap-2">
        <UserCircle2 className="h-5 w-5 text-white/50" />
        <div>
          <p className="text-[12px] font-medium text-white/90">{user.name}</p>
          <p className="text-[10.5px] text-white/40">{user.email}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button onClick={toggleTheme} className="rounded p-1.5 text-white/50 hover:bg-white/10 hover:text-white">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <button onClick={() => void signOut()} className="rounded p-1.5 text-white/50 hover:bg-white/10 hover:text-white" title="Déconnexion">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
