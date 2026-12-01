import React from "react";
import { CalendarDays, CheckCircle2, Clock, GraduationCap, MapPin, Users } from "lucide-react";
import { useApp } from "../hooks/useApp";
import { trainingById } from "../data/dataset";
import type { TrainingCategory, TrainingSession } from "../types";
import { Modal } from "../components/ui/Overlays";
import { Badge, Button, Field, Input, Select, Avatar, Progress } from "../components/ui/primitives";
import { cn, formatDate, statusTone } from "../utils/format";

export function TrainingDetailModal({
  session,
  onClose,
  onScheduleFollowUp,
}: {
  session: TrainingSession | null;
  onClose: () => void;
  onScheduleFollowUp?: () => void;
}) {
  const { updateTrainingStatus, employees, teams } = useApp();
  if (!session) return null;
  const participants = employees.filter((e) => session.participantIds.includes(e.id));
  const team = teams.find((t) => t.id === session.teamId);

  return (
    <Modal
      open={!!session}
      onClose={onClose}
      title={session.title}
      subtitle={`${session.ref} · ${session.category} · ${session.trainer}`}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onScheduleFollowUp}>
            <CalendarDays className="h-3.5 w-3.5" /> Schedule follow-up
          </Button>
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => updateTrainingStatus(session.id, "In progress")} disabled={session.status === "Completed"}>
              Start session
            </Button>
            <Button variant="primary" size="sm" onClick={() => updateTrainingStatus(session.id, "Completed")} disabled={session.status === "Completed"}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Mark completed
            </Button>
          </div>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={statusTone(session.status) as any} dot>
            {session.status}
          </Badge>
          {session.required && <Badge tone="warn">Mandatory</Badge>}
          <Badge tone="neutral">{session.durationHours} h</Badge>
          <Badge tone="neutral">{team?.name} team</Badge>
        </div>
        <p className="text-[12px] leading-5 text-ink2">{session.description}</p>
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface2 p-3 text-[11.5px]">
          <div>
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink3">
              <CalendarDays className="h-3 w-3" /> Date
            </p>
            <p className="mt-0.5 font-medium text-ink">{formatDate(session.date)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink3">
              <Clock className="h-3 w-3" /> Duration
            </p>
            <p className="mt-0.5 font-medium text-ink">{session.durationHours} hours</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink3">
              <MapPin className="h-3 w-3" /> Location
            </p>
            <p className="mt-0.5 font-medium text-ink">{session.location}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink3">
              <Users className="h-3 w-3" /> Participants
            </p>
            <p className="mt-0.5 font-medium text-ink">{participants.length} attendees</p>
          </div>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink3">Skills developed</p>
          <div className="flex flex-wrap gap-1.5">
            {session.skills.map((s) => (
              <span key={s} className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] text-ink2">
                {s}
              </span>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink3">Completion</p>
            <span className="text-[11.5px] font-semibold num text-ink">{session.completionRate}%</span>
          </div>
          <Progress value={session.completionRate} tone={session.completionRate > 85 ? "ok" : session.completionRate > 50 ? "brand" : "warn"} />
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink3">Attendance</p>
          <div className="divide-y divide-line rounded-xl border border-line">
            {participants.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar name={p.name} size="xs" />
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-medium text-ink">{p.name}</p>
                    <p className="text-[10px] text-ink3">{p.jobTitle}</p>
                  </div>
                </div>
                <Badge tone={session.status === "Completed" ? "ok" : session.status === "Scheduled" ? "neutral" : "brand"}>
                  {session.status === "Completed" ? "Attended" : session.status === "Scheduled" ? "Registered" : "In progress"}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function TrainingCreateModal({
  open,
  onClose,
  presetTitle,
}: {
  open: boolean;
  onClose: () => void;
  presetTitle?: string;
}) {
  const { pushToast, createTraining, employees, teams, trainings } = useApp();
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<TrainingCategory>("HSE");
  const [trainer, setTrainer] = React.useState("");
  const [date, setDate] = React.useState("");
  const [duration, setDuration] = React.useState("4");
  const [teamId, setTeamId] = React.useState(teams[0]?.id ?? "");
  const [participantIds, setParticipantIds] = React.useState<string[]>([]);
  const [required, setRequired] = React.useState(true);
  const [attempted, setAttempted] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setTitle(presetTitle ?? "");
    setCategory("HSE");
    setDate("");
    setDuration("4");
    setTeamId(teams[0]?.id ?? "");
    setParticipantIds([]);
    setAttempted(false);
  }, [open, presetTitle]);

  const teamEmployees = employees.filter((e) => e.teamId === teamId);
  const errors: string[] = [];
  if (title.trim().length < 5) errors.push("Session title is required.");
  if (trainer.trim().length < 2) errors.push("A trainer is required.");
  if (!date) errors.push("A session date is required.");
  if (participantIds.length === 0) errors.push("Select at least one participant.");

  const submit = async () => {
    setAttempted(true);
    if (errors.length) {
      pushToast({ title: "Session incomplete", description: errors[0], tone: "error" });
      return;
    }
    const record = await createTraining({
      title: title.trim(),
      category,
      trainer: trainer.trim(),
      date,
      durationHours: Number(duration) || 1,
      teamId: teamId || null,
      participantIds,
      required,
    });
    if (record) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Schedule a training session"
      subtitle="Plan a session, assign participants and track completion."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            <GraduationCap className="h-3.5 w-3.5" /> Schedule session
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Session title" required error={attempted && title.trim().length < 5 ? "Title required." : undefined}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Lockout / tagout refresher" className={cn(attempted && title.trim().length < 5 && "border-bad/60")} />
        </Field>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Field label="Category" required>
            <Select value={category} onChange={(e) => setCategory(e.target.value as TrainingCategory)}>
              {(["HSE", "Technical", "Behavioral", "Operational", "Leadership"] as TrainingCategory[]).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Trainer / provider" required>
            <Select value={trainer} onChange={(e) => setTrainer(e.target.value)}>
              {["M. Bennis — Internal trainer", "F. Zeroual — HSE Academy", "S. Doukkali — Technical training centre", "L. Guerraoui — External consultant"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date" required error={attempted && !date ? "Date required." : undefined}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={cn(attempted && !date && "border-bad/60")} />
          </Field>
          <Field label="Duration (hours)" required>
            <Input type="number" min={1} max={40} value={duration} onChange={(e) => setDuration(e.target.value)} />
          </Field>
          <Field label="Team" required>
            <Select
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                setParticipantIds([]);
              }}
              disabled={teams.length === 0}
            >
              {teams.length === 0 && <option value="">No team available</option>}
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.department}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Mandatory" hint="Mandatory sessions count in compliance reporting.">
            <Select value={required ? "yes" : "no"} onChange={(e) => setRequired(e.target.value === "yes")}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </Select>
          </Field>
        </div>
        <Field label="Participants" required error={attempted && participantIds.length === 0 ? "Select at least one participant." : undefined}>
          <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-line p-1.5 scroll-thin">
            <button
              onClick={() => setParticipantIds(participantIds.length === teamEmployees.length ? [] : teamEmployees.map((e) => e.id))}
              className="mb-1 text-[11px] font-medium text-brand hover:underline"
            >
              {participantIds.length === teamEmployees.length ? "Clear all" : "Select whole team"}
            </button>
            {teamEmployees.map((e) => {
              const checked = participantIds.includes(e.id);
              return (
                <label
                  key={e.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-[11.5px] transition-colors",
                    checked ? "bg-brandsoft" : "hover:bg-surface2"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setParticipantIds((prev) => (checked ? prev.filter((x) => x !== e.id) : [...prev, e.id]))}
                    className="h-3.5 w-3.5 accent-[var(--blue)]"
                  />
                  <Avatar name={e.name} size="xs" />
                  <span className="font-medium text-ink">{e.name}</span>
                  <span className="text-ink3">· {e.jobTitle}</span>
                </label>
              );
            })}
          </div>
        </Field>
        <p className="text-[11px] text-ink3">
          {trainings.length} sessions already recorded · the new session is saved to the database before appearing in the calendar.
        </p>
      </div>
    </Modal>
  );
}
