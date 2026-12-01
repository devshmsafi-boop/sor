import React from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Download, GraduationCap, Plus, Sparkles, Users } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { FiltersBar } from "../components/domain/FiltersBar";
import { Badge, Button, Card, CardHeader, Segmented, SearchInput, Select, Avatar, Progress } from "../components/ui/primitives";
import { KpiCard } from "../components/ui/KpiCard";
import { Tabs } from "../components/ui/Tabs";
import { DataTable, type Column } from "../tables/DataTable";
import { DonutChart } from "../charts";
import { useApp } from "../hooks/useApp";
import { teamById } from "../data/dataset";
import { trainingStats } from "../data/analytics";
import type { TrainingCategory, TrainingSession } from "../types";
import { cn, download, formatDate, scoreTone, statusTone, toCsv, TONE_STYLES } from "../utils/format";
import { TrainingCreateModal, TrainingDetailModal } from "../modals/TrainingModal";

const CATEGORIES: TrainingCategory[] = ["HSE", "Technical", "Behavioral", "Operational", "Leadership"];

export default function Training() {
  const { trainings, scopedEmployees, pushToast, employees: emps, updateTrainingStatus } = useApp();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = React.useState("sessions");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [detail, setDetail] = React.useState<TrainingSession | null>(null);
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [calendarMonth, setCalendarMonth] = React.useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [profileEmployee, setProfileEmployee] = React.useState(emps[0]?.id ?? "");

  React.useEffect(() => {
    if (params.get("new") === "1") {
      setCreateOpen(true);
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const stats = trainingStats(trainings, scopedEmployees);
  const sortedTrainings = [...trainings].sort((a, b) => b.date.localeCompare(a.date));
  const rows = sortedTrainings.filter((t) => {
    const q = search.trim().toLowerCase();
    if (q && !`${t.title} ${t.trainer} ${t.ref}`.toLowerCase().includes(q)) return false;
    if (category !== "all" && t.category !== category) return false;
    if (status !== "all" && t.status !== status) return false;
    return true;
  });

  const byCategory = CATEGORIES.map((c) => ({ name: c, value: trainings.filter((t) => t.category === c).length }));

  const exportTrainings = () => {
    const csv = [
      ["Reference", "Title", "Category", "Trainer", "Date", "Duration (h)", "Team", "Participants", "Status", "Completion"],
      ...rows.map((t) => [t.ref, t.title, t.category, t.trainer, t.date, t.durationHours, teamById(t.teamId)?.name ?? "", t.participantIds.length, t.status, `${t.completionRate}%`]),
    ];
    download("training-sessions.csv", toCsv(csv));
    pushToast({ title: "Training export ready", description: `${rows.length} sessions exported.`, tone: "success" });
  };

  const columns: Column<TrainingSession>[] = [
    { key: "title", header: "Session", sortValue: (t) => t.title, render: (t) => (
      <div className="min-w-0 max-w-[260px]">
        <p className="truncate text-[12px] font-medium text-ink">{t.title}</p>
        <p className="truncate text-[10.5px] text-ink3">{t.ref} · {t.trainer}</p>
      </div>
    ) },
    { key: "category", header: "Category", sortValue: (t) => t.category, render: (t) => <Badge tone={t.category === "HSE" ? "ok" : t.category === "Leadership" ? "brand" : "neutral"}>{t.category}</Badge> },
    { key: "date", header: "Date", sortValue: (t) => t.date, render: (t) => <span className="text-[11px] text-ink2">{formatDate(t.date)}</span> },
    { key: "team", header: "Team", sortValue: (t) => teamById(t.teamId)?.name ?? "", render: (t) => <span className="text-[11px] text-ink2">{teamById(t.teamId)?.name}</span> },
    { key: "participants", header: "Participants", align: "right", sortValue: (t) => t.participantIds.length, render: (t) => <span className="num text-[11.5px] text-ink">{t.participantIds.length}</span> },
    { key: "duration", header: "Duration", align: "right", sortValue: (t) => t.durationHours, render: (t) => <span className="num text-[11px] text-ink3">{t.durationHours} h</span> },
    { key: "status", header: "Status", sortValue: (t) => t.status, render: (t) => <Badge tone={statusTone(t.status) as any} dot>{t.status}</Badge> },
    {
      key: "completion",
      header: "Completion",
      align: "right",
      sortValue: (t) => t.completionRate,
      render: (t) => (
        <div className="flex items-center justify-end gap-1.5">
          <div className="w-12"><Progress value={t.completionRate} tone={t.completionRate > 85 ? "ok" : t.completionRate > 40 ? "brand" : "warn"} height="h-1" /></div>
          <span className="w-7 text-right text-[10.5px] text-ink3 num">{t.completionRate}%</span>
        </div>
      ),
    },
  ];

  /* ------------------------------ calendar ---------------------------- */
  const monthStart = calendarMonth;
  const startWeekday = (monthStart.getDay() + 6) % 7;
  const daysInMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: startWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(monthStart.getFullYear(), monthStart.getMonth(), i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const sessionsFor = (d: Date) => trainings.filter((t) => t.date === d.toISOString().slice(0, 10));

  /* --------------------------- employee profile ----------------------- */
  const employeeTrainings = trainings.filter((t) => t.participantIds.includes(profileEmployee));
  const profileEmployeeObj = emps.find((e) => e.id === profileEmployee);

  return (
    <Page>
      <PageHeader
        title="Training & Development"
        subtitle="Sessions, skills acquisition and certification compliance."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={exportTrainings}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Schedule session
            </Button>
          </>
        }
      >
        <FiltersBar showSupervisor={false} />
      </PageHeader>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Total sessions" value={stats.total} icon={<GraduationCap className="h-4 w-4" />} footer={<span>{stats.completedSessions} completed</span>} />
        <KpiCard label="Employees trained" value={stats.trained} icon={<Users className="h-4 w-4" />} footer={<span>distinct participants</span>} />
        <KpiCard label="Completion rate" value={`${stats.completionRate}%`} icon={<Sparkles className="h-4 w-4" />} footer={<span>{stats.hours} training hours delivered</span>} />
        <KpiCard label="Sessions upcoming" value={stats.upcoming} icon={<CalendarDays className="h-4 w-4" />} footer={<span>{stats.mandatory} mandatory sessions</span>} />
        <KpiCard label="Skills developed" value={stats.skills} icon={<Sparkles className="h-4 w-4" />} footer={<span>distinct competencies covered</span>} />
      </div>

      <Card className="mt-2.5 overflow-hidden">
        <Tabs
          className="px-2"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "sessions", label: "Sessions", count: trainings.length },
            { key: "calendar", label: "Calendar" },
            { key: "profile", label: "Employee profile" },
            { key: "analytics", label: "Analytics" },
          ]}
        />

        {tab === "sessions" && (
          <>
            <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search session or trainer…" />
              <Segmented
                size="sm"
                options={[{ value: "all", label: "All" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
                value={category}
                onChange={setCategory}
              />
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 w-[148px] text-[12px]">
                <option value="all">All statuses</option>
                {["Completed", "In progress", "Scheduled", "Expired", "Cancelled"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <span className="ml-auto text-[11px] text-ink3">{rows.length} session(s)</span>
            </div>
            <DataTable
              columns={columns}
              data={rows}
              rowKey={(t) => t.id}
              pageSize={10}
              onRowClick={(t) => setDetail(t)}
              mobileCard={(t) => (
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-semibold text-ink">{t.title}</p>
                      <p className="text-[10.5px] text-ink3">{t.category} · {formatDate(t.date)} · {t.participantIds.length} participants</p>
                    </div>
                    <Badge tone={statusTone(t.status) as any}>{t.status}</Badge>
                  </div>
                  <Progress value={t.completionRate} tone={t.completionRate > 85 ? "ok" : "brand"} className="mt-1.5" />
                </div>
              )}
            />
          </>
        )}

        {tab === "calendar" && (
          <div className="p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
                <p className="ml-1 text-[13px] font-semibold text-ink">
                  {calendarMonth.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
                </p>
              </div>
              <Badge tone="neutral">{trainings.filter((t) => t.date.startsWith(calendarMonth.toISOString().slice(0, 7))).length} sessions this month</Badge>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-ink3">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((d, i) => {
                if (!d) return <div key={`empty-${i}`} className="min-h-[72px] rounded-lg bg-surface2/40" />;
                const sessions = sessionsFor(d);
                const isToday = d.toDateString() === new Date().toDateString();
                return (
                  <div key={d.toISOString()} className={cn("min-h-[72px] rounded-lg border p-1", isToday ? "border-brand/50 bg-brandsoft/40" : "border-line bg-surface")}>
                    <p className={cn("mb-0.5 text-[10px] font-semibold num", isToday ? "text-brand" : "text-ink3")}>{d.getDate()}</p>
                    <div className="space-y-0.5">
                      {sessions.slice(0, 2).map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setDetail(s)}
                          className={cn(
                            "block w-full truncate rounded px-1 py-0.5 text-left text-[9px] font-medium",
                            s.status === "Completed" ? "bg-oksoft text-ok" : s.status === "Scheduled" ? "bg-brandsoft text-brand" : "bg-warnsoft text-warn"
                          )}
                          title={s.title}
                        >
                          {s.title}
                        </button>
                      ))}
                      {sessions.length > 2 && <p className="px-1 text-[8.5px] text-ink3">+{sessions.length - 2}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "profile" && (
          <div className="grid gap-3 p-3 lg:grid-cols-[260px_1fr]">
            <Card>
              <CardHeader title="Employee" subtitle="Select a profile" />
              <div className="px-3 pb-3">
                <Select value={profileEmployee} onChange={(e) => setProfileEmployee(e.target.value)}>
                  {emps.map((e) => (
                    <option key={e.id} value={e.id}>{e.name} — {e.badge}</option>
                  ))}
                </Select>
                {profileEmployeeObj && (
                  <div className="mt-3 flex items-center gap-2 border-t border-line pt-2.5">
                    <Avatar name={profileEmployeeObj.name} size="md" />
                    <div>
                      <p className="text-[12px] font-medium text-ink">{profileEmployeeObj.name}</p>
                      <p className="text-[10.5px] text-ink3">{profileEmployeeObj.jobTitle}</p>
                    </div>
                  </div>
                )}
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  {[
                    { label: "Completed", value: employeeTrainings.filter((t) => t.status === "Completed").length },
                    { label: "Upcoming", value: employeeTrainings.filter((t) => t.status === "Scheduled").length },
                    { label: "Required", value: employeeTrainings.filter((t) => t.required).length },
                    { label: "Expired", value: employeeTrainings.filter((t) => t.status === "Expired").length },
                  ].map((s) => (
                    <div key={s.label} className="rounded-lg border border-line bg-surface2 px-2 py-1.5 text-center">
                      <p className="text-[9.5px] uppercase tracking-wide text-ink3">{s.label}</p>
                      <p className="text-[15px] font-semibold leading-tight text-ink num">{s.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
            <div className="space-y-2.5">
              <Card>
                <CardHeader title="Training history" subtitle={`${employeeTrainings.length} sessions for this employee`} />
                <div className="divide-y divide-line/70">
                  {employeeTrainings.map((t) => (
                    <button key={t.id} onClick={() => setDetail(t)} className="flex w-full items-start justify-between gap-2 px-4 py-2 text-left hover:bg-surface2">
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-medium text-ink">{t.title}</p>
                        <p className="text-[10.5px] text-ink3">{t.category} · {formatDate(t.date)} · {t.durationHours} h</p>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {t.skills.map((s) => (
                            <span key={s} className="rounded bg-surface2 px-1 text-[9.5px] text-ink2">{s}</span>
                          ))}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge tone={statusTone(t.status) as any}>{t.status}</Badge>
                        <span className="text-[10px] text-ink3 num">{t.completionRate}%</span>
                      </div>
                    </button>
                  ))}
                  {employeeTrainings.length === 0 && <p className="px-4 py-4 text-[11.5px] text-ink3">No session registered for this employee.</p>}
                </div>
              </Card>
              {profileEmployeeObj && (
                <Card>
                  <CardHeader title="Skills acquired" subtitle="Capability levels from training and assessment" />
                  <div className="space-y-2 px-4 pb-4">
                    {profileEmployeeObj.skills.map((s) => (
                      <div key={s.skill}>
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="text-ink2">{s.skill}</span>
                          <span className={cn("font-semibold num", TONE_STYLES[scoreTone(s.value)].text)}>{s.value}</span>
                        </div>
                        <Progress value={s.value} tone={scoreTone(s.value)} className="mt-1" />
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          </div>
        )}

        {tab === "analytics" && (
          <div className="grid gap-2.5 p-2.5 lg:grid-cols-2">
            <Card>
              <CardHeader title="Sessions by category" subtitle="Distribution across the 5 development axes" />
              <div className="px-3 pb-3">
                <DonutChart data={byCategory} height={200} centerLabel="sessions" />
              </div>
            </Card>
            <Card>
              <CardHeader title="Status overview" subtitle="Session lifecycle" />
              <div className="px-3 pb-3">
                <DonutChart
                  data={["Completed", "In progress", "Scheduled", "Expired"].map((s) => ({ name: s, value: trainings.filter((t) => t.status === s).length }))}
                  height={200}
                  centerLabel="sessions"
                />
              </div>
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader title="Sessions requiring attention" subtitle="Expired or low completion sessions" />
              <div className="divide-y divide-line/70">
                {trainings.filter((t) => t.status === "Expired" || t.completionRate < 60).slice(0, 6).map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 px-4 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-ink">{t.title}</p>
                      <p className="text-[10.5px] text-ink3">{t.category} · {teamById(t.teamId)?.name} · {formatDate(t.date)}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10.5px] text-ink3 num">{t.completionRate}%</span>
                      <Badge tone={statusTone(t.status) as any}>{t.status}</Badge>
                      <Button size="sm" variant="secondary" className="h-7 text-[11px]" onClick={() => updateTrainingStatus(t.id, "Scheduled")}>
                        Replan
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </Card>

      <TrainingCreateModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <TrainingDetailModal session={detail} onClose={() => setDetail(null)} onScheduleFollowUp={() => { setDetail(null); setCreateOpen(true); }} />
    </Page>
  );
}
