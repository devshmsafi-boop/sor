import React from "react";
import {
  Bell,
  Building2,
  Check,
  Globe,
  Layers,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sun,
  UserCog,
  Users,
} from "lucide-react";
import { Page, PageHeader } from "../components/layout/PageHeader";
import { Badge, Button, Card, CardHeader, Field, Input, Select, Switch, Avatar, EmptyState } from "../components/ui/primitives";
import { WeightSumBadge } from "../components/domain/ScoreBreakdown";
import { useApp } from "../hooks/useApp";
import { departments, teamById } from "../data/dataset";
import { DEFAULT_WEIGHTS, RATING_CATEGORIES, RATING_SCALE, SUPERVISOR_WEIGHTS } from "../data/reference";
import type { ScoreWeights } from "../types";
import { cn, formatDate } from "../utils/format";

const SECTIONS = [
  { key: "organisation", label: "Organisation", icon: Building2 },
  { key: "departments", label: "Departments", icon: Layers },
  { key: "teams", label: "Teams", icon: Users },
  { key: "users", label: "Users", icon: UserCog },
  { key: "roles", label: "Roles & permissions", icon: ShieldCheck },
  { key: "kpi", label: "KPI configuration", icon: Sliders },
  { key: "weights", label: "Score weighting", icon: Sliders },
  { key: "criteria", label: "Evaluation criteria", icon: Check },
  { key: "scales", label: "Rating scales", icon: Check },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "appearance", label: "Theme & language", icon: Palette },
];

export default function Settings() {
  const { weights, setWeights, theme, toggleTheme, pushToast, employees, supervisors, teams, org } = useApp();
  const departmentOptions = departments();
  const [section, setSection] = React.useState("weights");
  const [draft, setDraft] = React.useState<ScoreWeights>(weights);
  const [notif, setNotif] = React.useState({ overdueActions: true, pendingValidation: true, lowCoverage: true, weeklyDigest: false, sorAlerts: true });
  const [language, setLanguage] = React.useState("en");
  const [density, setDensity] = React.useState("comfortable");
  const [roles, setRoles] = React.useState<Record<string, Record<string, boolean>>>({
    "HSE Director": { overview: true, performance: true, hse: true, actions: true, settings: true },
    Supervisor: { overview: true, performance: true, hse: true, actions: true, settings: false },
    "HSE Officer": { overview: true, performance: false, hse: true, actions: true, settings: false },
    Employee: { overview: false, performance: true, hse: false, actions: false, settings: false },
  });
  const [kpiEnabled, setKpiEnabled] = React.useState<Record<string, boolean>>({
    overall: true,
    evaluated: true,
    productivity: true,
    behavior: true,
    hse: true,
    closure: true,
  });

  React.useEffect(() => setDraft(weights), [weights]);

  const total = Object.values(draft).reduce((a, b) => a + b, 0);
  const valid = total === 100;

  const saveWeights = () => {
    if (!valid) {
      pushToast({ title: "Weighting invalid", description: `The total must equal 100% (currently ${total}%).`, tone: "error" });
      return;
    }
    setWeights(draft);
    pushToast({
      title: "Weighting applied (session only)",
      description: "The reference schema stores no settings: the weighting is not persisted.",
      tone: "info",
    });
  };

  const setW = (key: keyof ScoreWeights, value: number) => setDraft((p) => ({ ...p, [key]: Math.max(0, Math.min(100, value)) }));

  return (
    <Page>
      <PageHeader title="Settings" subtitle="Organisation, scoring model, evaluation criteria and preferences." />

      <div className="mt-3 grid gap-2.5 lg:grid-cols-[236px_1fr]">
        <Card className="h-fit p-1.5">
          <ul className="space-y-0.5">
            {SECTIONS.map((s) => (
              <li key={s.key}>
                <button
                  onClick={() => setSection(s.key)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium transition-colors",
                    section === s.key ? "bg-brandsoft text-brand" : "text-ink2 hover:bg-surface2 hover:text-ink"
                  )}
                >
                  <s.icon className="h-3.5 w-3.5" />
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <div className="min-w-0 space-y-2.5">
          {section === "organisation" && (
            <>
              <Card>
                <CardHeader title="Organisation profile" subtitle="Legal entity and site information" action={<Badge tone="brand">{org.certifications.length} certifications</Badge>} />
                <div className="grid gap-2.5 px-4 pb-4 sm:grid-cols-2">
                  <Field label="Organisation name"><Input defaultValue={org.name} /></Field>
                  <Field label="Site"><Input defaultValue={org.site} /></Field>
                  <Field label="Country"><Input defaultValue={org.country} /></Field>
                  <Field label="Founded"><Input defaultValue={org.since === null ? "" : String(org.since)} /></Field>
                  <Field label="Workforce"><Input defaultValue={String(employees.length)} readOnly className="bg-surface2" /></Field>
                  <Field label="Reporting currency"><Input defaultValue="MAD" /></Field>
                </div>
                <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {org.certifications.map((c) => (
                      <Badge key={c} tone="ok">{c}</Badge>
                    ))}
                  </div>
                  <Button size="sm" variant="primary" onClick={() => pushToast({ title: "Organisation saved", description: "Profile updated for this session.", tone: "success" })}>
                    <Save className="h-3.5 w-3.5" /> Save
                  </Button>
                </div>
              </Card>
            </>
          )}

          {section === "departments" && (
            <Card>
              <CardHeader title="Departments" subtitle="Organisational units and headcount" action={<Button size="sm" variant="secondary" onClick={() => pushToast({ title: "Department creation", description: "Form opened in demo mode — no persistence.", tone: "info" })}><Plus className="h-3.5 w-3.5" /> Add</Button>} />
              <div className="divide-y divide-line/70">
                {departmentOptions.map((d) => {
                  const count = employees.filter((e) => e.department === d).length;
                  return (
                    <div key={d} className="flex items-center justify-between px-4 py-2">
                      <div>
                        <p className="text-[12px] font-medium text-ink">{d}</p>
                        <p className="text-[10.5px] text-ink3">{teams.filter((t) => t.department === d).map((t) => t.name).join(", ") || "No team"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-ink3 num">{count} employees</span>
                        <Badge tone={count > 8 ? "ok" : "neutral"}>{teams.filter((t) => t.department === d).length} teams</Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {section === "teams" && (
            <Card>
              <CardHeader title="Teams" subtitle="Supervisor assignment, shift and zone" />
              <div className="divide-y divide-line/70">
                {teams.map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-9 items-center justify-center rounded bg-brandsoft text-[10px] font-bold text-brand">{t.code}</span>
                      <div>
                        <p className="text-[12px] font-medium text-ink">{t.name} team</p>
                        <p className="text-[10.5px] text-ink3">{t.zone} · {t.department}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select className="h-7 w-[150px] text-[11px]" defaultValue={t.supervisorId}>
                        {supervisors.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </Select>
                      <Badge tone="neutral">{employees.filter((e) => e.teamId === t.id).length} agents</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {section === "users" && (
            <Card>
              <CardHeader title="Users" subtitle="Application accounts and access level" action={<Button size="sm" variant="secondary" onClick={() => pushToast({ title: "User management unavailable", description: "Account management is not exposed by the reference schema.", tone: "info" })}><Plus className="h-3.5 w-3.5" /> Invite</Button>} />
              <div className="divide-y divide-line/70">
                {supervisors.map((s) => ({ name: s.name, role: "", email: s.email })).map((u) => (
                  <div key={u.email} className="flex items-center justify-between px-4 py-2">
                    <div className="flex items-center gap-2">
                      <Avatar name={u.name} size="sm" />
                      <div>
                        <p className="text-[12px] font-medium text-ink">{u.name}</p>
                        <p className="text-[10.5px] text-ink3">{u.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {u.role && <Badge tone="neutral">{u.role}</Badge>}
                      <Badge tone="ok" dot>Active</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {section === "roles" && (
            <Card>
              <CardHeader title="Roles & permissions" subtitle="Module access by role — changes apply locally" />
              <div className="overflow-x-auto px-4 pb-4">
                <table className="w-full min-w-[520px] text-[11.5px]">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink3">
                      <th className="py-1.5 text-left font-semibold">Role</th>
                      {["Overview", "Performance", "HSE & SOR", "Actions", "Settings"].map((m) => (
                        <th key={m} className="py-1.5 text-center font-semibold">{m}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(roles).map(([role, perms]) => (
                      <tr key={role} className="border-b border-line/60 last:border-0">
                        <td className="py-2 font-medium text-ink">{role}</td>
                        {["overview", "performance", "hse", "actions", "settings"].map((k) => (
                          <td key={k} className="py-2 text-center">
                            <input
                              type="checkbox"
                              checked={perms[k]}
                              onChange={() => setRoles((p) => ({ ...p, [role]: { ...p[role], [k]: !p[role][k] } }))}
                              className="h-3.5 w-3.5 accent-[var(--blue)]"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {section === "kpi" && (
            <Card>
              <CardHeader title="KPI configuration" subtitle="Enable the executive indicators displayed on the overview" />
              <div className="divide-y divide-line/70">
                {[
                  { key: "overall", label: "Overall performance score", target: "≥ 85" },
                  { key: "evaluated", label: "Employees evaluated", target: "≥ 90% coverage" },
                  { key: "productivity", label: "Team productivity", target: "≥ 85%" },
                  { key: "behavior", label: "Behavioural score", target: "≥ 80/100" },
                  { key: "hse", label: "HSE compliance", target: "≥ 95%" },
                  { key: "closure", label: "Action closure rate", target: "≥ 85%" },
                ].map((k) => (
                  <div key={k.key} className="flex items-center justify-between px-4 py-2.5">
                    <div>
                      <p className="text-[12px] font-medium text-ink">{k.label}</p>
                      <p className="text-[10.5px] text-ink3">Target {k.target}</p>
                    </div>
                    <Switch checked={kpiEnabled[k.key]} onChange={(v) => setKpiEnabled((p) => ({ ...p, [k.key]: v }))} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {section === "weights" && (
            <>
              <Card>
                <CardHeader
                  title="Employee score weighting"
                  subtitle="The weighted score is computed from these five dimensions"
                  action={<WeightSumBadge weights={draft} />}
                />
                <div className="space-y-3 px-4 pb-4">
                  {([
                    ["productivity", "Productivity"],
                    ["quality", "Quality"],
                    ["behavior", "Behaviour"],
                    ["hse", "HSE"],
                    ["teamwork", "Teamwork"],
                  ] as [keyof ScoreWeights, string][]).map(([key, label]) => (
                    <div key={key} className="flex items-center gap-3">
                      <span className="w-28 shrink-0 text-[12px] font-medium text-ink">{label}</span>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        step={5}
                        value={draft[key]}
                        onChange={(e) => setW(key, Number(e.target.value))}
                        className="flex-1"
                        aria-label={label}
                      />
                      <div className="relative w-20 shrink-0">
                        <Input
                          type="number"
                          value={draft[key]}
                          onChange={(e) => setW(key, Number(e.target.value))}
                          className={cn("h-8 pr-6 text-[12px]", !valid && "border-bad/50")}
                        />
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10.5px] text-ink3">%</span>
                      </div>
                    </div>
                  ))}
                  <div className={cn("flex items-center justify-between rounded-lg px-2.5 py-2", valid ? "bg-oksoft" : "bg-badsoft")}>
                    <span className={cn("text-[11.5px] font-medium", valid ? "text-ok" : "text-bad")}>
                      {valid ? "Weighting is valid — total 100%" : `Total is ${total}% — must equal 100% before saving`}
                    </span>
                    <span className={cn("text-[13px] font-semibold num", valid ? "text-ok" : "text-bad")}>{total}%</span>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1.5 border-t border-line px-4 py-2.5">
                  <Button size="sm" variant="secondary" onClick={() => setDraft(DEFAULT_WEIGHTS)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Reset defaults
                  </Button>
                  <Button size="sm" variant="primary" onClick={saveWeights} disabled={!valid}>
                    <Save className="h-3.5 w-3.5" /> Save weighting
                  </Button>
                </div>
              </Card>

              <Card>
                <CardHeader title="Supervisor evaluation weighting" subtitle="Fixed management model used across the organisation" action={<WeightSumBadge weights={SUPERVISOR_WEIGHTS} />} />
                <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2">
                  {Object.entries({
                    "Team results": SUPERVISOR_WEIGHTS.results,
                    "Planning & organisation": SUPERVISOR_WEIGHTS.planning,
                    "Operational follow-up": SUPERVISOR_WEIGHTS.followUp,
                    "HSE management": SUPERVISOR_WEIGHTS.hse,
                    "Communication & leadership": SUPERVISOR_WEIGHTS.leadership,
                    "Employee development": SUPERVISOR_WEIGHTS.development,
                  }).map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between rounded-lg border border-line px-2.5 py-1.5">
                      <span className="text-[11.5px] text-ink">{label}</span>
                      <span className="text-[11.5px] font-semibold text-ink num">{value}%</span>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {section === "criteria" && (
            <Card>
              <CardHeader title="Behavioural evaluation criteria" subtitle={`${RATING_CATEGORIES.length} categories · ${RATING_CATEGORIES.reduce((a, c) => a + c.criteria.length, 0)} criteria`} />
              <div className="space-y-2 px-4 pb-4">
                {RATING_CATEGORIES.map((cat) => (
                  <div key={cat.id} className="rounded-lg border border-line">
                    <div className="flex items-center justify-between border-b border-line bg-surface2 px-2.5 py-1.5">
                      <p className="text-[11.5px] font-semibold text-ink">{cat.name}</p>
                      <Badge tone="neutral">{cat.criteria.length} criteria</Badge>
                    </div>
                    <ul className="divide-y divide-line/60">
                      {cat.criteria.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <div className="min-w-0">
                            <p className="text-[11.5px] text-ink">{c.label}</p>
                            <p className="truncate text-[10px] text-ink3">{c.hint}</p>
                          </div>
                          <Switch checked onChange={() => pushToast({ title: "Criterion toggled", description: "Demo mode — criteria set is fixed in this phase.", tone: "info" })} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {section === "scales" && (
            <Card>
              <CardHeader title="Rating scales" subtitle="Behavioural rating scale used by all evaluators" />
              <div className="divide-y divide-line/70">
                {RATING_SCALE.map((s) => (
                  <div key={s.value} className="flex items-center justify-between px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded bg-surface2 text-[11px] font-semibold text-ink num">{s.value}</span>
                      <span className="text-[12px] text-ink">{s.label}</span>
                    </div>
                    <Badge tone={s.value <= 2 ? "bad" : s.value === 3 ? "neutral" : "ok"}>
                      {s.value <= 2 ? "Requires evidence" : s.value === 5 ? "Requires evidence" : "Standard"}
                    </Badge>
                  </div>
                ))}
                <div className="flex items-center justify-between px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-surface2 text-[10px] font-semibold text-ink">N/A</span>
                    <span className="text-[12px] text-ink">Not observed</span>
                  </div>
                  <Badge tone="neutral">Excluded from the average</Badge>
                </div>
              </div>
            </Card>
          )}

          {section === "notifications" && (
            <Card>
              <CardHeader title="Notification preferences" subtitle="Choose which events trigger a notification" />
              <div className="divide-y divide-line/70">
                {[
                  ["overdueActions", "Overdue actions", "Alert when a corrective action passes its due date."],
                  ["pendingValidation", "Assessments pending validation", "Notify managers when an assessment is submitted."],
                  ["lowCoverage", "Evaluation coverage below target", "Alert when a team drops below 90% coverage."],
                  ["weeklyDigest", "Weekly performance digest", "Receive a consolidated summary every Monday."],
                  ["sorAlerts", "High-risk SOR", "Immediate alert for high and critical risk observations."],
                ].map(([key, label, hint]) => (
                  <div key={key} className="flex items-center justify-between gap-4 px-4 py-2.5">
                    <div>
                      <p className="text-[12px] font-medium text-ink">{label}</p>
                      <p className="text-[10.5px] text-ink3">{hint}</p>
                    </div>
                    <Switch checked={notif[key as keyof typeof notif]} onChange={(v) => setNotif((p) => ({ ...p, [key]: v }))} />
                  </div>
                ))}
              </div>
              <div className="flex justify-end border-t border-line px-4 py-2.5">
                <Button size="sm" variant="primary" onClick={() => pushToast({ title: "Preferences saved", description: "Notification settings updated for this session.", tone: "success" })}>
                  <Save className="h-3.5 w-3.5" /> Save preferences
                </Button>
              </div>
            </Card>
          )}

          {section === "appearance" && (
            <>
              <Card>
                <CardHeader title="Theme" subtitle="Light theme is the default for operational use" />
                <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2">
                  {[
                    { key: "light", label: "Light", icon: Sun, active: theme === "light" },
                    { key: "dark", label: "Dark", icon: Moon, active: theme === "dark" },
                  ].map((t) => (
                    <button
                      key={t.key}
                      onClick={() => { if ((t.key === "dark") !== (theme === "dark")) toggleTheme(); }}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-all",
                        t.active ? "border-brand ring-2 ring-brand/15" : "border-line hover:border-linestrong"
                      )}
                    >
                      <span className={cn("flex h-8 w-8 items-center justify-center rounded-md", t.active ? "bg-brandsoft text-brand" : "bg-surface2 text-ink2")}>
                        <t.icon className="h-4 w-4" />
                      </span>
                      <span>
                        <span className="block text-[12px] font-medium text-ink">{t.label}</span>
                        <span className="block text-[10.5px] text-ink3">{t.key === "light" ? "Default" : "Reduced luminance"}</span>
                      </span>
                      {t.active && <Check className="ml-auto h-4 w-4 text-brand" />}
                    </button>
                  ))}
                </div>
                <div className="border-t border-line px-4 py-2.5">
                  <Field label="Table density">
                    <Select value={density} onChange={(e) => setDensity(e.target.value)} className="h-8 w-52 text-[12px]">
                      <option value="comfortable">Comfortable</option>
                      <option value="compact">Compact</option>
                    </Select>
                  </Field>
                </div>
              </Card>
              <Card>
                <CardHeader title="Language" subtitle="Interface language" />
                <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
                  <Globe className="h-4 w-4 text-ink3" />
                  <Select value={language} onChange={(e) => { setLanguage(e.target.value); pushToast({ title: "Language preference saved", description: "Interface localisation is prepared for the next phase.", tone: "info" }); }} className="h-8 w-44 text-[12px]">
                    <option value="en">English</option>
                    <option value="fr">Français</option>
                    <option value="ar">العربية</option>
                  </Select>
                  <Badge tone="neutral">Date format: {formatDate(new Date())}</Badge>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </Page>
  );
}
