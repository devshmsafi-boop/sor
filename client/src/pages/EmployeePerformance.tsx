import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpDown, Download, Filter, UserPlus } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { FiltersBar } from "../components/domain/FiltersBar";
import { Badge, Button, Card, Avatar, Segmented, SearchInput, Select } from "../components/ui/primitives";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { TrendIndicator } from "../components/ui/TrendIndicator";
import { DataTable, type Column } from "../tables/DataTable";
import { useApp } from "../hooks/useApp";
import type { Employee } from "../types";
import { evaluationCoverage, orgAggregate } from "../data/analytics";
import { supervisorById, teamById } from "../data/dataset";
import { cn, download, fmt1, scoreTone, statusTone, TONE_STYLES, toCsv } from "../utils/format";
import { AssessmentModal } from "../modals/AssessmentModal";

const LEVELS = [
  { value: "all", label: "All levels" },
  { value: "excellent", label: "Excellent (≥ 85)" },
  { value: "good", label: "Good (75–84)" },
  { value: "satisfactory", label: "Satisfactory (65–74)" },
  { value: "needs", label: "Needs improvement (< 65)" },
];

export function levelOf(score: number) {
  if (score >= 85) return "excellent";
  if (score >= 75) return "good";
  if (score >= 65) return "satisfactory";
  return "needs";
}

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  training: "In training",
  "on-leave": "On leave",
  review: "Under review",
};

export default function EmployeePerformance() {
  const { scopedEmployees, assessments, pushToast, filters } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = React.useState("");
  const [level, setLevel] = React.useState("all");
  const [assessmentFor, setAssessmentFor] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (params.get("new") === "1") {
      setAssessmentFor(scopedEmployees[0]?.id ?? "");
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  }, [params, setParams, scopedEmployees]);

  const rows = React.useMemo(
    () =>
      scopedEmployees.filter((e) => {
        const q = search.trim().toLowerCase();
        if (q && !`${e.name} ${e.badge} ${e.jobTitle}`.toLowerCase().includes(q)) return false;
        if (level !== "all" && levelOf(e.overall) !== level) return false;
        return true;
      }),
    [scopedEmployees, search, level]
  );

  const agg = orgAggregate(rows);
  const coverage = evaluationCoverage(rows, assessments);

  const exportRows = () => {
    const header = ["Employee", "ID", "Position", "Team", "Supervisor", "Productivity", "Quality", "Behaviour", "HSE", "Overall", "Trend", "Status"];
    const body = rows.map((e) => [
      e.name,
      e.badge,
      e.jobTitle,
      teamById(e.teamId)?.name ?? "",
      supervisorById(e.supervisorId)?.name ?? "",
      e.scores.productivity,
      e.scores.quality,
      e.scores.behavior,
      e.scores.hse,
      e.overall,
      e.trend,
      STATUS_LABEL[e.status],
    ]);
    download(`employee-performance-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([header, ...body]));
    pushToast({ title: "Export ready", description: `${rows.length} employees exported to CSV.`, tone: "success" });
  };

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Employee",
      sortValue: (e) => e.name,
      render: (e) => (
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={e.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium text-ink">{e.name}</p>
            <p className="truncate text-[10.5px] text-ink3">{e.email}</p>
          </div>
        </div>
      ),
    },
    { key: "badge", header: "ID", sortValue: (e) => e.badge, render: (e) => <span className="whitespace-nowrap text-[11px] text-ink2 num">{e.badge}</span> },
    { key: "jobTitle", header: "Position", sortValue: (e) => e.jobTitle, render: (e) => <span className="block max-w-[130px] truncate text-[11px] text-ink2">{e.jobTitle}</span> },
    {
      key: "team",
      header: "Team / Supervisor",
      sortValue: (e) => teamById(e.teamId)?.name ?? "",
      render: (e) => (
        <div className="leading-4">
          <Badge tone="neutral">{teamById(e.teamId)?.name}</Badge>
          <p className="mt-0.5 max-w-[110px] truncate text-[10px] text-ink3">{supervisorById(e.supervisorId)?.name}</p>
        </div>
      ),
    },
    { key: "productivity", header: "Prod.", align: "right", sortValue: (e) => e.scores.productivity, render: (e) => <MetricCell value={e.scores.productivity} /> },
    { key: "quality", header: "Qual.", align: "right", sortValue: (e) => e.scores.quality, render: (e) => <MetricCell value={e.scores.quality} /> },
    { key: "behavior", header: "Behav.", align: "right", sortValue: (e) => e.scores.behavior, render: (e) => <MetricCell value={e.scores.behavior} /> },
    { key: "hse", header: "HSE", align: "right", sortValue: (e) => e.scores.hse, render: (e) => <MetricCell value={e.scores.hse} /> },
    { key: "overall", header: "Overall", align: "right", sortValue: (e) => e.overall, render: (e) => <ScoreBadge score={e.overall} /> },
    { key: "trend", header: "Trend", align: "right", sortValue: (e) => e.trend, render: (e) => <TrendIndicator value={e.trend} /> },
    {
      key: "status",
      header: "Status",
      sortValue: (e) => e.status,
      render: (e) => <Badge tone={statusTone(e.status) as any} dot>{STATUS_LABEL[e.status]}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (e) => (
        <div className="flex items-center justify-end gap-0.5">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-1.5 text-[11px]"
            onClick={(ev) => {
              ev.stopPropagation();
              setAssessmentFor(e.id);
            }}
          >
            Assess
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-1.5 text-[11px]"
            onClick={(ev) => {
              ev.stopPropagation();
              navigate(`/admin/performance/employees/${e.id}`);
            }}
          >
            Profile
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Employee Performance"
        subtitle="Individual performance, professional development and evaluation."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={exportRows}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="primary" onClick={() => setAssessmentFor(rows[0]?.id ?? scopedEmployees[0]?.id ?? "")}>
              <UserPlus className="h-3.5 w-3.5" /> New assessment
            </Button>
          </>
        }
      >
        <FiltersBar />
      </PageHeader>

      {/* Summary strip */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: "Employees in scope", value: String(rows.length), sub: `${filters.teamId === "all" ? "all teams" : teamById(filters.teamId)?.name}` },
          { label: "Average overall score", value: fmt1(agg.overall), sub: `productivity ${fmt1(agg.productivity)} · quality ${fmt1(agg.quality)}` },
          { label: "Top performer", value: rows.length ? fmt1(Math.max(...rows.map((r) => r.overall))) : "—", sub: rows.length ? rows.reduce((a, b) => (b.overall > a.overall ? b : a), rows[0]).name : "" },
          { label: "Evaluation coverage", value: `${coverage.rate}%`, sub: `${coverage.covered}/${coverage.total} employees evaluated` },
        ].map((s) => (
          <Card key={s.label} className="px-3 py-2.5">
            <p className="text-[10.5px] font-medium uppercase tracking-wide text-ink3">{s.label}</p>
            <p className="mt-0.5 text-[19px] font-semibold leading-tight text-ink num">{s.value}</p>
            <p className="truncate text-[10.5px] text-ink3">{s.sub}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-2.5 overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <SearchInput value={search} onChange={setSearch} placeholder="Search employee, ID or position…" />
            <Select value={level} onChange={(e) => setLevel(e.target.value)} className="h-9 w-[176px] text-[12px]">
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </Select>
            <span className="hidden items-center gap-1 text-[11px] text-ink3 sm:flex">
              <Filter className="h-3 w-3" /> {rows.length} result{rows.length > 1 ? "s" : ""}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1 text-[11px] text-ink3">
              <ArrowUpDown className="h-3 w-3" /> Click a header to sort
            </span>
            <Segmented
              size="sm"
              options={[
                { value: "table", label: "Table" },
                { value: "cards", label: "Cards" },
              ]}
              value={"table"}
              onChange={() => {}}
              className="hidden sm:inline-flex"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={rows}
          rowKey={(e) => e.id}
          pageSize={10}
          compact
          onRowClick={(e) => navigate(`/admin/performance/employees/${e.id}`)}
          footNote="Weighted score: productivity 30% · quality 25% · behaviour 20% · HSE 15% · teamwork 10%"
          mobileCard={(e) => (
            <div className="flex items-center gap-2.5">
              <Avatar name={e.name} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-medium text-ink">{e.name}</p>
                <p className="truncate text-[10.5px] text-ink3">
                  {e.jobTitle} · {teamById(e.teamId)?.name}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <ScoreBadge score={e.overall} size="sm" />
                  <TrendIndicator value={e.trend} />
                  <Badge tone={statusTone(e.status) as any}>{STATUS_LABEL[e.status]}</Badge>
                </div>
              </div>
            </div>
          )}
        />
      </Card>

      <AssessmentModal open={!!assessmentFor} onClose={() => setAssessmentFor(null)} presetEmployeeId={assessmentFor ?? undefined} />
    </Page>
  );
}

function MetricCell({ value }: { value: number }) {
  const tone = scoreTone(value);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-1.5 w-1.5 rounded-full", TONE_STYLES[tone].dot)} />
      <span className="text-[11.5px] font-medium text-ink num">{value.toFixed(1)}</span>
    </span>
  );
}
