import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useApp } from "../../hooks/useApp";
import { departments } from "../../data/dataset";
import { Button, Select } from "../ui/primitives";
import { cn } from "../../utils/format";

export function FiltersBar({
  children,
  showDepartment = true,
  showSupervisor = true,
  className,
  rightSlot,
}: {
  children?: React.ReactNode;
  showDepartment?: boolean;
  showSupervisor?: boolean;
  className?: string;
  rightSlot?: React.ReactNode;
}) {
  const { filters, setFilters, resetFilters, teams, supervisors } = useApp();
  const departmentOptions = departments();
  const activeCount = [filters.department, filters.teamId, filters.supervisorId].filter((v) => v !== "all").length;

  return (
    <div className={cn("flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between", className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 hidden items-center gap-1.5 text-[11.5px] font-medium text-ink3 sm:flex">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
        </span>
        {showDepartment && (
          <Select
            value={filters.department}
            onChange={(e) => setFilters({ department: e.target.value })}
            className="h-8 w-[148px] text-[12px]"
            aria-label="Department"
          >
            <option value="all">All departments</option>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        )}
        <Select
          value={filters.teamId}
          onChange={(e) => setFilters({ teamId: e.target.value })}
          className="h-8 w-[132px] text-[12px]"
          aria-label="Team"
        >
          <option value="all">All teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
        {showSupervisor && (
          <Select
            value={filters.supervisorId}
            onChange={(e) => setFilters({ supervisorId: e.target.value })}
            className="h-8 w-[168px] text-[12px]"
            aria-label="Supervisor"
          >
            <option value="all">All supervisors</option>
            {supervisors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
        {activeCount > 0 && (
          <Button size="sm" variant="ghost" onClick={resetFilters} className="h-8">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
        {children}
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-1.5">{rightSlot}</div>}
    </div>
  );
}
