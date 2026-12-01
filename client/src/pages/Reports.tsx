import React from "react";
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  ListChecks,
  ShieldCheck,
  TrendingUp,
  UserCog,
  Users,
} from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { Badge, Button, Card, CardHeader, Select, Avatar, Progress } from "../components/ui/primitives";
import { DonutChart, PerformanceTrendChart } from "../charts";
import { useApp } from "../hooks/useApp";
import {
  actionStats,
  behaviorDistribution,
  evaluationCoverage,
  hseSummary,
  orgAggregate,
  performanceTrend,
  teamComparison,
  trainingStats,
} from "../data/analytics";
import { departments, teamById } from "../data/dataset";
import { download, fmt1, formatDate, toCsv } from "../utils/format";

type ReportKey =
  | "employee"
  | "supervisor"
  | "team"
  | "behavioral"
  | "hse"
  | "actions"
  | "training"
  | "monthly";

const REPORTS: { key: ReportKey; title: string; description: string; icon: React.ElementType }[] = [
  { key: "employee", title: "Employee performance", description: "Individual scores, dimensions, trend and development actions.", icon: Users },
  { key: "supervisor", title: "Supervisor performance", description: "Team results, leadership criteria and follow-up indicators.", icon: UserCog },
  { key: "team", title: "Team performance", description: "Consolidated team scores, ranking and capability gaps.", icon: BarChart3 },
  { key: "behavioral", title: "Behavioural assessments", description: "Assessment register, distribution and validation status.", icon: ClipboardCheck },
  { key: "hse", title: "HSE / SOR", description: "Observation volumes, risk levels and closure performance.", icon: ShieldCheck },
  { key: "actions", title: "Action plans", description: "Open, overdue and closed actions with ownership breakdown.", icon: ListChecks },
  { key: "training", title: "Training & development", description: "Sessions delivered, attendance and completion rates.", icon: GraduationCap },
  { key: "monthly", title: "Monthly performance review", description: "Consolidated management pack across all dimensions.", icon: FileBarChart },
];

export default function Reports() {
  const { scopedEmployees, scopedSors, scopedActions, assessments, trainings, filters, setFilters, pushToast, teams, org } = useApp();
  const departmentOptions = departments();
  const [report, setReport] = React.useState<ReportKey>("monthly");

  const agg = orgAggregate(scopedEmployees);
  const trend = performanceTrend(scopedEmployees);
  const acts = actionStats(scopedActions);
  const hse = hseSummary(scopedSors, scopedActions);
  const coverage = evaluationCoverage(scopedEmployees, assessments);
  const trn = trainingStats(trainings, scopedEmployees);
  const dist = behaviorDistribution(assessments);
  const active = REPORTS.find((r) => r.key === report)!;

  const scopeLabel = [
    filters.department === "all" ? "All departments" : filters.department,
    filters.teamId === "all" ? "All teams" : `${teamById(filters.teamId)?.name} team`,
  ].join(" · ");

  const excelExport = () => {
    const rows: (string | number)[][] = [];
    rows.push([`${active.title} — ${org.name}`]);
    rows.push(["Scope", scopeLabel]);
    rows.push(["Generated", formatDate(new Date())]);
    rows.push([]);
    switch (report) {
      case "employee":
        rows.push(["Employee", "Team", "Overall", "Productivity", "Quality", "Behaviour", "HSE", "Trend"]);
        scopedEmployees.forEach((e) => rows.push([e.name, teamById(e.teamId)?.name ?? "", e.overall, e.scores.productivity, e.scores.quality, e.scores.behavior, e.scores.hse, e.trend]));
        break;
      case "team":
        rows.push(["Team", "Department", "Headcount", "Overall", "Productivity", "Quality", "HSE"]);
        teams.forEach((t) => rows.push([t.name, t.department, scopedEmployees.filter((e) => e.teamId === t.id).length, teamComparison().find((x) => x.id === t.id)?.value ?? 0, "", "", ""]));
        break;
      case "hse":
        rows.push(["Metric", "Value"]);
        rows.push(["Total observations", hse.total], ["Positive", hse.positives], ["Improvement", hse.improvements], ["Open actions", hse.openActions], ["Overdue actions", hse.overdueActions], ["Closure rate", `${hse.closureRate}%`]);
        break;
      case "actions":
        rows.push(["Metric", "Value"]);
        rows.push(["Total", acts.total], ["Open", acts.open], ["Completed", acts.completed], ["Overdue", acts.overdue], ["Closure rate", `${acts.closureRate}%`]);
        break;
      case "training":
        rows.push(["Metric", "Value"]);
        rows.push(["Sessions", trn.total], ["Employees trained", trn.trained], ["Completion rate", `${trn.completionRate}%`], ["Upcoming", trn.upcoming], ["Hours", trn.hours]);
        break;
      case "behavioral":
        rows.push(["Band", "Assessments"]);
        dist.forEach((d) => rows.push([d.name, d.value]));
        break;
      default:
        rows.push(["Metric", "Value", "Delta"]);
        rows.push(["Overall performance", agg.overall, ""], ["Productivity", agg.productivity, ""], ["Quality", agg.quality, ""], ["Behaviour", agg.behavior, ""], ["HSE", agg.hse, ""], ["Action closure", `${acts.closureRate}%`, ""], ["SOR closure", `${hse.closureRate}%`, ""]);
    }
    download(`${report}-report.csv`, toCsv(rows));
    pushToast({ title: "Excel export ready", description: `${active.title} exported as CSV (Excel-compatible).`, tone: "success" });
  };

  const pdfExport = () => {
    // Aucun service de rendu PDF n'est branché : on ne prétend pas générer un fichier.
    pushToast({
      title: "PDF export not available",
      description: "No PDF rendering service is configured. Use the CSV export of the real data.",
      tone: "error",
    });
  };

  return (
    <Page>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Generate and export consolidated performance reports."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={excelExport}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button size="sm" variant="primary" onClick={pdfExport}>
              <FileText className="h-3.5 w-3.5" /> Export PDF
            </Button>
          </>
        }
      />

      <div className="mt-3 grid gap-2.5 xl:grid-cols-[300px_1fr]">
        {/* Report catalogue */}
        <div className="space-y-2.5">
          <Card>
            <CardHeader title="Report catalogue" subtitle="Select a report to preview" />
            <ul className="px-2 pb-2">
              {REPORTS.map((r) => (
                <li key={r.key}>
                  <button
                    onClick={() => setReport(r.key)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors ${
                      report === r.key ? "bg-brandsoft" : "hover:bg-surface2"
                    }`}
                  >
                    <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${report === r.key ? "bg-brand text-white" : "bg-surface2 text-ink2"}`}>
                      <r.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[12px] font-medium ${report === r.key ? "text-brand" : "text-ink"}`}>{r.title}</span>
                      <span className="block text-[10.5px] leading-4 text-ink3">{r.description}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Scope" subtitle="Applied to the preview and exports" />
            <div className="space-y-2 px-3 pb-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-ink">Department</span>
                <Select value={filters.department} onChange={(e) => setFilters({ department: e.target.value })} className="h-8 text-[12px]">
                  <option value="all">All departments</option>
                  {departmentOptions.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-ink">Team</span>
                <Select value={filters.teamId} onChange={(e) => setFilters({ teamId: e.target.value })} className="h-8 text-[12px]">
                  <option value="all">All teams</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-ink">Employee filter</span>
                <Select className="h-8 text-[12px]" defaultValue="all">
                  <option value="all">All employees</option>
                  {scopedEmployees.slice(0, 12).map((e) => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </Select>
              </label>
            </div>
          </Card>
        </div>

        {/* Preview */}
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-line bg-surface2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink3">Report preview</p>
              <h2 className="text-[15px] font-semibold text-ink">{active.title}</h2>
              <p className="text-[11px] text-ink3">
                {org.name} · {org.site} · {scopeLabel} · generated {formatDate(new Date())}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge tone="brand">{org.certifications[0] ?? ""}</Badge>
              <Badge tone="neutral">Confidential</Badge>
            </div>
          </div>

          <div className="p-4">
            {/* KPI summary */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Overall score", value: fmt1(agg.overall), unit: "/100" },
                { label: "Productivity", value: fmt1(agg.productivity), unit: "%" },
                { label: "HSE compliance", value: fmt1(agg.hse), unit: "%" },
                { label: "Action closure", value: `${acts.closureRate}`, unit: "%" },
              ].map((k) => (
                <div key={k.label} className="rounded-lg border border-line bg-surface2 px-2.5 py-2">
                  <p className="text-[9.5px] font-medium uppercase tracking-wide text-ink3">{k.label}</p>
                  <p className="text-[17px] font-semibold leading-tight text-ink num">
                    {k.value}
                    <span className="ml-0.5 text-[10px] font-normal text-ink3">{k.unit}</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Chart */}
            <div className="mt-3 rounded-lg border border-line p-2.5">
              <p className="mb-1 text-[11px] font-semibold text-ink">
                {report === "hse" ? "Observations & closure performance" : "Performance trend — last six months"}
              </p>
              <PerformanceTrendChart
                data={trend}
                height={220}
                series={[
                  { key: "overall", label: "Overall", color: "navy" },
                  { key: report === "hse" ? "hse" : "productivity", label: report === "hse" ? "HSE" : "Productivity", color: report === "hse" ? "red" : "blue" },
                  { key: "quality", label: "Quality", color: "lime" },
                ]}
              />
            </div>

            {/* Tables */}
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-lg border border-line">
                <p className="border-b border-line bg-surface2 px-2.5 py-1.5 text-[11px] font-semibold text-ink">
                  {report === "training" ? "Session completion" : report === "actions" ? "Action status" : report === "hse" ? "Observation breakdown" : "Score distribution"}
                </p>
                <div className="divide-y divide-line/70">
                  {(report === "hse"
                    ? [
                        { name: "Positive observations", value: hse.positives },
                        { name: "Improvement observations", value: hse.improvements },
                        { name: "Open actions", value: hse.openActions },
                        { name: "Overdue actions", value: hse.overdueActions },
                        { name: "SOR closure rate", value: `${hse.closureRate}%` },
                      ]
                    : report === "actions"
                      ? acts.byStatus.map((s) => ({ name: s.name, value: s.value }))
                      : report === "training"
                        ? [
                            { name: "Sessions", value: trn.total },
                            { name: "Employees trained", value: trn.trained },
                            { name: "Completion rate", value: `${trn.completionRate}%` },
                            { name: "Upcoming", value: trn.upcoming },
                            { name: "Training hours", value: trn.hours },
                          ]
                        : dist.map((d) => ({ name: d.name, value: d.value }))
                  ).map((row) => (
                    <div key={row.name} className="flex items-center justify-between px-2.5 py-1.5">
                      <span className="text-[11px] text-ink2">{row.name}</span>
                      <span className="text-[11.5px] font-semibold num text-ink">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-line">
                <p className="border-b border-line bg-surface2 px-2.5 py-1.5 text-[11px] font-semibold text-ink">Top contributors</p>
                <div className="divide-y divide-line/70">
                  {[...scopedEmployees].sort((a, b) => b.overall - a.overall).slice(0, 5).map((e, i) => (
                    <div key={e.id} className="flex items-center gap-2 px-2.5 py-1.5">
                      <span className="text-[10px] font-semibold text-ink3 num">{i + 1}</span>
                      <Avatar name={e.name} size="xs" />
                      <span className="min-w-0 flex-1 truncate text-[11px] text-ink">{e.name}</span>
                      <span className="text-[10px] text-ink3">{teamById(e.teamId)?.name}</span>
                      <span className="text-[11px] font-semibold num text-ink">{e.overall.toFixed(1)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {report === "monthly" && (
              <div className="mt-3 grid gap-3 lg:grid-cols-3">
                <div className="rounded-lg border border-line p-2.5">
                  <p className="mb-1 text-[11px] font-semibold text-ink">Evaluation coverage</p>
                  <p className="text-[20px] font-semibold text-ink num">{coverage.rate}%</p>
                  <Progress value={coverage.rate} tone={coverage.rate > 90 ? "ok" : "warn"} className="mt-1" />
                  <p className="mt-1 text-[10px] text-ink3">{coverage.covered}/{coverage.total} employees evaluated</p>
                </div>
                <div className="rounded-lg border border-line p-2.5">
                  <p className="mb-1 text-[11px] font-semibold text-ink">Safety observations</p>
                  <p className="text-[20px] font-semibold text-ink num">{hse.total}</p>
                  <p className="mt-1 text-[10px] text-ink3">
                    {hse.positives} positive · {hse.improvements} improvement · {hse.highRisk} high risk
                  </p>
                </div>
                <div className="rounded-lg border border-line p-2.5">
                  <p className="mb-1 text-[11px] font-semibold text-ink">Training delivery</p>
                  <p className="text-[20px] font-semibold text-ink num">{trn.hours} h</p>
                  <p className="mt-1 text-[10px] text-ink3">
                    {trn.trained} employees · {trn.completionRate}% completion
                  </p>
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-col gap-2 rounded-lg border border-line bg-surface2 p-2.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[10.5px] text-ink3">
                Prepared by {org.name} HSE &amp; Performance direction · distribution: site management, HSE committee.
              </p>
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="secondary" onClick={excelExport}>
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
                </Button>
                <Button size="sm" variant="primary" onClick={pdfExport}>
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </Page>
  );
}
