import React from "react";
import { useNavigate } from "react-router-dom";
import { Target, TrendingUp, Users, ShieldCheck, CheckCircle2, Award, ClipboardList } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { FiltersBar } from "../components/domain/FiltersBar";
import { Badge, Button, Card, CardHeader, Avatar, Progress, Tooltip } from "../components/ui/primitives";
import { KpiCard } from "../components/ui/KpiCard";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { TrendIndicator } from "../components/ui/TrendIndicator";
import { Drawer } from "../components/ui/Overlays";
import { DataTable, type Column } from "../tables/DataTable";
import { SkillsRadar, TeamComparisonChart } from "../charts";
import { useApp } from "../hooks/useApp";
import type { Supervisor } from "../types";
import { actionStats, overallDelta, performanceTrend } from "../data/analytics";
import { supervisorScore, teamAverage, teamById, teamEmployees, teamMetricAverage } from "../data/dataset";
import { MONTHS, SUPERVISOR_WEIGHTS as WEIGHTS } from "../data/reference";
import { avg, cn, fmt1, formatDate, round1, scoreTone, statusTone, TONE_STYLES } from "../utils/format";

export default function Supervisors() {
  const { scopedEmployees, scopedActions, filters, setFilters, teams, supervisors } = useApp();
  const navigate = useNavigate();
  const [selected, setSelected] = React.useState<Supervisor | null>(null);

  const scopedTeams = teams.filter((t) => (filters.teamId === "all" ? true : t.id === filters.teamId));
  const visibleSupervisors = supervisors.filter((s) => scopedTeams.some((t) => t.id === s.teamId));

  const teamScores = scopedTeams.map((t) => teamAverage(t.id));
  const overallTeamScore = round1(avg(teamScores));
  const objectivesAchieved = round1(avg(scopedEmployees.map((e) => avg(e.goals.map((g) => g.progress)))));
  const productivity = round1(avg(scopedTeams.map((t) => teamMetricAverage(t.id, "productivity"))));
  const quality = round1(avg(scopedTeams.map((t) => teamMetricAverage(t.id, "quality"))));
  const hse = round1(avg(scopedTeams.map((t) => teamMetricAverage(t.id, "hse"))));
  const acts = actionStats(scopedActions);
  const trend = performanceTrend(scopedEmployees);

  const columns: Column<Supervisor>[] = [
    {
      key: "name",
      header: "Supervisor",
      sortValue: (s) => s.name,
      render: (s) => (
        <div className="flex items-center gap-2">
          <Avatar name={s.name} size="sm" />
          <div>
            <p className="text-[12.5px] font-medium text-ink">{s.name}</p>
            <p className="text-[10.5px] text-ink3">{s.email}</p>
          </div>
        </div>
      ),
    },
    { key: "team", header: "Team", sortValue: (s) => teamById(s.teamId)?.name ?? "", render: (s) => <Badge tone="neutral">{teamById(s.teamId)?.name}</Badge> },
    { key: "size", header: "Size", align: "right", sortValue: (s) => teamEmployees(s.teamId).length, render: (s) => <span className="num text-[11.5px]">{teamEmployees(s.teamId).length}</span> },
    { key: "overall", header: "Overall", align: "right", sortValue: (s) => supervisorScore(s) ?? 0, render: (s) => <SupervisorScore score={supervisorScore(s)} /> },
    { key: "productivity", header: "Productivity", align: "right", sortValue: (s) => teamMetricAverage(s.teamId, "productivity"), render: (s) => <Num v={teamMetricAverage(s.teamId, "productivity")} /> },
    { key: "organization", header: "Organisation", align: "right", sortValue: (s) => s.organization ?? 0, render: (s) => <Num v={s.organization} /> },
    { key: "hse", header: "HSE", align: "right", sortValue: (s) => s.hseManagement ?? 0, render: (s) => <Num v={s.hseManagement} /> },
    { key: "leadership", header: "Leadership", align: "right", sortValue: (s) => s.communication ?? 0, render: (s) => <Num v={s.communication} /> },
    { key: "development", header: "Development", align: "right", sortValue: (s) => s.development ?? 0, render: (s) => <Num v={s.development} /> },
    {
      key: "trend",
      header: "Trend",
      align: "right",
      sortValue: (s) => overallDelta(teamEmployees(s.teamId)),
      render: (s) => <TrendIndicator value={overallDelta(teamEmployees(s.teamId))} />,
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Supervisor Performance"
        subtitle="Team results, operational follow-up and leadership evaluation."
        actions={
          <Button size="sm" variant="secondary" onClick={() => navigate("/admin/teams")}>
            <Users className="h-3.5 w-3.5" /> Team view
          </Button>
        }
      >
        <FiltersBar showSupervisor={false} />
      </PageHeader>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <KpiCard label="Team overall score" value={fmt1(overallTeamScore)} unit="/100" icon={<Award className="h-4 w-4" />} trend={teamScores} footer={<span>{scopedTeams.length} teams in scope</span>} />
        <KpiCard label="Objectives achieved" value={fmt1(objectivesAchieved)} unit="%" icon={<Target className="h-4 w-4" />} footer={<span>{scopedEmployees.reduce((a, e) => a + e.goals.filter((g) => g.status === "Completed").length, 0)} goals closed</span>} />
        <KpiCard label="Team productivity" value={fmt1(productivity)} unit="%" icon={<TrendingUp className="h-4 w-4" />} trend={trend.map((t) => t.productivity)} />
        <KpiCard label="Team quality" value={fmt1(quality)} unit="/100" icon={<CheckCircle2 className="h-4 w-4" />} trend={trend.map((t) => t.quality)} />
        <KpiCard label="HSE performance" value={fmt1(hse)} unit="%" icon={<ShieldCheck className="h-4 w-4" />} trend={trend.map((t) => t.hse)} />
        <KpiCard label="Action closure rate" value={fmt1(acts.closureRate)} unit="%" icon={<ClipboardList className="h-4 w-4" />} footer={<span>{acts.completed}/{acts.total} closed · {acts.overdue} overdue</span>} />
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
        <Card className="xl:col-span-2 overflow-hidden">
          <CardHeader title="Supervisor comparison" subtitle="Weighted evaluation across results, organisation, follow-up, HSE, leadership and development" />
          <DataTable
            columns={columns}
            data={visibleSupervisors}
            rowKey={(s) => s.id}
            pageSize={8}
            onRowClick={(s) => setSelected(s)}
            footNote={`Weights — results ${WEIGHTS.results}% · planning ${WEIGHTS.planning}% · follow-up ${WEIGHTS.followUp}% · HSE ${WEIGHTS.hse}% · leadership ${WEIGHTS.leadership}% · development ${WEIGHTS.development}%`}
            mobileCard={(s) => (
              <div className="flex items-center gap-2.5">
                <Avatar name={s.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink">{s.name}</p>
                  <p className="text-[10.5px] text-ink3">
                    {teamById(s.teamId)?.name} · {teamEmployees(s.teamId).length} agents
                  </p>
                </div>
                <SupervisorScore score={supervisorScore(s)} />
              </div>
            )}
          />
        </Card>

        <Card>
          <CardHeader title="Team score distribution" subtitle="Average overall score per team" />
          <div className="px-2 pb-3">
            <TeamComparisonChart data={scopedTeams.map((t) => ({ name: t.name, value: teamAverage(t.id) }))} height={250} onClick={(name) => {
              const t = scopedTeams.find((x) => x.name === name);
              if (t) navigate(`/admin/teams/${t.id}`);
            }} />
          </div>
        </Card>
      </div>

      <SupervisorDrawer supervisor={selected} onClose={() => setSelected(null)} />
    </Page>
  );
}

function Num({ v }: { v: number | null }) {
  if (v === null) return <span className="text-[11.5px] text-ink3">—</span>;
  return <span className={cn("text-[11.5px] font-medium num", TONE_STYLES[scoreTone(v)].text)}>{v.toFixed(1)}</span>;
}

function SupervisorScore({ score }: { score: number | null }) {
  if (score === null) {
    return (
      <Tooltip label="Critères de management non renseignés dans la base">
        <span className="text-[11.5px] text-ink3">—</span>
      </Tooltip>
    );
  }
  return <ScoreBadge score={score} size="sm" />;
}

function SupervisorDrawer({ supervisor, onClose }: { supervisor: Supervisor | null; onClose: () => void }) {
  const navigate = useNavigate();
  if (!supervisor) return null;
  const team = teamById(supervisor.teamId);
  const members = teamEmployees(supervisor.teamId);
  const score = supervisorScore(supervisor);
  const radar = [
    { skill: "Team results", value: teamAverage(supervisor.teamId) },
    { skill: "Planning & organisation", value: supervisor.organization },
    { skill: "Operational follow-up", value: supervisor.operationalFollowUp },
    { skill: "HSE management", value: supervisor.hseManagement },
    { skill: "Communication", value: supervisor.communication },
    { skill: "Development", value: supervisor.development },
  ].filter((r): r is { skill: string; value: number } => typeof r.value === "number");
  const trend = performanceTrend(members);
  const deltas = trend.length >= 2 ? round1(trend[trend.length - 1].overall - trend[trend.length - 2].overall) : 0;

  return (
    <Drawer
      open={!!supervisor}
      onClose={onClose}
      width="max-w-3xl"
      title={
        <div className="flex items-center gap-2">
          <h2 className="text-[14.5px] font-semibold text-ink">{supervisor.name}</h2>
          <Badge tone="brand">{team?.name} team</Badge>
        </div>
      }
      subtitle={`${supervisor.role} · ${team?.department} · hired ${formatDate(supervisor.hiredAt)}`}
      footer={
        <>
          <span className="text-[11px] text-ink3">{members.length} agents · score {score === null ? "—" : `${score.toFixed(1)}/100`}</span>
          <Button size="sm" variant="primary" onClick={() => navigate(`/admin/teams/${team?.id}`)}>
            Open team detail
          </Button>
        </>
      }
    >
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader title="Evaluation profile" subtitle="Weighted criteria" />
          <div className="px-2 pb-2">
            <SkillsRadar data={radar} height={220} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Score decomposition" subtitle={score === null ? "Weighted overall — (criteria not recorded)" : `Weighted overall ${score.toFixed(1)}/100`} />
          <div className="space-y-2 px-4 pb-4">
            {[
              { label: "Team results", value: teamAverage(supervisor.teamId), weight: WEIGHTS.results },
              { label: "Planning & organisation", value: supervisor.organization, weight: WEIGHTS.planning },
              { label: "Operational follow-up", value: supervisor.operationalFollowUp, weight: WEIGHTS.followUp },
              { label: "HSE management", value: supervisor.hseManagement, weight: WEIGHTS.hse },
              { label: "Communication & leadership", value: supervisor.communication, weight: WEIGHTS.leadership },
              { label: "Employee development", value: supervisor.development, weight: WEIGHTS.development },
            ].map((c) => (
              <div key={c.label}>
                <div className="flex items-baseline justify-between text-[11.5px]">
                  <span className="text-ink2">
                    {c.label} <span className="ml-1 rounded bg-surface2 px-1 text-[10px] text-ink3 num">{c.weight}%</span>
                  </span>
                  <span className={cn("font-semibold num", c.value === null ? "text-ink3" : TONE_STYLES[scoreTone(c.value)].text)}>
                    {c.value === null ? "—" : c.value.toFixed(1)}
                  </span>
                </div>
                <Progress value={c.value ?? 0} tone={c.value === null ? "neutral" : scoreTone(c.value)} className="mt-1" />
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between rounded-lg border border-line bg-surface2 px-2.5 py-1.5">
              <span className="text-[11.5px] font-medium text-ink">Team trend</span>
              <TrendIndicator value={deltas} />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Assigned team" subtitle={`${members.length} agents · ${team?.zone}`} action={<Badge tone="neutral">{team?.shift}</Badge>} />
          <div className="grid gap-1 px-4 pb-4 sm:grid-cols-2">
            {members.map((m) => (
              <button
                key={m.id}
                onClick={() => navigate(`/admin/performance/employees/${m.id}`)}
                className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-left transition-colors hover:bg-surface2"
              >
                <Avatar name={m.name} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium text-ink">{m.name}</p>
                  <p className="truncate text-[10px] text-ink3">{m.jobTitle}</p>
                </div>
                <ScoreBadge score={m.overall} size="sm" />
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Managerial evaluation" subtitle="Last review cycle" />
          <div className="space-y-2 px-4 pb-4 text-[12px] leading-5 text-ink">
            <p className="rounded-lg border border-line bg-surface2 p-2.5">
              Consistent operational follow-up: shift handovers are complete and the action register is updated weekly. Team results are
              stable in the top three, with a strong safety presence on the floor. Development of two junior operators is well documented.
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-line p-2">
                <p className="text-[10px] uppercase tracking-wide text-ink3">Strengths</p>
                <p className="mt-0.5 text-[11.5px]">Field presence, clear briefings, safety leadership.</p>
              </div>
              <div className="rounded-lg border border-line p-2">
                <p className="text-[10px] uppercase tracking-wide text-ink3">Development area</p>
                <p className="mt-0.5 text-[11.5px]">Delegation during peak load, structured coaching plans.</p>
              </div>
              <div className="rounded-lg border border-line p-2">
                <p className="text-[10px] uppercase tracking-wide text-ink3">Next review</p>
                <p className="mt-0.5 text-[11.5px]">{MONTHS[MONTHS.length - 1]} · {formatDate(new Date())}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </Drawer>
  );
}
