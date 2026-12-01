import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, ClipboardCheck, Download, Eye, FileCheck2, Plus, ShieldAlert } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { Badge, Button, Card, CardHeader, Avatar, Progress, Segmented } from "../components/ui/primitives";
import { KpiCard } from "../components/ui/KpiCard";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { Tabs } from "../components/ui/Tabs";
import { Drawer } from "../components/ui/Overlays";
import { DataTable, type Column } from "../tables/DataTable";
import { DonutChart, PerformanceTrendChart, SkillsRadar, TeamComparisonChart } from "../charts";
import { useApp } from "../hooks/useApp";
import { teamById } from "../data/dataset";
import { RATING_CATEGORIES, RATING_SCALE } from "../data/reference";
import { behaviorDistribution, countBy, evaluationCoverage } from "../data/analytics";
import type { Assessment } from "../types";
import { cn, download, fmt1, formatDate, round1, scoreTone, statusTone, toCsv, TONE_STYLES } from "../utils/format";
import { AssessmentModal } from "../modals/AssessmentModal";

export default function Behavioral() {
  const { assessments, employees: emps, validateAssessment, pushToast, scopedEmployees, supervisors, teams } = useApp();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [tab, setTab] = React.useState("analytics");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [detail, setDetail] = React.useState<Assessment | null>(null);
  const [statusFilter, setStatusFilter] = React.useState("all");

  React.useEffect(() => {
    if (params.get("new") === "1") {
      setModalOpen(true);
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const validated = assessments.filter((a) => a.status === "Validated");
  const pending = assessments.filter((a) => a.status === "Pending validation");
  const drafts = assessments.filter((a) => a.status === "Draft");
  const avgScore = round1(validated.reduce((a, x) => a + x.overall, 0) / (validated.length || 1));
  const coverage = evaluationCoverage(scopedEmployees, assessments);
  const dist = behaviorDistribution(assessments);

  const categoryAverages = RATING_CATEGORIES.map((cat) => {
    const values: number[] = [];
    validated.forEach((a) =>
      cat.criteria.forEach((c) => {
        const s = a.scores[c.id]?.score;
        if (typeof s === "number") values.push(s * 20);
      })
    );
    return { id: cat.id, name: cat.name, value: round1(values.reduce((x, y) => x + y, 0) / (values.length || 1)) };
  });

  const criterionAverages = RATING_CATEGORIES.flatMap((cat) =>
    cat.criteria.map((c) => {
      const values = validated.map((a) => a.scores[c.id]?.score).filter((v): v is number => typeof v === "number");
      return { label: c.label, category: cat.name, value: round1((values.reduce((x, y) => x + y, 0) / (values.length || 1)) * 20), count: values.length };
    })
  ).sort((a, b) => b.value - a.value);

  const rows = [...assessments]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((a) => (statusFilter === "all" ? true : a.status === statusFilter));

  const exportAssessments = () => {
    const csv = [
      ["Reference", "Date", "Employee", "Evaluator", "Period", "Score", "Status"],
      ...rows.map((a) => [a.ref, a.createdAt, emps.find((e) => e.id === a.employeeId)?.name ?? "", supervisors.find((s) => s.id === a.evaluatorId)?.name ?? "", a.period, a.overall, a.status]),
    ];
    download("behavioural-assessments.csv", toCsv(csv));
    pushToast({ title: "Export ready", description: `${rows.length} assessments exported.`, tone: "success" });
  };

  const columns: Column<Assessment>[] = [
    { key: "createdAt", header: "Date", sortValue: (a) => a.createdAt, render: (a) => <span className="text-[11.5px] text-ink2">{formatDate(a.createdAt)}</span> },
    {
      key: "employee",
      header: "Employee",
      sortValue: (a) => emps.find((e) => e.id === a.employeeId)?.name ?? "",
      render: (a) => {
        const e = emps.find((x) => x.id === a.employeeId);
        return (
          <div className="flex items-center gap-2">
            <Avatar name={e?.name ?? "—"} size="xs" />
            <div>
              <p className="text-[12px] font-medium text-ink">{e?.name}</p>
              <p className="text-[10px] text-ink3">{teamById(e?.teamId ?? "")?.name} team</p>
            </div>
          </div>
        );
      },
    },
    { key: "evaluator", header: "Evaluator", sortValue: (a) => supervisors.find((s) => s.id === a.evaluatorId)?.name ?? "", render: (a) => <span className="text-[11.5px] text-ink2">{supervisors.find((s) => s.id === a.evaluatorId)?.name}</span> },
    { key: "overall", header: "Score", align: "right", sortValue: (a) => a.overall, render: (a) => (a.overall ? <ScoreBadge score={a.overall} size="sm" /> : <span className="text-[11px] text-ink3">—</span>) },
    { key: "period", header: "Period", sortValue: (a) => a.period, render: (a) => <span className="text-[11px] text-ink2">{a.period}</span> },
    { key: "status", header: "Status", sortValue: (a) => a.status, render: (a) => <Badge tone={statusTone(a.status) as any} dot>{a.status}</Badge> },
    { key: "comments", header: "Comments", render: (a) => <span className="line-clamp-1 max-w-[220px] text-[11px] text-ink3">{a.strengths || "—"}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (a) => (
        <Button size="sm" variant="ghost" className="h-7 px-1.5 text-[11px]" onClick={(ev) => { ev.stopPropagation(); setDetail(a); }}>
          <Eye className="h-3.5 w-3.5" /> View
        </Button>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Behavioural Assessments"
        subtitle="Structured evaluation of professional and safety behaviours."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={exportAssessments}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="primary" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New assessment
            </Button>
          </>
        }
      />

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Assessments" value={assessments.length} icon={<ClipboardCheck className="h-4 w-4" />} footer={<span>{drafts.length} draft · {validated.length} validated</span>} />
        <KpiCard label="Average behaviour score" value={fmt1(avgScore)} unit="/100" icon={<FileCheck2 className="h-4 w-4" />} />
        <KpiCard label="Coverage rate" value={`${coverage.rate}%`} icon={<CheckCircle2 className="h-4 w-4" />} footer={<span>{coverage.covered}/{coverage.total} employees</span>} />
        <KpiCard label="Pending validation" value={pending.length} icon={<ShieldAlert className="h-4 w-4" />} footer={<span>Waiting for manager approval</span>} onClick={() => { setTab("register"); setStatusFilter("Pending validation"); }} />
        <KpiCard label="Ratings below standard" value={validated.reduce((a, x) => a + Object.values(x.scores).filter((s) => (s.score ?? 3) <= 2).length, 0)} icon={<AlertCircle className="h-4 w-4" />} footer={<span>Criteria scored 1 or 2</span>} />
      </div>

      <Card className="mt-2.5 overflow-hidden">
        <Tabs
          className="px-2"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "analytics", label: "Analytics" },
            { key: "register", label: "Assessment register", count: assessments.length },
            { key: "validation", label: "Pending validation", count: pending.length },
          ]}
        />

        {tab === "analytics" && (
          <div className="grid gap-2.5 p-2.5 xl:grid-cols-3">
            <Card>
              <CardHeader title="Score distribution" subtitle="Validated assessments by band" />
              <div className="px-3 pb-3">
                <DonutChart data={dist} height={170} centerValue={String(dist.reduce((a, d) => a + d.value, 0))} centerLabel="assessments" />
                <p className="mt-2 text-center text-[10px] text-ink3">Bands: excellent ≥ 85 · good 75–84 · satisfactory 60–74 · needs improvement 45–59 · critical &lt; 45</p>
              </div>
            </Card>
            <Card className="xl:col-span-2">
              <CardHeader title="Category averages" subtitle="Average score per behavioural category (0–100)" />
              <div className="space-y-2.5 px-4 pb-4">
                {categoryAverages.map((c) => {
                  const tone = scoreTone(c.value);
                  return (
                    <div key={c.id}>
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="text-ink2">{c.name}</span>
                        <span className={cn("font-semibold num", TONE_STYLES[tone].text)}>{c.value.toFixed(1)}</span>
                      </div>
                      <Progress value={c.value} tone={tone} className="mt-1" />
                    </div>
                  );
                })}
              </div>
            </Card>
            <Card>
              <CardHeader title="Team comparison" subtitle="Average behavioural score" />
              <div className="px-2 pb-3">
                <TeamComparisonChart
                  data={teams.map((t) => {
                    const list = validated.filter((a) => emps.find((e) => e.id === a.employeeId)?.teamId === t.id);
                    return { name: t.name, value: list.length ? round1(list.reduce((x, a) => x + a.overall, 0) / list.length) : 0 };
                  })}
                  height={220}
                />
              </div>
            </Card>
            <Card>
              <CardHeader title="Behavioural profile" subtitle="Average scores across the 5 categories" />
              <div className="px-2 pb-3">
                <SkillsRadar data={categoryAverages.map((c) => ({ skill: c.name.split(" ")[0], value: c.value }))} height={220} />
              </div>
            </Card>
            <Card>
              <CardHeader title="Strongest criteria" subtitle="Highest average ratings" action={<Badge tone="ok">Top 5</Badge>} />
              <ul className="divide-y divide-line/70">
                {criterionAverages.slice(0, 5).map((c) => (
                  <li key={c.label} className="flex items-center justify-between gap-2 px-4 py-1.5">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-ink">{c.label}</p>
                      <p className="text-[10px] text-ink3">{c.category}</p>
                    </div>
                    <ScoreBadge score={c.value} size="sm" />
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="xl:col-span-3">
              <CardHeader title="Criteria requiring reinforcement" subtitle="Lowest average ratings — candidate coaching priorities" />
              <div className="grid gap-1 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
                {criterionAverages.slice(-5).reverse().map((c) => (
                  <div key={c.label} className="flex items-center justify-between gap-2 rounded-lg border border-line px-2.5 py-1.5">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-ink">{c.label}</p>
                      <p className="text-[10px] text-ink3">{c.category}</p>
                    </div>
                    <ScoreBadge score={c.value} size="sm" />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {tab === "register" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
              <Segmented
                size="sm"
                options={[
                  { value: "all", label: "All" },
                  { value: "Draft", label: "Draft" },
                  { value: "Pending validation", label: "Pending" },
                  { value: "Validated", label: "Validated" },
                ]}
                value={statusFilter}
                onChange={setStatusFilter}
              />
              <span className="text-[11px] text-ink3">{rows.length} assessment(s)</span>
            </div>
            <DataTable
              columns={columns}
              data={rows}
              rowKey={(a) => a.id}
              pageSize={10}
              onRowClick={(a) => setDetail(a)}
              mobileCard={(a) => {
                const e = emps.find((x) => x.id === a.employeeId);
                return (
                  <div className="flex items-center gap-2.5">
                    <Avatar name={e?.name ?? "—"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-ink">{e?.name}</p>
                      <p className="text-[10.5px] text-ink3">{a.period} · {formatDate(a.createdAt)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <ScoreBadge score={a.overall} size="sm" />
                      <Badge tone={statusTone(a.status) as any}>{a.status}</Badge>
                    </div>
                  </div>
                );
              }}
            />
          </>
        )}

        {tab === "validation" && (
          <div className="divide-y divide-line/70">
            {pending.length === 0 && <p className="px-4 py-8 text-center text-[12.5px] text-ink2">No assessment is waiting for validation.</p>}
            {pending.map((a) => {
              const e = emps.find((x) => x.id === a.employeeId);
              return (
                <div key={a.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={e?.name ?? "—"} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium text-ink">{e?.name} · {a.ref}</p>
                      <p className="text-[10.5px] text-ink3">
                        {a.period} · submitted {a.submittedAt ? formatDate(a.submittedAt) : "—"} · evaluator {supervisors.find((s) => s.id === a.evaluatorId)?.name}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ScoreBadge score={a.overall} size="sm" />
                    <Button size="sm" variant="ghost" onClick={() => setDetail(a)}>
                      Review
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => validateAssessment(a.id)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Validate
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <AssessmentModal open={modalOpen} onClose={() => setModalOpen(false)} />

      <AssessmentDetailDrawer
        assessment={detail}
        onClose={() => setDetail(null)}
        onValidate={(id) => {
          validateAssessment(id);
          setDetail(null);
        }}
      />
    </Page>
  );
}

function AssessmentDetailDrawer({
  assessment,
  onClose,
  onValidate,
}: {
  assessment: Assessment | null;
  onClose: () => void;
  onValidate: (id: string) => void;
}) {
  const { employees: emps, supervisors } = useApp();
  if (!assessment) return null;
  const emp = emps.find((e) => e.id === assessment.employeeId);
  const evaluator = supervisors.find((s) => s.id === assessment.evaluatorId);
  return (
    <Drawer
      open={!!assessment}
      onClose={onClose}
      width="max-w-2xl"
      title={
        <div className="flex items-center gap-2">
          <h2 className="text-[14.5px] font-semibold text-ink">{assessment.ref}</h2>
          <Badge tone={statusTone(assessment.status) as any} dot>{assessment.status}</Badge>
          <ScoreBadge score={assessment.overall} size="sm" />
        </div>
      }
      subtitle={`${emp?.name} · ${assessment.period} · evaluator ${evaluator?.name}`}
      footer={
        <>
          <span className="text-[11px] text-ink3">Created {formatDate(assessment.createdAt)}</span>
          {assessment.status === "Pending validation" ? (
            <Button size="sm" variant="primary" onClick={() => onValidate(assessment.id)}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Validate assessment
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={onClose}>Close</Button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        {RATING_CATEGORIES.map((cat) => (
          <div key={cat.id} className="overflow-hidden rounded-xl border border-line">
            <div className="flex items-center justify-between border-b border-line bg-surface2 px-3 py-1.5">
              <p className="text-[12px] font-semibold text-ink">{cat.name}</p>
              <span className="text-[10.5px] text-ink3">{cat.criteria.length} criteria</span>
            </div>
            <ul className="divide-y divide-line/70">
              {cat.criteria.map((c) => {
                const entry = assessment.scores[c.id];
                const value = entry?.score;
                const label = RATING_SCALE.find((s) => s.value === value)?.label;
                return (
                  <li key={c.id} className="px-3 py-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11.5px] font-medium text-ink">{c.label}</p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {typeof value === "number" ? (
                          <>
                            <span className={cn("text-[11px] font-semibold num", value <= 2 ? "text-bad" : value === 3 ? "text-ink2" : "text-ok")}>
                              {value}/5
                            </span>
                            <span className="text-[10px] text-ink3">{label}</span>
                          </>
                        ) : (
                          <Badge tone="neutral">N/A</Badge>
                        )}
                      </div>
                    </div>
                    {entry?.evidence && <p className="mt-0.5 text-[10.5px] leading-4 text-ink2">{entry.evidence}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { label: "Strengths", value: assessment.strengths },
            { label: "Areas for improvement", value: assessment.improvements },
            { label: "Recommended actions", value: assessment.recommendedActions },
            { label: "Employee feedback", value: assessment.employeeFeedback },
            { label: "Factual justification", value: assessment.justification },
          ].map((b) => (
            <div key={b.label} className={cn("rounded-lg border border-line p-2.5", b.label === "Factual justification" && "sm:col-span-2")}>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-ink3">{b.label}</p>
              <p className="mt-0.5 text-[11.5px] leading-5 text-ink">{b.value || "—"}</p>
            </div>
          ))}
        </div>
      </div>
    </Drawer>
  );
}
