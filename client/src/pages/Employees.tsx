import React from "react";
import { useNavigate } from "react-router-dom";
import { Download, Users } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { FiltersBar } from "../components/domain/FiltersBar";
import { Badge, Button, Card, Avatar, SearchInput, Select, EmptyState } from "../components/ui/primitives";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { TrendIndicator } from "../components/ui/TrendIndicator";
import { useApp } from "../hooks/useApp";
import { supervisorById, teamById } from "../data/dataset";
import { download, formatDate, statusTone, toCsv } from "../utils/format";

export default function Employees() {
  const { scopedEmployees, assessments, pushToast, teams } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");

  const rows = scopedEmployees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (q && !`${e.name} ${e.badge} ${e.jobTitle} ${e.email}`.toLowerCase().includes(q)) return false;
    if (status !== "all" && e.status !== status) return false;
    return true;
  });

  const exportDirectory = () => {
    const rowsCsv = [
      ["Name", "Badge", "Position", "Team", "Department", "Supervisor", "Hire date", "Status", "Overall score"],
      ...rows.map((e) => [e.name, e.badge, e.jobTitle, teamById(e.teamId)?.name ?? "", e.department, supervisorById(e.supervisorId)?.name ?? "", e.hiredAt, e.status, e.overall]),
    ];
    download("employee-directory.csv", toCsv(rowsCsv));
    pushToast({ title: "Directory exported", description: `${rows.length} records written to CSV.`, tone: "success" });
  };

  return (
    <Page>
      <PageHeader
        title="Employee Directory"
        subtitle="Workforce register, team assignment and evaluation coverage."
        actions={
          <Button size="sm" variant="secondary" onClick={exportDirectory}>
            <Download className="h-3.5 w-3.5" /> Export
          </Button>
        }
      >
        <FiltersBar />
      </PageHeader>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, badge, position…" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-[148px] text-[12px]">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="training">In training</option>
            <option value="on-leave">On leave</option>
            <option value="review">Under review</option>
          </Select>
        </div>
        <p className="text-[11.5px] text-ink2">
          <span className="font-semibold text-ink num">{rows.length}</span> employees across {teams.length} teams
        </p>
      </div>

      {rows.length === 0 ? (
        <Card className="mt-2.5">
          <EmptyState icon={<Users className="h-5 w-5" />} title="No employee matches the filters" description="Adjust the search or the team / department filters." />
        </Card>
      ) : (
        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((e) => {
            const evaluated = assessments.some((a) => a.employeeId === e.id);
            return (
              <Card
                key={e.id}
                onClick={() => navigate(`/admin/employees/${e.id}`)}
                className="cursor-pointer p-3 transition-all hover:-translate-y-0.5 hover:shadow-[0_6px_20px_-10px_rgba(23,43,77,0.28)]"
              >
                <div className="flex items-start gap-2.5">
                  <Avatar name={e.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">{e.name}</p>
                    <p className="truncate text-[11px] text-ink2">{e.jobTitle}</p>
                    <p className="truncate text-[10.5px] text-ink3">
                      {e.badge} · {teamById(e.teamId)?.name} team
                    </p>
                  </div>
                  <ScoreBadge score={e.overall} size="sm" />
                </div>
                <div className="mt-2.5 grid grid-cols-4 gap-1 border-t border-line pt-2">
                  {(["productivity", "quality", "behavior", "hse"] as const).map((k) => (
                    <div key={k} className="text-center">
                      <p className="text-[9px] uppercase tracking-wide text-ink3">{k.slice(0, 4)}</p>
                      <p className="text-[11.5px] font-semibold text-ink num">{e.scores[k].toFixed(0)}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <Badge tone={statusTone(e.status) as any} dot>
                      {e.status === "active" ? "Active" : e.status === "training" ? "In training" : e.status === "on-leave" ? "On leave" : "Under review"}
                    </Badge>
                    {!evaluated && <Badge tone="neutral">Not evaluated</Badge>}
                  </div>
                  <TrendIndicator value={e.trend} />
                </div>
                <p className="mt-1.5 text-[10px] text-ink3">
                  Supervisor {supervisorById(e.supervisorId)?.name} · hired {formatDate(e.hiredAt, { month: "short", year: "numeric" })}
                </p>
              </Card>
            );
          })}
        </div>
      )}
    </Page>
  );
}
