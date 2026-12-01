import React from "react";
import { CheckCircle2, Clock, History, ListChecks, Link2, Send } from "lucide-react";
import { useApp } from "../hooks/useApp";
import { sorById, teamById } from "../data/dataset";
import type { ActionPlan, ActionPriority } from "../types";
import { Modal, Drawer } from "../components/ui/Overlays";
import { Badge, Button, Field, Select, Textarea, Input, Progress, Avatar } from "../components/ui/primitives";
import { cn, daysUntil, formatDate, formatDateTime, statusTone } from "../utils/format";

const PRIORITY_TONE: Record<ActionPriority, "ok" | "brand" | "warn" | "bad"> = {
  Low: "ok",
  Medium: "brand",
  High: "warn",
  Critical: "bad",
};

export function ActionModal({
  open,
  onClose,
  presetSorId,
  editAction,
}: {
  open: boolean;
  onClose: () => void;
  presetSorId?: string;
  editAction?: ActionPlan | null;
}) {
  const { createAction, updateActionDetails, pushToast, employees, sors, teams } = useApp();
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [sorId, setSorId] = React.useState("");
  const [teamId, setTeamId] = React.useState(teams[0]?.id ?? "");
  const [ownerId, setOwnerId] = React.useState(employees[0]?.id ?? "");
  const [priority, setPriority] = React.useState<ActionPriority>("Medium");
  const [dueDate, setDueDate] = React.useState("");
  const [attempted, setAttempted] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const sor = presetSorId ? sorById(presetSorId) : undefined;
    setTitle(editAction?.title ?? (sor ? sor.correctiveAction.slice(0, 80) : ""));
    setDescription(editAction?.description ?? (sor ? `Follow-up of ${sor.ref}: ${sor.description}` : ""));
    setSorId(editAction?.sorId ?? presetSorId ?? "");
    setTeamId(editAction?.teamId ?? sor?.teamId ?? teams[0]?.id ?? "");
    setOwnerId(editAction?.ownerId ?? employees.find((e) => e.teamId === (sor?.teamId ?? teams[0]?.id ?? ""))?.id ?? employees[0]?.id ?? "");
    setPriority(editAction?.priority ?? "Medium");
    const def = new Date();
    def.setDate(def.getDate() + 14);
    setDueDate(editAction?.dueDate ?? def.toISOString().slice(0, 10));
    setAttempted(false);
  }, [open, presetSorId, editAction]);

  const teamEmployees = employees.filter((e) => e.teamId === teamId);
  const titleError = attempted && title.trim().length < 5;
  const dateError = attempted && !dueDate;

  const submit = async () => {
    setAttempted(true);
    if (title.trim().length < 5 || !dueDate) {
      pushToast({
        title: "Action incomplete",
        description: title.trim().length < 5 ? "Give a clear, actionable title (min. 5 characters)." : "A due date is required.",
        tone: "error",
      });
      return;
    }
    if (editAction) {
      const saved = await updateActionDetails(editAction.id, {
        title: title.trim(),
        description: description.trim() || null,
        ownerId: ownerId || null,
        priority,
        dueDate,
      });
      if (saved) onClose();
    } else {
      const record = await createAction({
        title: title.trim(),
        description: description.trim() || null,
        sorId: sorId || null,
        teamId,
        ownerId: ownerId || null,
        priority,
        dueDate,
      });
      if (record) onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editAction ? `Edit ${editAction.ref}` : "New action plan"}
      subtitle="Corrective or preventive action with a single accountable owner."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            <ListChecks className="h-3.5 w-3.5" /> {editAction ? "Save changes" : "Create action"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Action title" required error={titleError ? "Give a clear, actionable title (min. 5 characters)." : undefined}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={cn(titleError && "border-bad/60")}
            placeholder="e.g. Re-brief the team on crane exclusion zones"
          />
        </Field>
        <Field label="Description / scope">
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What has to be done, where, and what proves completion…" />
        </Field>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Field label="Linked SOR" hint="Optional — link the observation at origin.">
            <Select value={sorId} onChange={(e) => setSorId(e.target.value)}>
              <option value="">No linked observation</option>
              {sors
                .filter((s) => s.type === "Improvement")
                .slice(0, 30)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.ref} — {s.category}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Team" required>
            <Select
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                const next = employees.find((x) => x.teamId === e.target.value);
                if (next) setOwnerId(next.id);
              }}
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.department}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Accountable owner" required>
            <Select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              {teamEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} — {e.jobTitle}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Priority" required>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as ActionPriority)}>
              {(["Low", "Medium", "High", "Critical"] as ActionPriority[]).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Due date" required error={dateError ? "Due date required." : undefined} className="sm:col-span-2">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={cn(dateError && "border-bad/60")} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Detail drawer                                                        */
/* ------------------------------------------------------------------ */
export function ActionDetailDrawer({ action, onClose }: { action: ActionPlan | null; onClose: () => void }) {
  const { updateActionProgress, employees } = useApp();
  const [progress, setProgress] = React.useState(action?.progress ?? 0);
  const [note, setNote] = React.useState("");

  React.useEffect(() => {
    setProgress(action?.progress ?? 0);
    setNote("");
  }, [action?.id, action?.progress]);

  if (!action) return null;
  const owner = employees.find((e) => e.id === action.ownerId);
  const team = teamById(action.teamId);
  const sor = action.sorId ? sorById(action.sorId) : null;
  const days = daysUntil(action.dueDate);

  return (
    <Drawer
      open={!!action}
      onClose={onClose}
      width="max-w-xl"
      title={
        <div className="flex items-center gap-2">
          <h2 className="text-[14.5px] font-semibold text-ink">{action.ref}</h2>
          <Badge tone={PRIORITY_TONE[action.priority]} dot>
            {action.priority}
          </Badge>
          <Badge tone={statusTone(action.status) as any}>{action.status}</Badge>
        </div>
      }
      subtitle={action.title}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => updateActionProgress(action.id, progress, note || undefined)}>
            <Send className="h-3.5 w-3.5" /> Update progress
          </Button>
          <Button variant="primary" size="sm" onClick={() => updateActionProgress(action.id, 100, note || "Closure evidence validated", "Completed")} disabled={action.status === "Completed"}>
            <CheckCircle2 className="h-3.5 w-3.5" /> Complete &amp; close
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface2 p-3 text-[11.5px]">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-ink3">Owner</p>
            <div className="mt-1 flex items-center gap-1.5">
              <Avatar name={owner?.name ?? "—"} size="xs" />
              <span className="font-medium text-ink">{owner?.name}</span>
            </div>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-ink3">Team</p>
            <p className="mt-1 font-medium text-ink">
              {team?.name} · {team?.department}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-ink3">Created</p>
            <p className="mt-1 font-medium text-ink">{formatDate(action.createdAt)}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-ink3">Due date</p>
            <p className={cn("mt-1 flex items-center gap-1 font-medium", days < 0 && action.status !== "Completed" ? "text-bad" : "text-ink")}>
              <Clock className="h-3 w-3" /> {formatDate(action.dueDate)}
              <span className="text-[10.5px] font-normal text-ink3">
                ({days < 0 ? `${Math.abs(days)} d overdue` : `in ${days} d`})
              </span>
            </p>
          </div>
        </div>

        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink3">Description</p>
          <p className="rounded-lg border border-line px-2.5 py-2 text-[12px] leading-5 text-ink">{action.description || "—"}</p>
        </div>

        {sor && (
          <div className="flex items-start gap-2 rounded-lg border border-line bg-brandsoft/50 px-2.5 py-2">
            <Link2 className="mt-0.5 h-3.5 w-3.5 text-brand" />
            <div className="text-[11.5px]">
              <p className="font-medium text-ink">
                Linked observation {sor.ref} · {sor.category}
              </p>
              <p className="text-ink2">{sor.description}</p>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-line p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink3">Progress</p>
            <span className="text-[12px] font-semibold num text-ink">{progress}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full"
            aria-label="Progress"
          />
          <Progress value={progress} tone={progress >= 100 ? "ok" : progress > 60 ? "brand" : "warn"} className="mt-1.5" />
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Update note (visible in the action history)…"
            className="mt-2 text-[11.5px]"
          />
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink3">
            <History className="h-3 w-3" /> History
          </p>
          <ol className="space-y-2.5">
            {[...action.history].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`} className="relative flex gap-2.5">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium text-ink">{h.label}</p>
                  <p className="text-[10.5px] text-ink2">
                    {h.by} · {formatDateTime(h.at)}
                  </p>
                  {h.note && <p className="text-[11px] text-ink3">{h.note}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Drawer>
  );
}
