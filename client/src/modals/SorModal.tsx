import React from "react";
import { AlertTriangle, CheckCircle2, MapPin, Plus, ShieldCheck, User } from "lucide-react";
import { useApp } from "../hooks/useApp";
import { actionById, observerName, teamById, zones } from "../data/dataset";
import type { RiskLevel, SorCategory, SorObservation, SorStatus } from "../types";
import { Modal, Drawer } from "../components/ui/Overlays";
import { Badge, Button, Field, Segmented, Select, Textarea, Avatar, Progress } from "../components/ui/primitives";
import { cn, formatDate, scoreTone, statusTone, TONE_STYLES } from "../utils/format";
import { ActionModal } from "./ActionModal";

export function SorCreateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createSor, pushToast, teams, supervisors, employees, reference } = useApp();
  const zoneOptions = zones();
  const [type, setType] = React.useState<"Positive" | "Improvement">("Improvement");
  const [teamId, setTeamId] = React.useState("");
  const [employeeId, setEmployeeId] = React.useState("");
  const [observerId, setObserverId] = React.useState("");
  const [zone, setZone] = React.useState("");
  const [category, setCategory] = React.useState<SorCategory>("At-risk behavior");
  const [risk, setRisk] = React.useState<RiskLevel>("Medium");
  const [description, setDescription] = React.useState("");
  const [immediateAction, setImmediateAction] = React.useState("");
  const [rootCause, setRootCause] = React.useState("");
  const [corrective, setCorrective] = React.useState("");
  const [attempted, setAttempted] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setType("Improvement");
    setTeamId(teams[0]?.id ?? "");
    setEmployeeId("");
    setObserverId(supervisors[0]?.id ?? "");
    setZone(zoneOptions[0] ?? "");
    setCategory("At-risk behavior");
    setRisk("Medium");
    setDescription("");
    setImmediateAction("");
    setRootCause("");
    setCorrective("");
    setAttempted(false);
  }, [open, teams, supervisors, zoneOptions.length]);

  const descError = attempted && description.trim().length < 20;
  const immediateError = attempted && !immediateAction.trim();
  const correctiveError = attempted && type === "Improvement" && (risk === "High" || risk === "Critical") && !corrective.trim();

  const submit = async () => {
    setAttempted(true);
    const descBad = description.trim().length < 20;
    const immediateBad = immediateAction.trim().length === 0;
    const correctiveBad = type === "Improvement" && (risk === "High" || risk === "Critical") && corrective.trim().length === 0;
    if (descBad || immediateBad || correctiveBad) {
      pushToast({
        title: "Observation incomplete",
        description: descBad
          ? "Describe the observation (min. 20 characters)."
          : immediateBad
            ? "Immediate action taken is required."
            : "A corrective action is required for high or critical risk.",
        tone: "error",
      });
      return;
    }
    const record = await createSor({
      type,
      teamId,
      employeeId: employeeId || null,
      observerId: observerId || null,
      zone: zone.trim(),
      category,
      riskLevel: risk,
      description: description.trim(),
      immediateAction: immediateAction.trim(),
      rootCause: rootCause.trim() || null,
      correctiveAction: corrective.trim() || null,
    });
    if (record) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="New safety observation report"
      subtitle="Record a positive behaviour or an improvement opportunity identified in the field."
      footer={
        <>
          <span className="mr-auto hidden text-[11px] text-ink3 sm:block">Fields marked * are mandatory · observation ID generated on save</span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            <ShieldCheck className="h-3.5 w-3.5" /> Record observation
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Field label="Observation type" required>
            <Segmented
              options={[
                { value: "Positive", label: "Positive behaviour" },
                { value: "Improvement", label: "Improvement needed" },
              ]}
              value={type}
              onChange={(v) => setType(v)}
              className="w-full [&>button]:flex-1"
            />
          </Field>
          <Field label="Risk level" required hint="Severity if the situation is not corrected.">
            <Select value={risk} onChange={(e) => setRisk(e.target.value as RiskLevel)} className="h-9">
              {["Low", "Medium", "High", "Critical"].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Team" required>
            <Select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="h-9" disabled={teams.length === 0}>
              {teams.length === 0 && <option value="">No team available in the database</option>}
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.department}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Employee concerned" hint="Leave empty if no specific person is involved.">
            <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="h-9">
              <option value="">No specific employee</option>
              {employees
                .filter((e) => e.teamId === teamId)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.jobTitle}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Observer" required>
            <Select value={observerId} onChange={(e) => setObserverId(e.target.value)} className="h-9" disabled={supervisors.length === 0}>
              {supervisors.length === 0 && <option value="">No supervisor available</option>}
              {supervisors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — Supervisor
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Zone" required hint="Free text: zones come from the actual data.">
            <input
              list="sor-zone-options"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink outline-none focus:border-brand"
              placeholder="Zone from the site"
            />
            <datalist id="sor-zone-options">
              {zoneOptions.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          </Field>
          <Field label="Category" required className="sm:col-span-2">
            <div className="flex flex-wrap gap-1.5">
              {(reference.sorCategories as SorCategory[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={cn(
                    "rounded-lg border px-2 py-1 text-[11.5px] font-medium transition-all",
                    category === c ? "border-brand bg-brandsoft text-brand" : "border-line bg-surface text-ink2 hover:border-linestrong hover:text-ink"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <Field
          label="Observation description"
          required
          hint="Facts only: what was observed, where, when and under which conditions."
          error={descError ? "Describe the observation (min. 20 characters)." : undefined}
        >
          <Textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={cn(descError && "border-bad/60")}
            placeholder="During the round in Zone B, the operator was seen working under the suspended load without…"
          />
        </Field>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <Field label="Immediate action taken" required error={immediateError ? "Immediate action required." : undefined}>
            <Textarea
              rows={2}
              value={immediateAction}
              onChange={(e) => setImmediateAction(e.target.value)}
              className={cn(immediateError && "border-bad/60")}
              placeholder="Task stopped, area secured, operator briefed…"
            />
          </Field>
          <Field label="Root cause" hint={type === "Positive" ? "Not applicable for positive observations." : undefined}>
            <Textarea
              rows={2}
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              placeholder="Why did the situation occur?"
              disabled={type === "Positive"}
            />
          </Field>
        </div>

        <Field
          label="Corrective / preventive action proposed"
          error={correctiveError ? "A corrective action is required for high or critical risk." : undefined}
        >
          <Textarea
            rows={2}
            value={corrective}
            onChange={(e) => setCorrective(e.target.value)}
            className={cn(correctiveError && "border-bad/60")}
            placeholder="Action to prevent recurrence, with owner and target date…"
          />
        </Field>

      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Detail drawer                                                        */
/* ------------------------------------------------------------------ */
export function SorDetailDrawer({ sor, onClose }: { sor: SorObservation | null; onClose: () => void }) {
  const { actions, updateSorStatus, employees } = useApp();
  const [actionModalOpen, setActionModalOpen] = React.useState(false);

  if (!sor) return null;
  const team = teamById(sor.teamId);
  const emp = employees.find((e) => e.id === sor.employeeId);
  const linked = actions.filter((a) => a.sorId === sor.id);
  const riskTone = sor.riskLevel === "Critical" ? "bad" : sor.riskLevel === "High" ? "warn" : sor.riskLevel === "Medium" ? "brand" : "ok";

  const steps: { key: SorStatus; label: string }[] = [
    { key: "Open", label: "Recorded" },
    { key: "In review", label: "In review" },
    { key: "Action assigned", label: "Action assigned" },
    { key: "Closed", label: "Closed & validated" },
  ];
  const stepIndex = steps.findIndex((s) => s.key === sor.status);

  return (
    <>
      <Drawer
        open={!!sor}
        onClose={onClose}
        width="max-w-2xl"
        title={
          <div className="flex items-center gap-2">
            <h2 className="text-[14.5px] font-semibold text-ink">{sor.ref}</h2>
            <Badge tone={sor.type === "Positive" ? "ok" : "warn"} dot>
              {sor.type}
            </Badge>
            <Badge tone={statusTone(sor.status) as any}>{sor.status}</Badge>
          </div>
        }
        subtitle={`${sor.category} · ${formatDate(sor.date)} at ${sor.time} · ${sor.zone}`}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                updateSorStatus(sor.id, "In review");
              }}
              disabled={sor.status !== "Open"}
            >
              Start review
            </Button>
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => setActionModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Create action
              </Button>
              <Button variant="primary" size="sm" onClick={() => updateSorStatus(sor.id, "Closed")} disabled={sor.status === "Closed"}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Close &amp; validate
              </Button>
            </div>
          </>
        }
      >
        <div className="space-y-4">
          {/* Progress */}
          <div className="flex items-center gap-1">
            {steps.map((s, i) => (
              <React.Fragment key={s.key}>
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold",
                      i <= stepIndex ? "bg-brand text-white" : "bg-surface2 text-ink3 ring-1 ring-inset ring-line"
                    )}
                  >
                    {i < stepIndex ? "✓" : i + 1}
                  </span>
                  <span className={cn("text-[10.5px]", i <= stepIndex ? "font-medium text-ink" : "text-ink3")}>{s.label}</span>
                </div>
                {i < steps.length - 1 && <span className={cn("h-px flex-1", i < stepIndex ? "bg-brand" : "bg-line")} />}
              </React.Fragment>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface2 p-3 text-[11.5px] sm:grid-cols-3">
            <Info label="Observer" value={observerName(sor.observerId)} icon={<User className="h-3 w-3" />} />
            <Info label="Team" value={team?.name ?? "—"} />
            <Info label="Department" value={sor.department} />
            <Info label="Employee concerned" value={emp?.name ?? "No specific employee"} />
            <Info label="Zone" value={sor.zone} icon={<MapPin className="h-3 w-3" />} />
            <Info
              label="Risk level"
              value={
                <span className={cn("font-semibold", TONE_STYLES[riskTone as keyof typeof TONE_STYLES].text)}>{sor.riskLevel}</span>
              }
              icon={<AlertTriangle className="h-3 w-3" />}
            />
          </div>

          <Block title="Observation description">{sor.description}</Block>
          <Block title="Immediate action taken">{sor.immediateAction}</Block>
          <Block title="Root cause">{sor.rootCause || "—"}</Block>
          <Block title="Corrective / preventive action">{sor.correctiveAction || "—"}</Block>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink3">Attachments</p>
            <p className="text-[11.5px] text-ink3">
              The reference schema has no attachments table: no file can be stored here.
            </p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink3">Linked action plans</p>
              <span className="text-[10.5px] text-ink3 num">{linked.length}</span>
            </div>
            {linked.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line px-3 py-3 text-center text-[11.5px] text-ink3">
                No action plan linked to this observation.
              </div>
            ) : (
              <div className="space-y-1.5">
                {linked.map((a) => {
                  const tone = a.status === "Overdue" ? "bad" : a.status === "Completed" ? "ok" : "brand";
                  return (
                    <div key={a.id} className="rounded-lg border border-line p-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-medium text-ink">{a.title}</p>
                          <p className="text-[10.5px] text-ink3">
                            {a.ref} · {employees.find((e) => e.id === a.ownerId)?.name} · due {formatDate(a.dueDate)}
                          </p>
                        </div>
                        <Badge tone={tone as any}>{a.status}</Badge>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Progress value={a.progress} tone={tone as any} />
                        <span className="text-[10.5px] text-ink3 num">{a.progress}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-line p-3">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink3">Validation</p>
            <p className="text-[11.5px] text-ink2">
              {sor.validatedBy ? `Closed and validated by ${sor.validatedBy}.` : "Pending HSE validation before closure."}
            </p>
          </div>
        </div>
      </Drawer>
      <ActionModal open={actionModalOpen} onClose={() => setActionModalOpen(false)} presetSorId={sor.id} />
    </>
  );
}

function Info({ label, value, icon }: { label: string; value: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink3">
        {icon}
        {label}
      </p>
      <p className="mt-0.5 font-medium text-ink">{value}</p>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink3">{title}</p>
      <p className="rounded-lg border border-line bg-surface px-2.5 py-2 text-[12px] leading-5 text-ink">{children}</p>
    </div>
  );
}
