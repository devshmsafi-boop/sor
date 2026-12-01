import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, CalendarDays, ClipboardCheck, ShieldCheck, Target, UserCog } from "lucide-react";
import { Page } from "../components/layout/PageHeader";
import { Badge, Button, Card, CardHeader, Avatar, Progress, EmptyState } from "../components/ui/primitives";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { TrendIndicator } from "../components/ui/TrendIndicator";
import { KpiCard } from "../components/ui/KpiCard";
import { PerformanceTrendChart, SkillsRadar } from "../charts";
import { Tabs } from "../components/ui/Tabs";
import { useApp } from "../hooks/useApp";
import { supervisorById, teamAverage, teamById, teamEmployees, teamMetricAverage } from "../data/dataset";
import { actionStats, evaluationCoverage, overallDelta, performanceTrend, skillAverages } from "../data/analytics";
import { fmt1, formatDate, scoreTone, statusTone, round1 } from "../utils/format";


export default function TeamDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { assessments, sors, actions, trainings, setFilters } = useApp();
  const [tab, setTab] = React.useState("overview");

  const team = teamById(id ?? "");
  if (!team) {
    return (
      <Page>
        <EmptyState title="Team not found" description="This team is not part of the current organisation structure." action={<Button variant="primary" onClick={() => navigate("/admin/teams")}>Back to teams</Button>} />
      </Page>
    );
  }

  const members = teamEmployees(team.id);
  const supervisor = supervisorById(team.supervisorId);
  const avgScore = teamAverage(team.id);
  const delta = overallDelta(members);
  const coverage = evaluationCoverage(members, assessments);
  const teamSors = sors.filter((s) => s.teamId === team.id);
  const teamActions = actions.filter((a) => a.teamId === team.id);
  const acts = actionStats(teamActions);
  const teamTrainings = trainings.filter((t) => t.teamId === team.id);
  const trend = performanceTrend(members);

  return (
    <Page>
      <div className="mb-2">
        <Button size="sm" variant="ghost" onClick={() => navigate("/admin/teams")} className="-ml-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> All teams
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brandsoft text-[15px] font-bold text-brand">{team.code}</span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-[19px] font-semibold tracking-tight text-ink">{team.name} team</h1>
                <Badge tone="brand">{team.department}</Badge>
                <Badge tone="neutral">{members.length} agents</Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink3">
                <span className="flex items-center gap-1"><Building2 className="h-3 w-3" /> {team.zone} · {team.site}</span>
                <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" /> {team.shift}</span>
                <button onClick={() => navigate("/admin/supervisors")} className="flex items-center gap-1 hover:text-brand">
                  <UserCog className="h-3 w-3" /> Supervisor: <span className="font-medium text-ink2">{supervisor?.name}</span>
                </button>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wide text-ink3">Team score</p>
              <ScoreBadge score={avgScore} size="lg" />
            </div>
            <Button size="sm" variant="secondary" onClick={() => { setFilters({ teamId: team.id, department: "all" }); navigate("/admin/performance"); }}>
              <ClipboardCheck className="h-3.5 w-3.5" /> Team performance
            </Button>
          </div>
        </div>
        <Tabs
          className="px-2"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "overview", label: "Overview" },
            { key: "members", label: "Members", count: members.length },
            { key: "hse", label: "HSE & actions", count: teamSors.length + teamActions.length },
            { key: "training", label: "Training", count: teamTrainings.length },
          ]}
        />
      </Card>

      {tab === "overview" && (
        <div className="mt-2.5 space-y-2.5">
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Team overall score" value={fmt1(avgScore)} unit="/100" icon={<Target className="h-4 w-4" />} trend={trend.map((t) => t.overall)} delta={delta} />
            <KpiCard label="Productivity" value={fmt1(teamMetricAverage(team.id, "productivity"))} unit="%" icon={<Target className="h-4 w-4" />} trend={trend.map((t) => t.productivity)} />
            <KpiCard label="HSE score" value={fmt1(teamMetricAverage(team.id, "hse"))} unit="%" icon={<ShieldCheck className="h-4 w-4" />} trend={trend.map((t) => t.hse)} />
            <KpiCard label="Evaluation coverage" value={`${coverage.rate}%`} icon={<ClipboardCheck className="h-4 w-4" />} footer={<span>{coverage.covered}/{coverage.total} agents evaluated</span>} />
          </div>

          <div className="grid gap-2.5 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader title="Team performance trend" subtitle="Six-month evolution of the weighted dimensions" action={<TrendIndicator value={delta} />} />
              <div className="px-3 pb-3">
                <PerformanceTrendChart
                  data={trend}
                  height={240}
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
              <CardHeader title="Team capability" subtitle="Average behavioural skills" />
              <div className="px-2 pb-3">
                <SkillsRadar data={skillAverages(members)} height={240} />
              </div>
            </Card>
          </div>

          <div className="grid gap-2.5 xl:grid-cols-2">
            <Card>
              <CardHeader title="Team objectives" subtitle="Aggregated goals of team members" />
              <ul className="divide-y divide-line/70">
                {members.flatMap((m) => m.goals.map((g) => ({ ...g, owner: m.name }))).slice(0, 6).map((g) => (
                  <li key={g.id} className="px-4 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[11.5px] font-medium text-ink">{g.title}</p>
                        <p className="text-[10.5px] text-ink3">{g.owner} · {g.target} · due {formatDate(g.dueDate)}</p>
                      </div>
                      <Badge tone={statusTone(g.status) as any}>{g.status}</Badge>
                    </div>
                    <Progress value={g.progress} tone={g.progress >= 100 ? "ok" : "brand"} className="mt-1.5" />
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Recent team activity" subtitle="Evaluations, observations and actions" />
              <ul className="divide-y divide-line/70">
                {[...teamSors.slice(0, 4).map((s) => ({ id: s.id, at: s.date, label: `${s.ref} · ${s.type}`, detail: s.category })), ...teamActions.slice(0, 4).map((a) => ({ id: a.id, at: a.createdAt, label: a.title, detail: `${a.status} · ${a.progress}%` }))]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .slice(0, 7)
                  .map((i) => (
                    <li key={i.id} className="flex items-start justify-between gap-2 px-4 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-[11.5px] font-medium text-ink">{i.label}</p>
                        <p className="truncate text-[10.5px] text-ink3">{i.detail}</p>
                      </div>
                      <span className="shrink-0 text-[10.5px] text-ink3">{formatDate(i.at)}</span>
                    </li>
                  ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {tab === "members" && (
        <Card className="mt-2.5 overflow-hidden">
          <CardHeader title="Individual performance" subtitle={`${members.length} agents in ${team.name} team`} />
          <div className="divide-y divide-line/70">
            {[...members].sort((a, b) => b.overall - a.overall).map((m) => (
              <button key={m.id} onClick={() => navigate(`/admin/performance/employees/${m.id}`)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface2">
                <Avatar name={m.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-ink">{m.name}</p>
                  <p className="truncate text-[10.5px] text-ink3">{m.jobTitle} · {m.badge}</p>
                </div>
                <div className="hidden items-center gap-4 sm:flex">
                  {(["productivity", "quality", "behavior", "hse"] as const).map((k) => (
                    <div key={k} className="w-12 text-center">
                      <p className="text-[9px] uppercase tracking-wide text-ink3">{k.slice(0, 4)}</p>
                      <p className="text-[11.5px] font-semibold text-ink num">{m.scores[k].toFixed(0)}</p>
                    </div>
                  ))}
                </div>
                <ScoreBadge score={m.overall} size="sm" />
                <TrendIndicator value={m.trend} />
              </button>
            ))}
          </div>
        </Card>
      )}

      {tab === "hse" && (
        <div className="mt-2.5 grid gap-2.5 xl:grid-cols-2">
          <Card>
            <CardHeader title="Safety observations" subtitle={`${teamSors.length} observations for this team`} action={<Badge tone="warn">{teamSors.filter((s) => s.type === "Improvement").length} improvement</Badge>} />
            <ul className="divide-y divide-line/70">
              {teamSors.slice(0, 8).map((s) => (
                <li key={s.id} className="px-4 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-ink">{s.ref} · {s.category}</p>
                      <p className="truncate text-[10.5px] text-ink3">{s.description}</p>
                    </div>
                    <Badge tone={s.type === "Positive" ? "ok" : "warn"}>{s.type}</Badge>
                  </div>
                </li>
              ))}
              {teamSors.length === 0 && <li className="px-4 py-3 text-[11.5px] text-ink3">No observation recorded for this team.</li>}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Action plans" subtitle={`${acts.open} open · ${acts.overdue} overdue · ${acts.closureRate}% closure`} />
            <ul className="divide-y divide-line/70">
              {teamActions.slice(0, 8).map((a) => (
                <li key={a.id} className="px-4 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-ink">{a.title}</p>
                      <p className="text-[10.5px] text-ink3">{a.ref} · due {formatDate(a.dueDate)} · {a.priority}</p>
                    </div>
                    <Badge tone={statusTone(a.status) as any}>{a.status}</Badge>
                  </div>
                  <Progress value={a.progress} tone={scoreTone(a.progress)} className="mt-1.5" />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "training" && (
        <Card className="mt-2.5">
          <CardHeader title="Training sessions" subtitle={`${teamTrainings.length} sessions involving this team`} />
          <ul className="divide-y divide-line/70">
            {teamTrainings.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-ink">{t.title}</p>
                  <p className="text-[10.5px] text-ink3">{t.category} · {t.trainer} · {formatDate(t.date)} · {t.participantIds.length} participants</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[10.5px] text-ink3 num">{t.completionRate}%</span>
                  <Badge tone={statusTone(t.status) as any}>{t.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}
