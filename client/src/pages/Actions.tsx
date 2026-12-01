import React from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock, Download, Eye, KanbanSquare, ListChecks, Plus, RotateCcw, Table2 } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { FiltersBar } from "../components/domain/FiltersBar";
import { Badge, Button, Card, CardHeader, Segmented, SearchInput, Select, Avatar, Progress, EmptyState } from "../components/ui/primitives";
import { KpiCard } from "../components/ui/KpiCard";
import { DataTable, type Column } from "../tables/DataTable";
import { DonutChart } from "../charts";
import { useApp } from "../hooks/useApp";
import { actionStats } from "../data/analytics";
import { sorById, teamById } from "../data/dataset";
import type { ActionPlan, ActionPriority, ActionStatus } from "../types";
import { cn, daysUntil, download, formatDate, statusTone, toCsv } from "../utils/format";
import { ActionDetailDrawer, ActionModal } from "../modals/ActionModal";

const PRIORITY_TONE: Record<ActionPriority, "ok" | "brand" | "warn" | "bad"> = { Low: "ok", Medium: "brand", High: "warn", Critical: "bad" };
const STATUSES: ActionStatus[] = ["New", "In progress", "Pending verification", "Completed", "Overdue"];

export default function Actions() {
  const { scopedActions, pushToast, actions, employees } = useApp();
  const [params, setParams] = useSearchParams();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [detail, setDetail] = React.useState<ActionPlan | null>(null);
  const [view, setView] = React.useState<"table" | "kanban">("table");
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [priority, setPriority] = React.useState("all");
  const [owner, setOwner] = React.useState("all");

  React.useEffect(() => {
    if (params.get("new") === "1") {
      setCreateOpen(true);
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
    const focus = params.get("focus");
    if (focus) {
      const found = actions.find((a) => a.id === focus);
      if (found) setDetail(found);
      const next = new URLSearchParams(params);
      next.delete("focus");
      setParams(next, { replace: true });
    }
  }, [params, setParams, actions]);

  const stats = actionStats(scopedActions);
  const sortedActions = [...scopedActions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = sortedActions.filter((a) => {
    const q = search.trim().toLowerCase();
    if (q && !`${a.ref} ${a.title} ${a.description}`.toLowerCase().includes(q)) return false;
    if (status !== "all" && a.status !== status) return false;
    if (priority !== "all" && a.priority !== priority) return false;
    if (owner !== "all" && a.ownerId !== owner) return false;
    return true;
  });

  const exportActions = () => {
    const csv = [
      ["Reference", "Title", "Linked SOR", "Team", "Owner", "Priority", "Created", "Due", "Status", "Progress"],
      ...rows.map((a) => [a.ref, a.title, a.sorId ? sorById(a.sorId)?.ref ?? "" : "", teamById(a.teamId)?.name ?? "", employees.find((e) => e.id === a.ownerId)?.name ?? "", a.priority, a.createdAt, a.dueDate, a.status, `${a.progress}%`]),
    ];
    download("action-plans.csv", toCsv(csv));
    pushToast({ title: "Actions exported", description: `${rows.length} action plans written to CSV.`, tone: "success" });
  };

  const columns: Column<ActionPlan>[] = [
    { key: "ref", header: "ID", sortValue: (a) => a.ref, render: (a) => <span className="text-[11.5px] font-medium num text-ink">{a.ref}</span> },
    {
      key: "title",
      header: "Description",
      sortValue: (a) => a.title,
      render: (a) => (
        <div className="min-w-0 max-w-[260px]">
          <p className="truncate text-[11.5px] font-medium text-ink">{a.title}</p>
          <p className="truncate text-[10px] text-ink3">{sorById(a.sorId ?? "")?.ref ? `Linked ${sorById(a.sorId ?? "")?.ref} · created ${formatDate(a.createdAt, { day: "2-digit", month: "short" })}` : `Improvement plan · created ${formatDate(a.createdAt, { day: "2-digit", month: "short" })}`}</p>
        </div>
      ),
    },
    { key: "team", header: "Team", sortValue: (a) => teamById(a.teamId)?.name ?? "", render: (a) => <Badge tone="neutral">{teamById(a.teamId)?.name}</Badge> },
    {
      key: "owner",
      header: "Owner",
      sortValue: (a) => employees.find((e) => e.id === a.ownerId)?.name ?? "",
      render: (a) => (
        <div className="flex items-center gap-1.5">
          <Avatar name={employees.find((e) => e.id === a.ownerId)?.name ?? "—"} size="xs" />
          <span className="text-[11px] text-ink2">{employees.find((e) => e.id === a.ownerId)?.name}</span>
        </div>
      ),
    },
    { key: "priority", header: "Priority", sortValue: (a) => ["Low", "Medium", "High", "Critical"].indexOf(a.priority), render: (a) => <Badge tone={PRIORITY_TONE[a.priority]} dot>{a.priority}</Badge> },
    {
      key: "dueDate",
      header: "Due date",
      sortValue: (a) => a.dueDate,
      render: (a) => {
        const days = daysUntil(a.dueDate);
        return (
          <span className={cn("text-[11px] num", days < 0 && a.status !== "Completed" ? "font-medium text-bad" : "text-ink2")}>
            {formatDate(a.dueDate, { day: "2-digit", month: "short" })}
            {days < 0 && a.status !== "Completed" && <span className="ml-1 text-[10px]">({Math.abs(days)}d)</span>}
          </span>
        );
      },
    },
    { key: "status", header: "Status", sortValue: (a) => a.status, render: (a) => <Badge tone={statusTone(a.status) as any} dot>{a.status}</Badge> },
    {
      key: "progress",
      header: "Progress",
      align: "right",
      sortValue: (a) => a.progress,
      render: (a) => (
        <div className="flex items-center justify-end gap-1.5">
          <div className="w-14">
            <Progress value={a.progress} tone={a.progress >= 100 ? "ok" : a.progress > 50 ? "brand" : "warn"} height="h-1" />
          </div>
          <span className="w-7 text-right text-[10.5px] text-ink3 num">{a.progress}%</span>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (a) => (
        <Button size="sm" variant="ghost" className="h-7 px-1.5 text-[11px]" onClick={(ev) => { ev.stopPropagation(); setDetail(a); }}>
          <Eye className="h-3.5 w-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Action Plans"
        subtitle="Corrective and preventive actions, ownership and closure."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={exportActions}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New action
            </Button>
          </>
        }
      >
        <FiltersBar showSupervisor={false} />
      </PageHeader>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Total actions" value={stats.total} icon={<ListChecks className="h-4 w-4" />} footer={<span>{stats.pendingVerification} pending verification</span>} />
        <KpiCard label="Open" value={stats.open} icon={<Clock className="h-4 w-4" />} footer={<span>{scopedActions.filter((a) => a.status === "In progress").length} in progress</span>} />
        <KpiCard label="Completed" value={stats.completed} icon={<CheckCircle2 className="h-4 w-4" />} footer={<span>{stats.closureRate}% closure rate</span>} />
        <KpiCard label="Overdue" value={stats.overdue} icon={<AlertTriangle className="h-4 w-4" />} footer={<span>past the due date</span>} onClick={() => { setStatus("Overdue"); setView("table"); }} />
        <KpiCard label="Closure rate" value={`${stats.closureRate}%`} icon={<CheckCircle2 className="h-4 w-4" />} footer={<span>{stats.completed}/{stats.total} closed</span>} />
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-4">
        <Card className="xl:col-span-3 overflow-hidden">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search action or reference…" />
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 w-[150px] text-[12px]">
              <option value="all">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="h-8 w-[130px] text-[12px]">
              <option value="all">All priorities</option>
              {(["Critical", "High", "Medium", "Low"] as ActionPriority[]).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
            <Select value={owner} onChange={(e) => setOwner(e.target.value)} className="h-8 w-[168px] text-[12px]">
              <option value="all">All owners</option>
              {[...new Set(scopedActions.map((a) => a.ownerId).filter((id): id is string => Boolean(id)))].map((id) => (
                <option key={id} value={id}>
                  {employees.find((e) => e.id === id)?.name ?? ""}
                </option>
              ))}
            </Select>
            {(search || status !== "all" || priority !== "all" || owner !== "all") && (
              <Button size="sm" variant="ghost" className="h-8" onClick={() => { setSearch(""); setStatus("all"); setPriority("all"); setOwner("all"); }}>
                <RotateCcw className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
            <div className="ml-auto flex items-center gap-1.5">
              <span className="text-[11px] text-ink3">{rows.length} result(s)</span>
              <Segmented
                size="sm"
                options={[
                  { value: "table", label: "Table" },
                  { value: "kanban", label: "Kanban" },
                ]}
                value={view}
                onChange={setView}
              />
            </div>
          </div>

          {view === "table" ? (
            <DataTable
              columns={columns}
              data={rows}
              rowKey={(a) => a.id}
              pageSize={10}
              compact
              onRowClick={(a) => setDetail(a)}
              mobileCard={(a) => (
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-semibold text-ink">{a.title}</p>
                      <p className="text-[10.5px] text-ink3">{a.ref} · {teamById(a.teamId)?.name} · due {formatDate(a.dueDate)}</p>
                    </div>
                    <Badge tone={PRIORITY_TONE[a.priority]}>{a.priority}</Badge>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Badge tone={statusTone(a.status) as any}>{a.status}</Badge>
                    <Progress value={a.progress} tone={a.progress >= 100 ? "ok" : "brand"} />
                    <span className="text-[10px] text-ink3 num">{a.progress}%</span>
                  </div>
                </div>
              )}
            />
          ) : (
            <div className="grid gap-2 overflow-x-auto p-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              {STATUSES.map((st) => {
                const items = rows.filter((a) => a.status === st);
                return (
                  <div key={st} className="min-w-[180px] rounded-lg bg-surface2 p-1.5">
                    <div className="mb-1.5 flex items-center justify-between px-1">
                      <span className="text-[11px] font-semibold text-ink">{st}</span>
                      <span className="rounded bg-surface px-1 text-[10px] font-semibold text-ink3 num">{items.length}</span>
                    </div>
                    <div className="space-y-1.5">
                      {items.slice(0, 6).map((a) => (
                        <button
                          key={a.id}
                          onClick={() => setDetail(a)}
                          className="w-full rounded-lg border border-line bg-surface p-2 text-left transition-shadow hover:shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[9.5px] font-semibold uppercase tracking-wide text-ink3">{a.ref}</span>
                            <Badge tone={PRIORITY_TONE[a.priority]}>{a.priority}</Badge>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] font-medium leading-4 text-ink">{a.title}</p>
                          <p className="mt-0.5 text-[9.5px] text-ink3">{teamById(a.teamId)?.name} · {formatDate(a.dueDate, { day: "2-digit", month: "short" })}</p>
                          <Progress value={a.progress} tone={a.progress >= 100 ? "ok" : "brand"} height="h-1" className="mt-1" />
                        </button>
                      ))}
                      {items.length === 0 && <p className="px-1 py-3 text-center text-[10.5px] text-ink3">Empty</p>}
                      {items.length > 6 && <p className="px-1 text-center text-[10px] text-ink3">+{items.length - 6} more</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-2.5">
          <Card>
            <CardHeader title="By status" subtitle="Workflow distribution" />
            <div className="px-3 pb-3">
              <DonutChart data={stats.byStatus} height={168} centerLabel="actions" />
            </div>
          </Card>
          <Card>
            <CardHeader title="By priority" subtitle="Risk-based prioritisation" />
            <div className="space-y-2 px-4 pb-4">
              {stats.byPriority.map((p) => (
                <div key={p.name}>
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-ink2">{p.name}</span>
                    <span className="font-semibold num text-ink">{p.value}</span>
                  </div>
                  <Progress value={stats.total ? (p.value / stats.total) * 100 : 0} tone={p.name === "Critical" || p.name === "High" ? "bad" : p.name === "Medium" ? "warn" : "ok"} className="mt-1" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {rows.length === 0 && (
        <Card className="mt-2.5">
          <EmptyState icon={<ListChecks className="h-5 w-5" />} title="No action matches the filters" description="Clear the filters or create a new corrective action." action={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>New action</Button>} />
        </Card>
      )}

      <ActionModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <ActionDetailDrawer action={detail} onClose={() => setDetail(null)} />
    </Page>
  );
}
