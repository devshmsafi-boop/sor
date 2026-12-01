import React from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Gauge,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { Page, PageHeader, SectionHeading } from "../components/layout/PageHeader";
import { FiltersBar } from "../components/domain/FiltersBar";
import { Card, CardHeader, Badge, Button, EmptyState, Avatar, Progress } from "../components/ui/primitives";
import { KpiCard } from "../components/ui/KpiCard";
import { TrendIndicator } from "../components/ui/TrendIndicator";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { DonutChart, PerformanceTrendChart, TeamComparisonChart } from "../charts";
import { ActivityFeed } from "../components/domain/ActivityFeed";
import { useApp } from "../hooks/useApp";
import {
  actionStats,
  attentionRequired,
  behaviorDistribution,
  evaluationCoverage,
  hseSummary,
  metricDelta,
  orgAggregate,
  overallDelta,
  performanceTrend,
  teamComparison,
  topPerformers,
} from "../data/analytics";
import { derivedActivity, teamById } from "../data/dataset";
import { download, fmt1, formatDate, toCsv, trendTone } from "../utils/format";

export default function Overview() {
  const { scopedEmployees, scopedSors, scopedActions, assessments, pushToast, filters } = useApp();
  const navigate = useNavigate();

  const agg = orgAggregate(scopedEmployees);
  const delta = overallDelta(scopedEmployees);
  const trend = performanceTrend(scopedEmployees);
  const coverage = evaluationCoverage(scopedEmployees, assessments);
  const hse = hseSummary(scopedSors, scopedActions);
  const acts = actionStats(scopedActions);
  const dist = behaviorDistribution(assessments);
  const teamsCmp = teamComparison().filter((t) => (filters.teamId === "all" ? true : t.id === filters.teamId));
  const top = topPerformers(scopedEmployees, 5);
  const attention = attentionRequired(scopedEmployees, scopedActions, 5);

  const exportOverview = () => {
    const rows: (string | number)[][] = [
      ["Metric", "Value", "Delta vs previous period"],
      ["Overall performance score", agg.overall, delta],
      ["Employees evaluated", coverage.covered, `${coverage.rate}% coverage`],
      ["Team productivity", agg.productivity, metricDelta(scopedEmployees, "productivity")],
      ["Behavioural score", agg.behavior, metricDelta(scopedEmployees, "behavior")],
      ["HSE score", agg.hse, metricDelta(scopedEmployees, "hse")],
      ["Action closure rate", acts.closureRate, `${acts.completed}/${acts.total} actions`],
      ["SOR total", hse.total, `${hse.positives} positive / ${hse.improvements} improvement`],
    ];
    download(`overview-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows));
    pushToast({ title: "Export started", description: "overview.csv downloaded with the current filters.", tone: "success" });
  };

  return (
    <Page>
      <PageHeader
        title="Performance Overview"
        subtitle="Monitor performance, people, operational excellence and safety."
        actions={
          <>
            <Badge tone="neutral">Updated {formatDate(new Date())}</Badge>
            <Button size="sm" variant="secondary" onClick={exportOverview}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="primary" onClick={() => navigate("/admin/reports")}>
              <ArrowUpRight className="h-3.5 w-3.5" /> Full report
            </Button>
          </>
        }
      >
        <FiltersBar />
      </PageHeader>

      {/* KPIs */}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <KpiCard
          label="Overall performance"
          value={fmt1(agg.overall)}
          unit="/100"
          delta={delta}
          icon={<Gauge className="h-4 w-4" />}
          trend={trend.map((t) => t.overall)}
          onClick={() => navigate("/admin/performance")}
        />
        <KpiCard
          label="Employees evaluated"
          value={coverage.covered}
          unit={`/ ${coverage.total}`}
          icon={<Users className="h-4 w-4" />}
          footer={
            <span className="flex items-center gap-1.5">
              Coverage <span className="font-semibold text-ink num">{coverage.rate}%</span>
              <Progress value={coverage.rate} tone={coverage.rate >= 90 ? "ok" : "warn"} className="w-14" height="h-1" />
            </span>
          }
          onClick={() => navigate("/admin/behavioral")}
        />
        <KpiCard
          label="Team productivity"
          value={fmt1(agg.productivity)}
          unit="%"
          delta={metricDelta(scopedEmployees, "productivity")}
          icon={<Zap className="h-4 w-4" />}
          trend={trend.map((t) => t.productivity)}
          onClick={() => navigate("/admin/teams")}
        />
        <KpiCard
          label="Behavioural score"
          value={fmt1(agg.behavior)}
          unit="/100"
          delta={metricDelta(scopedEmployees, "behavior")}
          icon={<ClipboardCheck className="h-4 w-4" />}
          trend={trend.map((t) => t.behavior)}
          onClick={() => navigate("/admin/behavioral")}
        />
        <KpiCard
          label="HSE compliance"
          value={fmt1(agg.hse)}
          unit="%"
          delta={metricDelta(scopedEmployees, "hse")}
          icon={<ShieldCheck className="h-4 w-4" />}
          trend={trend.map((t) => t.hse)}
          onClick={() => navigate("/admin/hse")}
        />
        <KpiCard
          label="Action closure rate"
          value={fmt1(acts.closureRate)}
          unit="%"
          delta={undefined}
          icon={<CheckCircle2 className="h-4 w-4" />}
          footer={
            <span>
              <span className="font-semibold text-ink num">
                {acts.completed}/{acts.total}
              </span>{" "}
              actions closed · {acts.overdue} overdue
            </span>
          }
          onClick={() => navigate("/admin/actions")}
        />
      </div>

      {/* Trend + team comparison */}
      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Performance trend"
            subtitle="Six-month evolution of the five weighted performance dimensions"
            action={<Badge tone={trendTone(delta) === "ok" ? "ok" : "brand"}>{delta >= 0 ? "+" : ""}{delta.toFixed(1)} pts</Badge>}
          />
          <div className="px-3 pb-3 sm:px-4">
            <PerformanceTrendChart
              data={trend}
              height={244}
              series={[
                { key: "overall", label: "Overall", color: "navy" },
                { key: "productivity", label: "Productivity", color: "blue" },
                { key: "quality", label: "Quality", color: "lime" },
                { key: "behavior", label: "Behaviour", color: "amber" },
                { key: "hse", label: "HSE", color: "red" },
              ]}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Team comparison"
            subtitle="Average overall score by team"
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate("/admin/teams")}>
                Details
              </Button>
            }
          />
          <div className="px-2 pb-3">
            <TeamComparisonChart data={teamsCmp} height={244} onClick={(name) => {
              const t = teamsCmp.find((x) => x.name === name);
              if (t) navigate(`/admin/teams/${t.id}`);
            }} />
          </div>
        </Card>
      </div>

      {/* Behaviour + HSE + coverage */}
      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
        <Card>
          <CardHeader title="Behavioural distribution" subtitle="Validated assessments by band" />
          <div className="px-3 pb-4">
            <DonutChart data={dist} centerValue={String(dist.reduce((a, d) => a + d.value, 0))} centerLabel="assessments" height={168} />
            <p className="mt-2 text-center text-[10px] text-ink3">Bands: excellent ≥ 85 · good 75–84 · satisfactory 60–74 · needs improvement 45–59 · critical &lt; 45</p>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="HSE & safety observations"
            subtitle="Safety observation reports and action follow-up"
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate("/admin/hse")}>
                Open module
              </Button>
            }
          />
          <div className="grid grid-cols-2 gap-2 px-4 pb-4">
            {[
              { label: "Total SOR", value: hse.total, hint: "this period", tone: "neutral" as const, icon: <ShieldCheck className="h-3.5 w-3.5" /> },
              { label: "Positive", value: hse.positives, hint: `${hse.total ? Math.round((hse.positives / hse.total) * 100) : 0}% of SOR`, tone: "ok" as const, icon: <Star className="h-3.5 w-3.5" /> },
              { label: "Improvement", value: hse.improvements, hint: `${hse.highRisk} high risk`, tone: "warn" as const, icon: <TrendingUp className="h-3.5 w-3.5" /> },
              { label: "Open actions", value: hse.openActions, hint: `${hse.overdueActions} overdue`, tone: "bad" as const, icon: <AlertTriangle className="h-3.5 w-3.5" /> },
            ].map((s) => (
              <div key={s.label} className="rounded-lg border border-line bg-surface2 px-2.5 py-2">
                <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wide text-ink3">
                  {s.icon} {s.label}
                </p>
                <p className="mt-1 text-[19px] font-semibold leading-none text-ink num">{s.value}</p>
                <p className="mt-1 text-[10.5px] text-ink3">{s.hint}</p>
              </div>
            ))}
            <div className="col-span-2 flex items-center gap-2 rounded-lg border border-line px-2.5 py-2">
              <div className="flex-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-ink2">SOR closure rate</span>
                  <span className="font-semibold text-ink num">{hse.closureRate}%</span>
                </div>
                <Progress value={hse.closureRate} tone={hse.closureRate > 70 ? "ok" : "warn"} className="mt-1.5" />
              </div>
            </div>
          </div>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Top performers" subtitle="Highest weighted scores this period" action={<Badge tone="ok">Top 5</Badge>} />
          <ul className="divide-y divide-line/70">
            {top.map((e, i) => (
              <li
                key={e.id}
                onClick={() => navigate(`/admin/performance/employees/${e.id}`)}
                className="flex cursor-pointer items-center gap-2.5 px-4 py-2 transition-colors hover:bg-surface2"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface2 text-[10px] font-bold text-ink2 num">
                  {i + 1}
                </span>
                <Avatar name={e.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-ink">{e.name}</p>
                  <p className="truncate text-[10.5px] text-ink3">
                    {e.jobTitle} · {teamById(e.teamId)?.name}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <ScoreBadge score={e.overall} size="sm" />
                  <TrendIndicator value={e.trend} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Attention + activity */}
      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader
            title="Requires attention"
            subtitle="Follow-up indicators based on trend, dimension gaps and action status"
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate("/admin/performance")}>
                View all
              </Button>
            }
          />
          {attention.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="No employee requires follow-up"
              description="All teams are within the expected performance corridor for the selected filters."
            />
          ) : (
            <ul className="divide-y divide-line/70">
              {attention.map((a) => (
                <li
                  key={a.employee.id}
                  onClick={() => navigate(`/admin/performance/employees/${a.employee.id}`)}
                  className="flex cursor-pointer items-start gap-2.5 px-4 py-2.5 transition-colors hover:bg-surface2"
                >
                  <Avatar name={a.employee.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[12px] font-medium text-ink">{a.employee.name}</p>
                      <Badge tone={a.tone} dot>
                        {a.label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink2">{a.reason}</p>
                    <p className="text-[10.5px] text-ink3">
                      {a.employee.jobTitle} · {teamById(a.employee.teamId)?.name} team
                    </p>
                  </div>
                  <ScoreBadge score={a.employee.overall} showBar />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Recent activity" subtitle="Evaluations, observations, actions and training" />
          <div className="px-4 pb-4">
            <ActivityFeed items={derivedActivity()} limit={7} dense />
          </div>
        </Card>
      </div>
    </Page>
  );
}
