import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Award, Building2, Gauge, TrendingUp, Users } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { Badge, Button, Card, CardHeader, Avatar, Progress } from "../components/ui/primitives";
import { KpiCard } from "../components/ui/KpiCard";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { TrendIndicator } from "../components/ui/TrendIndicator";
import { PerformanceHeatmap, PerformanceTrendChart, SkillsRadar, TeamComparisonChart } from "../charts";
import { FiltersBar } from "../components/domain/FiltersBar";
import { useApp } from "../hooks/useApp";
import { teamMetricMatrix, performanceTrend, overallDelta, skillAverages } from "../data/analytics";
import { supervisorById, teamAverage, teamById, teamEmployees, teamMetricAverage } from "../data/dataset";
import { avg, round1 } from "../utils/format";

export default function Teams() {
  const { setFilters, teams } = useApp();
  const navigate = useNavigate();

  const scored = teams.map((t) => ({ ...t, score: teamAverage(t.id), delta: overallDelta(teamEmployees(t.id)) }));
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const best = sorted[0];
  const overallAvg = round1(avg(scored.map((t) => t.score)));
  const improving = scored.filter((t) => t.delta > 0).length;
  const heatmap = teamMetricMatrix();
  const allMembers = teams.flatMap((t) => teamEmployees(t.id));
  const trend = performanceTrend(allMembers);

  return (
    <Page>
      <PageHeader
        title="Team Performance"
        subtitle="Compare team results, capability and safety performance."
        actions={
          <Button size="sm" variant="secondary" onClick={() => navigate("/admin/reports")}>
            <ArrowUpRight className="h-3.5 w-3.5" /> Team report
          </Button>
        }
      >
        <FiltersBar showSupervisor={false} />
      </PageHeader>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total teams" value={teams.length} icon={<Users className="h-4 w-4" />} footer={<span>{allMembers.length} employees across {teams.length} teams</span>} />
        <KpiCard label="Average team score" value={overallAvg.toFixed(1)} unit="/100" icon={<Gauge className="h-4 w-4" />} trend={scored.map((t) => t.score)} />
        <KpiCard label="Best performing team" value={best?.name ?? ""} icon={<Award className="h-4 w-4" />} footer={best ? <span>Score {best.score.toFixed(1)}/100 · {supervisorById(best.supervisorId)?.name ?? ""}</span> : <span>No team data</span>} />
        <KpiCard label="Teams improving" value={`${improving}/${teams.length}`} icon={<TrendingUp className="h-4 w-4" />} footer={<span>{teams.length ? round1((improving / teams.length) * 100) : 0}% of teams trending up</span>} />
      </div>

      {/* Team cards */}
      <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {scored.map((t) => {
          const members = teamEmployees(t.id);
          const coverage = members.length ? round1((members.filter((m) => m.evaluationCoverage).length / members.length) * 100) : 0;
          return (
            <Card key={t.id} className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brandsoft text-[12px] font-bold text-brand">{t.code}</span>
                  <div className="min-w-0">
                    <button onClick={() => navigate(`/admin/teams/${t.id}`)} className="truncate text-[13px] font-semibold text-ink hover:text-brand">
                      {t.name} team
                    </button>
                    <p className="truncate text-[10.5px] text-ink3">
                      {t.department} · {t.zone}
                    </p>
                    <p className="truncate text-[10.5px] text-ink3">{supervisorById(t.supervisorId)?.name} · {members.length} agents</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <ScoreBadge score={t.score} />
                  <TrendIndicator value={t.delta} />
                </div>
              </div>

              <div className="mt-2.5 space-y-1.5 border-t border-line pt-2.5">
                {([
                  ["Productivity", teamMetricAverage(t.id, "productivity")],
                  ["Quality", teamMetricAverage(t.id, "quality")],
                  ["Behaviour", teamMetricAverage(t.id, "behavior")],
                  ["HSE", teamMetricAverage(t.id, "hse")],
                ] as const).map(([label, value]) => (
                  <div key={label} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 text-[10.5px] text-ink3">{label}</span>
                    <Progress value={value} tone={value >= 85 ? "ok" : value >= 75 ? "brand" : value >= 65 ? "warn" : "bad"} height="h-1" />
                    <span className="w-8 shrink-0 text-right text-[10.5px] font-semibold num text-ink">{value.toFixed(1)}</span>
                  </div>
                ))}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
                <span className="text-[10.5px] text-ink3">
                  Evaluation coverage <span className="font-semibold text-ink num">{coverage}%</span>
                </span>
                <Button size="sm" variant="ghost" className="h-6 px-1.5 text-[11px]" onClick={() => {
                  setFilters({ teamId: t.id, department: "all" });
                  navigate(`/admin/teams/${t.id}`);
                }}>
                  Open
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
        <Card>
          <CardHeader title="Team ranking" subtitle="Overall weighted score" />
          <div className="px-2 pb-3">
            <TeamComparisonChart data={scored.map((t) => ({ name: t.name, value: t.score }))} height={230} onClick={(name) => {
              const t = scored.find((x) => x.name === name);
              if (t) navigate(`/admin/teams/${t.id}`);
            }} />
          </div>
        </Card>
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader title="Performance heatmap" subtitle="Team × dimension — click a cell to filter the team" />
          <div className="px-3 pb-3">
            <PerformanceHeatmap
              rows={heatmap.rows}
              columns={heatmap.columns}
              values={heatmap.values}
              onCellClick={(rowId) => {
                setFilters({ teamId: rowId, department: "all" });
                navigate(`/admin/teams/${rowId}`);
              }}
            />
          </div>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Monthly trends" subtitle="Organisation-wide dimensions across all teams" />
          <div className="px-3 pb-3">
            <PerformanceTrendChart
              data={trend}
              height={230}
              series={[
                { key: "overall", label: "Overall", color: "navy" },
                { key: "productivity", label: "Productivity", color: "blue" },
                { key: "quality", label: "Quality", color: "lime" },
                { key: "hse", label: "HSE", color: "red" },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Capability profile" subtitle="Average behavioural skills, all teams" />
          <div className="px-2 pb-3">
            <SkillsRadar data={skillAverages(allMembers)} height={230} />
          </div>
        </Card>
      </div>
    </Page>
  );
}
