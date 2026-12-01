import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Mail,
  Phone,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { Badge, Button, Card, CardHeader, Avatar, Progress, EmptyState } from "../components/ui/primitives";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { TrendIndicator } from "../components/ui/TrendIndicator";
import { Tabs } from "../components/ui/Tabs";
import { ScoreBreakdown } from "../components/domain/ScoreBreakdown";
import { PerformanceTrendChart, ScoreGauge, SkillsRadar, AreaTrendChart } from "../charts";
import { useApp } from "../hooks/useApp";
import { employeeById, supervisorById, teamById, teamEmployees } from "../data/dataset";
import { RATING_CATEGORIES } from "../data/reference";
import { cn, fmt1, formatDate, scoreTone, statusTone, TONE_STYLES, daysUntil } from "../utils/format";
import { AssessmentModal } from "../modals/AssessmentModal";

export default function EmployeeProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { employees, assessments, sors, actions, trainings, weights } = useApp();
  const [tab, setTab] = React.useState("overview");
  const [assessmentOpen, setAssessmentOpen] = React.useState(false);

  const employee = employees.find((e) => e.id === id) ?? employeeById(id ?? "");
  if (!employee) {
    return (
      <Page>
        <EmptyState
          title="Employee not found"
          description="This profile does not exist or has been removed from the workforce register."
          action={<Button variant="primary" onClick={() => navigate("/admin/performance")}>Back to performance</Button>}
        />
      </Page>
    );
  }

  const team = teamById(employee.teamId);
  const supervisor = supervisorById(employee.supervisorId);
  const teamPeers = teamEmployees(employee.teamId);
  const rank = [...teamPeers].sort((a, b) => b.overall - a.overall).findIndex((e) => e.id === employee.id) + 1;
  const myAssessments = assessments.filter((a) => a.employeeId === employee.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const mySors = sors.filter((s) => s.employeeId === employee.id);
  const myActions = actions.filter((a) => a.ownerId === employee.id);
  const myTrainings = trainings.filter((t) => t.participantIds.includes(employee.id));
  const teamSkillsAvg = React.useMemo(() => {
    return employee.skills.map((s) => ({
      skill: s.skill,
      value: Math.round(teamPeers.reduce((a, p) => a + (p.skills.find((x) => x.skill === s.skill)?.value ?? 0), 0) / (teamPeers.length || 1)),
    }));
  }, [employee, teamPeers]);

  const openActions = myActions.filter((a) => a.status !== "Completed").length;
  const latestAssessment = myAssessments[0];

  return (
    <Page>
      <div className="mb-2">
        <Button size="sm" variant="ghost" onClick={() => navigate(-1)} className="-ml-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Button>
      </div>

      {/* Identity header */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <Avatar name={employee.name} size="xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-[19px] font-semibold leading-6 tracking-tight text-ink">{employee.name}</h1>
                <Badge tone={statusTone(employee.status) as any} dot>
                  {employee.status === "active" ? "Active" : employee.status === "training" ? "In training" : employee.status === "on-leave" ? "On leave" : "Under review"}
                </Badge>
              </div>
              <p className="mt-0.5 text-[12.5px] text-ink2">
                {employee.jobTitle} · {employee.badge}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink3">
                <button onClick={() => navigate(`/admin/teams/${team?.id}`)} className="flex items-center gap-1 hover:text-brand">
                  <Users className="h-3 w-3" /> {team?.name} team · {team?.department}
                </button>
                <span className="flex items-center gap-1">
                  Supervisor: <span className="font-medium text-ink2">{supervisor?.name}</span>
                </span>
                <span className="flex items-center gap-1">
                  <CalendarDays className="h-3 w-3" /> Hired {formatDate(employee.hiredAt)}
                </span>
                <span className="flex items-center gap-1">
                  <Mail className="h-3 w-3" /> {employee.email}
                </span>
                <span className="hidden items-center gap-1 lg:flex">
                  <Phone className="h-3 w-3" /> {employee.phone}
                </span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <div className="rounded-lg border border-line bg-surface2 px-2.5 py-1.5 text-center">
              <p className="text-[10px] uppercase tracking-wide text-ink3">Team rank</p>
              <p className="text-[15px] font-semibold leading-tight text-ink num">
                {rank}<span className="text-[11px] font-normal text-ink3">/{teamPeers.length}</span>
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface2 px-2.5 py-1.5 text-center">
              <p className="text-[10px] uppercase tracking-wide text-ink3">Open actions</p>
              <p className="text-[15px] font-semibold leading-tight text-ink num">{openActions}</p>
            </div>
            <Button size="sm" variant="primary" onClick={() => setAssessmentOpen(true)}>
              <ClipboardCheck className="h-3.5 w-3.5" /> New assessment
            </Button>
          </div>
        </div>
        <Tabs
          className="px-2"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "overview", label: "Overview" },
            { key: "performance", label: "Performance" },
            { key: "behavior", label: "Behaviour", count: myAssessments.length },
            { key: "hse", label: "HSE", count: mySors.length },
            { key: "training", label: "Training", count: myTrainings.length },
            { key: "history", label: "History" },
          ]}
        />
      </Card>

      {tab === "overview" && (
        <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
          <Card className="xl:col-span-1">
            <CardHeader title="Overall score" subtitle="Weighted across the five dimensions" />
            <div className="flex flex-col items-center px-4 pb-4">
              <ScoreGauge score={employee.overall} label="Overall performance" sublabel={`${scoreTone(employee.overall) === "ok" ? "Above target" : scoreTone(employee.overall) === "brand" ? "Within target" : "Below target"}`} />
              <div className="mt-1 flex items-center gap-2">
                <TrendIndicator value={employee.trend} />
                <span className="text-[11px] text-ink3">vs previous month</span>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Weighted decomposition" subtitle="How the score is built" action={<Badge tone="neutral">{weights.productivity}/{weights.quality}/{weights.behavior}/{weights.hse}/{weights.teamwork}</Badge>} />
            <div className="px-4 pb-4">
              <ScoreBreakdown scores={employee.scores} weights={weights} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Capability profile" subtitle="Assessed behavioural skills" />
            <div className="px-2 pb-3">
              <SkillsRadar data={employee.skills} comparison={teamSkillsAvg} comparisonLabel="Team average" height={214} />
              <div className="mt-1 flex items-center justify-center gap-4 text-[10.5px] text-ink2">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-3 rounded-full bg-brand" /> Employee
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-3 rounded-full bg-ink3 opacity-60" /> Team average
                </span>
              </div>
            </div>
          </Card>

          <Card className="xl:col-span-2">
            <CardHeader title="Performance trend" subtitle="Six-month evolution of the weighted dimensions" />
            <div className="px-3 pb-3">
              <PerformanceTrendChart
                data={employee.history.map((h) => ({ ...h, overall: h.overall }))}
                height={220}
                yDomain={[50, 100]}
                series={[
                  { key: "overall", label: "Overall", color: "navy" },
                  { key: "productivity", label: "Productivity", color: "blue" },
                  { key: "quality", label: "Quality", color: "lime" },
                  { key: "behavior", label: "Behaviour", color: "amber" },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Objectives" subtitle="Current cycle" action={<Badge tone="brand">{employee.goals.length} goals</Badge>} />
            <ul className="divide-y divide-line/70">
              {employee.goals.map((g) => {
                const days = daysUntil(g.dueDate);
                return (
                  <li key={g.id} className="px-4 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12px] font-medium leading-4 text-ink">{g.title}</p>
                      <Badge tone={g.status === "Completed" ? "ok" : g.status === "Overdue" ? "bad" : "brand"}>{g.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-ink3">
                      {g.target} · due {formatDate(g.dueDate)} {g.status !== "Completed" && `(${days < 0 ? `${Math.abs(days)}d late` : `${days}d left`})`}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Progress value={g.progress} tone={g.progress >= 100 ? "ok" : g.progress > 50 ? "brand" : "warn"} />
                      <span className="text-[10.5px] text-ink3 num">{g.progress}%</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}

      {tab === "performance" && (
        <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Overall score evolution" subtitle="Last six months" />
            <div className="px-3 pb-3">
              <AreaTrendChart data={employee.history.map((h) => ({ label: h.label, value: h.overall }))} height={220} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Dimension detail" subtitle="Current period values and weights" />
            <div className="px-4 pb-4">
              <ScoreBreakdown scores={employee.scores} weights={weights} />
            </div>
          </Card>
          <Card className="xl:col-span-3">
            <CardHeader title="Monthly detail" subtitle="All weighted dimensions, month by month" />
            <div className="overflow-x-auto px-4 pb-4">
              <table className="w-full min-w-[560px] text-[11.5px]">
                <thead>
                  <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink3">
                    {["Period", "Overall", "Productivity", "Quality", "Behaviour", "HSE", "Teamwork"].map((h) => (
                      <th key={h} className="px-2 py-1.5 text-right font-semibold first:text-left">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...employee.history].reverse().map((h, i) => (
                    <tr key={h.label} className="border-b border-line/60 last:border-0">
                      <td className="px-2 py-1.5 text-left font-medium text-ink">
                        {h.label}
                        {i === 0 && <span className="ml-1.5 rounded bg-brandsoft px-1 text-[9.5px] font-semibold text-brand">current</span>}
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        <ScoreBadge score={h.overall} size="sm" />
                      </td>
                      {(["productivity", "quality", "behavior", "hse", "teamwork"] as const).map((k) => (
                        <td key={k} className={cn("px-2 py-1.5 text-right font-medium num", TONE_STYLES[scoreTone(h[k])].text)}>
                          {h[k].toFixed(1)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === "behavior" && (
        <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Assessment history" subtitle="Behavioural evaluations, status and score" action={<Button size="sm" variant="secondary" onClick={() => setAssessmentOpen(true)}>New</Button>} />
            {myAssessments.length === 0 ? (
              <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="No assessment yet" description="Start the first behavioural evaluation for this employee." action={<Button size="sm" variant="primary" onClick={() => setAssessmentOpen(true)}>New assessment</Button>} />
            ) : (
              <ul className="divide-y divide-line/70">
                {myAssessments.map((a) => (
                  <li key={a.id} className="px-4 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[12px] font-medium text-ink">
                          {a.ref} · {a.period}
                        </p>
                        <p className="text-[10.5px] text-ink3">
                          Evaluated by {supervisorById(a.evaluatorId)?.name} · {formatDate(a.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ScoreBadge score={a.overall} size="sm" />
                        <Badge tone={statusTone(a.status) as any}>{a.status}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-ink2">{a.strengths}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Latest evaluation detail" subtitle={latestAssessment ? `${latestAssessment.ref} · ${latestAssessment.period}` : "No evaluation"} />
            <div className="space-y-2 px-4 pb-4">
              {latestAssessment ? (
                <>
                  {RATING_CATEGORIES.map((cat) => {
                    const vals = cat.criteria.map((c) => latestAssessment.scores[c.id]?.score).filter((v): v is number => typeof v === "number");
                    const score = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 20) : 0;
                    return (
                      <div key={cat.id}>
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="text-ink2">{cat.name}</span>
                          <span className={cn("font-semibold num", TONE_STYLES[scoreTone(score)].text)}>{score}</span>
                        </div>
                        <Progress value={score} tone={scoreTone(score)} className="mt-1" />
                      </div>
                    );
                  })}
                  <div className="mt-2 rounded-lg border border-line bg-surface2 p-2.5">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink3">Areas for improvement</p>
                    <p className="mt-0.5 text-[11.5px] leading-4 text-ink">{latestAssessment.improvements || "—"}</p>
                  </div>
                </>
              ) : (
                <p className="text-[11.5px] text-ink3">No behavioural evaluation recorded for this employee.</p>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === "hse" && (
        <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
          <Card>
            <CardHeader title="HSE score" subtitle="Current weighted HSE dimension" />
            <div className="flex flex-col items-center px-4 pb-4">
              <ScoreGauge score={employee.scores.hse} label="HSE behaviour score" />
              <div className="mt-2 grid w-full grid-cols-2 gap-2">
                <MiniStat label="Observations" value={String(mySors.length)} />
                <MiniStat label="Positive" value={String(mySors.filter((s) => s.type === "Positive").length)} />
                <MiniStat label="Improvement" value={String(mySors.filter((s) => s.type === "Improvement").length)} />
                <MiniStat label="Open actions" value={String(openActions)} />
              </div>
            </div>
          </Card>

          <Card className="xl:col-span-2">
            <CardHeader title="Safety observations involving this employee" subtitle="Positive and improvement observations" />
            {mySors.length === 0 ? (
              <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title="No observation" description="No safety observation references this employee in the selected period." />
            ) : (
              <ul className="divide-y divide-line/70">
                {mySors.slice(0, 6).map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-ink">
                        {s.ref} · {s.category}
                      </p>
                      <p className="line-clamp-2 text-[11px] leading-4 text-ink2">{s.description}</p>
                      <p className="text-[10.5px] text-ink3">
                        {formatDate(s.date)} · {s.zone}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge tone={s.type === "Positive" ? "ok" : "warn"}>{s.type}</Badge>
                      <Badge tone={s.riskLevel === "High" || s.riskLevel === "Critical" ? "bad" : "neutral"}>{s.riskLevel}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="xl:col-span-3">
            <CardHeader title="Actions owned" subtitle="Corrective and preventive actions under this employee's responsibility" />
            <ul className="divide-y divide-line/70">
              {myActions.length === 0 && <li className="px-4 py-3 text-[11.5px] text-ink3">No action assigned.</li>}
              {myActions.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-2">
                  <Badge tone={a.status === "Overdue" ? "bad" : a.status === "Completed" ? "ok" : "brand"}>{a.status}</Badge>
                  <p className="min-w-0 flex-1 truncate text-[11.5px] text-ink">{a.title}</p>
                  <span className="text-[10.5px] text-ink3">due {formatDate(a.dueDate)}</span>
                  <div className="w-20">
                    <Progress value={a.progress} tone={a.progress >= 100 ? "ok" : "brand"} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "training" && (
        <div className="mt-2.5 grid gap-2.5 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Training history" subtitle="Sessions attended and completion status" />
            {myTrainings.length === 0 ? (
              <EmptyState icon={<GraduationCap className="h-5 w-5" />} title="No training session" description="This employee has not been registered in a session yet." />
            ) : (
              <ul className="divide-y divide-line/70">
                {myTrainings.map((t) => (
                  <li key={t.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-ink">{t.title}</p>
                      <p className="text-[10.5px] text-ink3">
                        {t.category} · {t.trainer} · {formatDate(t.date)} · {t.durationHours} h
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {t.skills.map((s) => (
                          <span key={s} className="rounded bg-surface2 px-1 py-0.5 text-[10px] text-ink2">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge tone={statusTone(t.status) as any}>{t.status}</Badge>
                      <span className="text-[10.5px] text-ink3 num">{t.completionRate}%</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Skill acquisition" subtitle="Assessed capability levels" />
            <div className="space-y-2.5 px-4 pb-4">
              {employee.skills.map((s) => (
                <div key={s.skill}>
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-ink2">{s.skill}</span>
                    <span className="font-semibold num text-ink">{s.value}</span>
                  </div>
                  <Progress value={s.value} tone={scoreTone(s.value)} className="mt-1" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "history" && (
        <Card className="mt-2.5">
          <CardHeader title="Activity history" subtitle="Chronological record of evaluations, observations, actions and training" />
          <ol className="px-4 pb-4">
            {[
              ...myAssessments.map((a) => ({ at: a.createdAt, icon: ClipboardCheck, label: `Behavioural assessment ${a.ref}`, detail: `${a.status} · score ${a.overall.toFixed(1)}/100`, tone: "text-brand" })),
              ...mySors.map((s) => ({ at: s.date, icon: ShieldCheck, label: `SOR ${s.ref} · ${s.type}`, detail: `${s.category} · ${s.riskLevel} risk`, tone: s.type === "Positive" ? "text-ok" : "text-warn" })),
              ...myActions.map((a) => ({ at: a.createdAt, icon: Target, label: `Action ${a.ref}`, detail: `${a.title} · ${a.status}`, tone: "text-ink2" })),
              ...myTrainings.map((t) => ({ at: t.date, icon: GraduationCap, label: t.title, detail: `${t.category} · ${t.status}`, tone: "text-[#a07d12]" })),
              { at: employee.hiredAt, icon: Award, label: "Joined the company", detail: `${employee.jobTitle} · ${team?.name} team`, tone: "text-ink3" },
            ]
              .sort((a, b) => b.at.localeCompare(a.at))
              .slice(0, 14)
              .map((item, i) => (
                <li key={`${item.label}-${i}`} className="relative flex gap-2.5 pb-3 last:pb-0">
                  <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface2", item.tone)}>
                    <item.icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1 border-b border-line/60 pb-2.5 last:border-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12px] font-medium text-ink">{item.label}</p>
                      <span className="shrink-0 text-[10.5px] text-ink3">{formatDate(item.at)}</span>
                    </div>
                    <p className="text-[11px] text-ink2">{item.detail}</p>
                  </div>
                </li>
              ))}
          </ol>
        </Card>
      )}

      <AssessmentModal open={assessmentOpen} onClose={() => setAssessmentOpen(false)} presetEmployeeId={employee.id} />
    </Page>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface2 px-2 py-1.5">
      <p className="text-[10px] uppercase tracking-wide text-ink3">{label}</p>
      <p className="text-[15px] font-semibold leading-tight text-ink num">{value}</p>
    </div>
  );
}
