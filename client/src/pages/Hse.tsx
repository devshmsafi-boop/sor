import React from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ClipboardList, Download, Eye, Plus, ShieldCheck, Star, TrendingUp } from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { FiltersBar } from "../components/domain/FiltersBar";
import { Badge, Button, Card, CardHeader, Segmented, SearchInput, Select, Avatar } from "../components/ui/primitives";
import { KpiCard } from "../components/ui/KpiCard";
import { Tabs } from "../components/ui/Tabs";
import { DataTable, type Column } from "../tables/DataTable";
import { DonutChart, StackedBarChart, TeamComparisonChart } from "../charts";
import { useApp } from "../hooks/useApp";
import { observerName, teamById } from "../data/dataset";
import { countBy, hseSummary, sorByMonth, sorByTeam } from "../data/analytics";
import type { RiskLevel, SorCategory, SorObservation, SorStatus } from "../types";
import { cn, download, formatDate, statusTone, toCsv } from "../utils/format";
import { exportBaseSorToXlsx, exportSyntheseToXlsx } from "../utils/excelExport";
import { SorCreateModal, SorDetailDrawer } from "../modals/SorModal";

export default function Hse() {
  const { scopedSors, scopedActions, pushToast, sors, employees, reference } = useApp();
  const [params, setParams] = useSearchParams();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [detail, setDetail] = React.useState<SorObservation | null>(null);
  const [tab, setTab] = React.useState("register");
  const [search, setSearch] = React.useState("");
  const [type, setType] = React.useState("all");
  const [category, setCategory] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [risk, setRisk] = React.useState("all");

  React.useEffect(() => {
    if (params.get("new") === "1") {
      setModalOpen(true);
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
    const focus = params.get("focus");
    if (focus) {
      const found = scopedSors.find((s) => s.id === focus) ?? sors.find((s) => s.id === focus);
      if (found) setDetail(found);
      const next = new URLSearchParams(params);
      next.delete("focus");
      setParams(next, { replace: true });
    }
  }, [params, setParams, scopedSors]);

  const summary = hseSummary(scopedSors, scopedActions);
  const linked = scopedActions.filter((a) => a.sorId);

  const sortedSors = [...scopedSors].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const rows = sortedSors.filter((s) => {
    const q = search.trim().toLowerCase();
    if (q && !`${s.ref} ${s.description} ${s.zone} ${observerName(s.observerId)}`.toLowerCase().includes(q)) return false;
    if (type !== "all" && s.type !== type) return false;
    if (category !== "all" && s.category !== category) return false;
    if (status !== "all" && s.status !== status) return false;
    if (risk !== "all" && s.riskLevel !== risk) return false;
    return true;
  });

  const monthData = sorByMonth(scopedSors);
  const categoryData = countBy(scopedSors, (s) => s.category).map((c) => ({ name: c.name, value: c.value }));
  const observerData = countBy(scopedSors, (s) => observerName(s.observerId));
  const teamData = sorByTeam(scopedSors).map((t) => ({ name: t.name, value: t.value }));
  const statusData = ["Open", "In review", "Action assigned", "Closed"].map((st) => ({ name: st, value: scopedSors.filter((s) => s.status === st).length }));

  const exportSors = () => {
    const csv = [
      ["SOR ID", "Date", "Time", "Observer", "Employee", "Team", "Zone", "Category", "Type", "Risk", "Status", "Description"],
      ...rows.map((s) => [
        s.ref,
        s.date,
        s.time,
        observerName(s.observerId),
        s.employeeId ? employees.find((e) => e.id === s.employeeId)?.name ?? "" : "",
        teamById(s.teamId)?.name ?? "",
        s.zone,
        s.category,
        s.type,
        s.riskLevel,
        s.status,
        s.description,
      ]),
    ];
    download("sor-register.csv", toCsv(csv));
    pushToast({ title: "SOR register exported", description: `${rows.length} observations written to CSV.`, tone: "success" });
  };

  const exportSorsExcel = () => {
    exportBaseSorToXlsx(rows);
    pushToast({ title: "Export Excel prêt", description: `${rows.length} SOR exportées (feuille Base SOR).`, tone: "success" });
  };

  const exportSyntheseExcel = () => {
    exportSyntheseToXlsx(scopedSors, scopedActions);
    pushToast({ title: "Synthèse mensuelle exportée", description: "Classeur Excel généré.", tone: "success" });
  };

  const columns: Column<SorObservation>[] = [
    { key: "ref", header: "SOR ID", sortValue: (s) => s.ref, render: (s) => <span className="text-[11.5px] font-medium text-ink num">{s.ref}</span> },
    { key: "date", header: "Date", sortValue: (s) => s.date, render: (s) => <span className="text-[11px] text-ink2">{formatDate(s.date)}</span> },
    { key: "observer", header: "Observer", sortValue: (s) => observerName(s.observerId), render: (s) => <span className="text-[11.5px] text-ink2">{observerName(s.observerId)}</span> },
    { key: "team", header: "Team", sortValue: (s) => teamById(s.teamId)?.name ?? "", render: (s) => <Badge tone="neutral">{teamById(s.teamId)?.name}</Badge> },
    { key: "zone", header: "Zone", sortValue: (s) => s.zone, render: (s) => <span className="text-[11px] text-ink3">{s.zone.split("—")[0]}</span> },
    { key: "category", header: "Category", sortValue: (s) => s.category, render: (s) => <span className="text-[11px] text-ink2">{s.category}</span> },
    { key: "type", header: "Type", sortValue: (s) => s.type, render: (s) => <Badge tone={s.type === "Positive" ? "ok" : "warn"} dot>{s.type}</Badge> },
    {
      key: "risk",
      header: "Risk",
      sortValue: (s) => ["Low", "Medium", "High", "Critical"].indexOf(s.riskLevel),
      render: (s) => (
        <Badge tone={s.riskLevel === "Critical" ? "bad" : s.riskLevel === "High" ? "warn" : s.riskLevel === "Medium" ? "brand" : "ok"}>{s.riskLevel}</Badge>
      ),
    },
    { key: "status", header: "Status", sortValue: (s) => s.status, render: (s) => <Badge tone={statusTone(s.status) as any}>{s.status}</Badge> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (s) => (
        <Button size="sm" variant="ghost" className="h-7 px-1.5 text-[11px]" onClick={(ev) => { ev.stopPropagation(); setDetail(s); }}>
          <Eye className="h-3.5 w-3.5" /> Open
        </Button>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="HSE & SOR Intelligence"
        subtitle="Safety observations, risk trends and corrective action follow-up."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={exportSors}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={exportSorsExcel}>
              <Download className="h-3.5 w-3.5" /> Base SOR (Excel)
            </Button>
            <Button size="sm" variant="secondary" onClick={exportSyntheseExcel}>
              <Download className="h-3.5 w-3.5" /> Synthèse mensuelle (Excel)
            </Button>
            <Button size="sm" variant="primary" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New observation
            </Button>
          </>
        }
      >
        <FiltersBar showSupervisor={false} />
      </PageHeader>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <KpiCard label="Total SOR" value={summary.total} icon={<ShieldCheck className="h-4 w-4" />} footer={<span>in the selected scope</span>} />
        <KpiCard label="Positive observations" value={summary.positives} icon={<Star className="h-4 w-4" />} footer={<span>{summary.total ? Math.round((summary.positives / summary.total) * 100) : 0}% of observations</span>} />
        <KpiCard label="Improvement observations" value={summary.improvements} icon={<TrendingUp className="h-4 w-4" />} footer={<span>{summary.highRisk} high or critical risk</span>} />
        <KpiCard label="Actions created" value={linked.length} icon={<ClipboardList className="h-4 w-4" />} footer={<span>linked to observations</span>} />
        <KpiCard label="Actions completed" value={linked.filter((a) => a.status === "Completed").length} icon={<CheckCircle2 className="h-4 w-4" />} />
        <KpiCard label="Actions overdue" value={summary.overdueActions} icon={<AlertTriangle className="h-4 w-4" />} footer={<span>{summary.openActions} open in total</span>} />
        <KpiCard label="SOR closure rate" value={`${summary.closureRate}%`} icon={<CheckCircle2 className="h-4 w-4" />} trend={[]} footer={<span>{scopedSors.filter((s) => s.status === "Closed").length}/{summary.total} closed</span>} />
      </div>

      <Card className="mt-2.5 overflow-hidden">
        <Tabs
          className="px-2"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "register", label: "Observation register", count: scopedSors.length },
            { key: "analytics", label: "Analytics" },
          ]}
        />

        {tab === "analytics" && (
          <div className="grid gap-2.5 p-2.5 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader title="Observations per month" subtitle="Positive vs improvement observations" />
              <div className="px-3 pb-3">
                <StackedBarChart
                  data={monthData}
                  height={240}
                  series={[
                    { key: "positive", label: "Positive", color: "green" },
                    { key: "improvement", label: "Improvement", color: "amber" },
                  ]}
                />
              </div>
            </Card>
            <Card>
              <CardHeader title="Observation types" subtitle="Distribution of positive vs improvement" />
              <div className="px-3 pb-3">
                <DonutChart
                  data={[
                    { name: "Positive", value: summary.positives },
                    { name: "Improvement", value: summary.improvements },
                  ]}
                  height={190}
                  colors={["#128b5c", "#e8b52c"]}
                  centerLabel="observations"
                />
              </div>
            </Card>
            <Card>
              <CardHeader title="By category" subtitle="Observation count per category" />
              <div className="px-2 pb-3">
                <TeamComparisonChart data={categoryData} height={Math.max(200, categoryData.length * 30)} max={Math.max(...categoryData.map((c) => c.value), 1)} />
              </div>
            </Card>
            <Card>
              <CardHeader title="By team" subtitle="Observation volume per team" />
              <div className="px-2 pb-3">
                <TeamComparisonChart data={teamData} height={210} max={Math.max(...teamData.map((t) => t.value), 1)} />
              </div>
            </Card>
            <Card>
              <CardHeader title="By status" subtitle="Observation workflow status" />
              <div className="px-3 pb-3">
                <DonutChart data={statusData} height={190} centerLabel="observations" />
              </div>
            </Card>
            <Card className="xl:col-span-2">
              <CardHeader title="Top observers" subtitle="Observation volume per observer — a positive safety indicator" />
              <div className="divide-y divide-line/70">
                {observerData.slice(0, 6).map((o, i) => (
                  <div key={o.name} className="flex items-center gap-2.5 px-4 py-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded bg-surface2 text-[10px] font-bold text-ink2 num">{i + 1}</span>
                    <Avatar name={o.name} size="xs" />
                    <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink">{o.name}</span>
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink-2)_12%,transparent)]">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${observerData[0]?.value ? (o.value / observerData[0].value) * 100 : 0}%` }} />
                    </div>
                    <span className="w-6 text-right text-[11px] font-semibold num text-ink">{o.value}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <CardHeader title="Risk profile" subtitle="Observations by risk level" />
              <div className="space-y-2 px-4 pb-4">
                {(["Critical", "High", "Medium", "Low"] as RiskLevel[]).map((r) => {
                  const count = scopedSors.filter((s) => s.riskLevel === r).length;
                  const pct = scopedSors.length ? (count / scopedSors.length) * 100 : 0;
                  return (
                    <div key={r}>
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="text-ink2">{r}</span>
                        <span className="font-semibold num text-ink">{count}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink-2)_12%,transparent)]">
                        <div
                          className={cn("h-full rounded-full", r === "Critical" || r === "High" ? "bg-bad" : r === "Medium" ? "bg-warn" : "bg-ok")}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}

        {tab === "register" && (
          <>
            <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search SOR, description, zone…" />
              <Segmented
                size="sm"
                options={[
                  { value: "all", label: "All" },
                  { value: "Positive", label: "Positive" },
                  { value: "Improvement", label: "Improvement" },
                ]}
                value={type}
                onChange={setType}
              />
              <Select value={category} onChange={(e) => setCategory(e.target.value)} className="h-8 w-[150px] text-[12px]">
                <option value="all">All categories</option>
                {(reference.sorCategories as SorCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 w-[140px] text-[12px]">
                <option value="all">All statuses</option>
                {["Open", "In review", "Action assigned", "Closed"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
              <Select value={risk} onChange={(e) => setRisk(e.target.value)} className="h-8 w-[124px] text-[12px]">
                <option value="all">All risks</option>
                {["Low", "Medium", "High", "Critical"].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
              <span className="ml-auto text-[11px] text-ink3">{rows.length} observation(s)</span>
            </div>
            <DataTable
              columns={columns}
              data={rows}
              rowKey={(s) => s.id}
              pageSize={10}
              compact
              onRowClick={(s) => setDetail(s)}
              mobileCard={(s) => (
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-semibold text-ink">{s.ref}</p>
                      <p className="truncate text-[10.5px] text-ink3">{s.category} · {formatDate(s.date)}</p>
                    </div>
                    <Badge tone={s.type === "Positive" ? "ok" : "warn"}>{s.type}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-ink2">{s.description}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <Badge tone={statusTone(s.status) as any}>{s.status}</Badge>
                    <Badge tone={s.riskLevel === "High" || s.riskLevel === "Critical" ? "bad" : "neutral"}>{s.riskLevel}</Badge>
                    <span className="text-[10px] text-ink3">{teamById(s.teamId)?.name} team</span>
                  </div>
                </div>
              )}
            />
          </>
        )}
      </Card>

      <SorCreateModal open={modalOpen} onClose={() => setModalOpen(false)} />
      <SorDetailDrawer sor={detail} onClose={() => setDetail(null)} />
    </Page>
  );
}
