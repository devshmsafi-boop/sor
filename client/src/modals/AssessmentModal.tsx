import React from "react";
import { AlertCircle, Check, ClipboardCheck, Info, Save } from "lucide-react";
import { useApp } from "../hooks/useApp";
import { MONTHS, RATING_CATEGORIES, RATING_SCALE } from "../data/reference";
import type { Assessment, AssessmentScore } from "../types";
import { Modal } from "../components/ui/Overlays";
import { Button, Select, Field, Textarea, Avatar, Badge } from "../components/ui/primitives";
import { cn, scoreTone, TONE_STYLES } from "../utils/format";

const emptyScores = (): Record<string, AssessmentScore> => {
  const rec: Record<string, AssessmentScore> = {};
  RATING_CATEGORIES.forEach((cat) =>
    cat.criteria.forEach((c) => {
      rec[c.id] = { criterionId: c.id, score: null, evidence: "" };
    })
  );
  return rec;
};

export function AssessmentModal({
  open,
  onClose,
  initial,
  presetEmployeeId,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Assessment | null;
  presetEmployeeId?: string;
}) {
  const { saveAssessment, pushToast, employees, supervisors } = useApp();
  const [employeeId, setEmployeeId] = React.useState(initial?.employeeId ?? presetEmployeeId ?? "");
  const [evaluatorId, setEvaluatorId] = React.useState(initial?.evaluatorId ?? supervisors[0]?.id ?? "");
  const [period, setPeriod] = React.useState(initial?.period ?? `Period ${MONTHS[MONTHS.length - 1]}`);
  const [scores, setScores] = React.useState<Record<string, AssessmentScore>>(initial?.scores ?? emptyScores());
  const [strengths, setStrengths] = React.useState(initial?.strengths ?? "");
  const [improvements, setImprovements] = React.useState(initial?.improvements ?? "");
  const [recommendedActions, setRecommendedActions] = React.useState(initial?.recommendedActions ?? "");
  const [employeeFeedback, setEmployeeFeedback] = React.useState(initial?.employeeFeedback ?? "");
  const [justification, setJustification] = React.useState(initial?.justification ?? "");
  const [attempted, setAttempted] = React.useState(false);
  const [showEvidenceFor, setShowEvidenceFor] = React.useState<string[]>([]);

  React.useEffect(() => {
    if (!open) return;
    setEmployeeId(initial?.employeeId ?? presetEmployeeId ?? "");
    setEvaluatorId(initial?.evaluatorId ?? supervisors[0]?.id ?? "");
    setPeriod(initial?.period ?? `Period ${MONTHS[MONTHS.length - 1]}`);
    setScores(initial?.scores ?? emptyScores());
    setStrengths(initial?.strengths ?? "");
    setImprovements(initial?.improvements ?? "");
    setRecommendedActions(initial?.recommendedActions ?? "");
    setEmployeeFeedback(initial?.employeeFeedback ?? "");
    setJustification(initial?.justification ?? "");
    setAttempted(false);
    setShowEvidenceFor([]);
  }, [open, initial, presetEmployeeId]);

  const employee = employees.find((e) => e.id === employeeId);

  const rated = Object.values(scores).filter((s) => s.score !== null);
  const overall = rated.length ? Math.round((rated.reduce((a, s) => a + (s.score as number), 0) / rated.length) * 20 * 10) / 10 : 0;
  const totalCriteria = RATING_CATEGORIES.reduce((a, c) => a + c.criteria.length, 0);
  const extremes = Object.values(scores).filter((s) => s.score !== null && (s.score <= 2 || s.score === 5));
  const missingEvidence = extremes.filter((s) => s.evidence.trim().length < 10);
  const unrated = totalCriteria - rated.length;

  const categoryAvg = (catId: string) => {
    const cat = RATING_CATEGORIES.find((c) => c.id === catId)!;
    const vals = cat.criteria.map((c) => scores[c.id]?.score).filter((v): v is number => typeof v === "number");
    return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 20) : 0;
  };

  const errors: string[] = [];
  if (!employeeId) errors.push("Select the employee being assessed.");
  if (unrated > 0) errors.push(`${unrated} criterion(ia) still need a rating or N/A.`);
  if (missingEvidence.length) errors.push(`${missingEvidence.length} extreme rating(s) require factual evidence (min. 10 characters).`);
  if (extremes.length && justification.trim().length < 20) errors.push("Extreme ratings require an overall factual justification.");
  if (!strengths.trim()) errors.push("Strengths must be documented.");

  const build = (): Assessment => ({
    id: initial?.id ?? `asm-new-${Date.now()}`,
    ref: initial?.ref ?? "",
    employeeId,
    evaluatorId,
    period,
    createdAt: initial?.createdAt ?? new Date().toISOString().slice(0, 10),
    submittedAt: null,
    status: "Draft",
    scores,
    overall,
    strengths,
    improvements,
    recommendedActions,
    employeeFeedback,
    justification,
  });

  const submit = async (asDraft: boolean) => {
    setAttempted(true);
    if (!asDraft && errors.length) {
      pushToast({ title: "Assessment incomplete", description: errors[0], tone: "error" });
      return;
    }
    if (!employeeId) {
      pushToast({ title: "Employee required", description: "Select an employee before saving.", tone: "error" });
      return;
    }
    const saved = await saveAssessment(build(), !asDraft);
    if (saved) onClose();
  };

  const setScore = (criterionId: string, value: number | null) => {
    setScores((prev) => ({ ...prev, [criterionId]: { ...prev[criterionId], score: value } }));
    if (value !== null && (value <= 2 || value === 5)) {
      setShowEvidenceFor((prev) => (prev.includes(criterionId) ? prev : [...prev, criterionId]));
    }
  };

  const setEvidence = (criterionId: string, evidence: string) => {
    setScores((prev) => ({ ...prev, [criterionId]: { ...prev[criterionId], evidence } }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={initial ? `Edit assessment ${initial.ref}` : "New behavioural assessment"}
      subtitle="Structured evaluation across 5 behavioural categories · 1 (unsatisfactory) to 5 (excellent)"
      footer={
        <>
          <div className="mr-auto flex items-center gap-2 text-[11.5px] text-ink2">
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span className="num">
              {rated.length}/{totalCriteria} rated
            </span>
            {attempted && errors.length > 0 && (
              <span className="flex items-center gap-1 text-bad">
                <AlertCircle className="h-3.5 w-3.5" /> {errors.length} issue(s)
              </span>
            )}
          </div>
          <Button variant="secondary" onClick={() => submit(true)}>
            <Save className="h-3.5 w-3.5" /> Save draft
          </Button>
          <Button variant="primary" onClick={() => submit(false)}>
            <Check className="h-3.5 w-3.5" /> Submit for validation
          </Button>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_268px]">
        <div className="min-w-0 space-y-4">
          {/* Context */}
          <div className="rounded-xl border border-line bg-surface2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <Field label="Employee" required>
                <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="h-8 text-[12px]">
                  <option value="">Select employee…</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} — {e.badge}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Evaluator" required>
                <Select value={evaluatorId} onChange={(e) => setEvaluatorId(e.target.value)} className="h-8 text-[12px]">
                  {supervisors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Evaluation period" required>
                <Select value={period} onChange={(e) => setPeriod(e.target.value)} className="h-8 text-[12px]">
                  {MONTHS.slice(-6).map((m) => (
                    <option key={m} value={`Period ${m}`}>
                      Period {m}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {employee && (
              <div className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5">
                <Avatar name={employee.name} size="sm" />
                <div className="text-[11.5px] leading-4">
                  <p className="font-medium text-ink">{employee.name}</p>
                  <p className="text-ink2">
                    {employee.jobTitle} · {employee.badge}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Categories */}
          {RATING_CATEGORIES.map((cat, ci) => {
            const avg = categoryAvg(cat.id);
            const tone = scoreTone(avg);
            return (
              <section key={cat.id} className="overflow-hidden rounded-xl border border-line">
                <header className="flex items-start justify-between gap-3 border-b border-line bg-surface2 px-3 py-2">
                  <div>
                    <h4 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                      <span className="flex h-4 w-4 items-center justify-center rounded bg-ink/70 text-[9.5px] font-bold text-white">{ci + 1}</span>
                      {cat.name}
                    </h4>
                    <p className="mt-0.5 text-[11px] leading-4 text-ink2">{cat.description}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold num ring-1 ring-inset", TONE_STYLES[tone].text, TONE_STYLES[tone].bg, TONE_STYLES[tone].ring)}>
                    {avg || "—"}
                  </span>
                </header>
                <div className="divide-y divide-line/70">
                  {cat.criteria.map((c) => {
                    const entry = scores[c.id];
                    const needsEvidence = entry.score !== null && (entry.score <= 2 || entry.score === 5);
                    const evidenceMissing = needsEvidence && entry.evidence.trim().length < 10 && attempted;
                    const evidenceOpen = showEvidenceFor.includes(c.id) || !!entry.evidence || needsEvidence;
                    return (
                      <div key={c.id} className="px-3 py-2.5">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p className="text-[12px] font-medium text-ink">{c.label}</p>
                            <p className="text-[10.5px] leading-4 text-ink3">{c.hint}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {RATING_SCALE.map((s) => {
                              const active = entry.score === s.value;
                              const sTone = s.value <= 2 ? "bad" : s.value === 3 ? "neutral" : "ok";
                              return (
                                <button
                                  key={s.value}
                                  onClick={() => setScore(c.id, active ? null : s.value)}
                                  title={`${s.value} — ${s.label}`}
                                  className={cn(
                                    "h-7 w-7 rounded-md border text-[11.5px] font-semibold num transition-all",
                                    active
                                      ? sTone === "bad"
                                        ? "border-bad bg-bad text-white"
                                        : sTone === "ok"
                                          ? "border-ok bg-ok text-white"
                                          : "border-ink3 bg-ink3 text-white"
                                      : "border-line bg-surface text-ink2 hover:border-linestrong hover:text-ink"
                                  )}
                                >
                                  {s.value}
                                </button>
                              );
                            })}
                            <button
                              onClick={() => setScore(c.id, null)}
                              className={cn(
                                "ml-0.5 h-7 rounded-md border px-1.5 text-[10.5px] font-medium transition-all",
                                entry.score === null ? "border-brand bg-brandsoft text-brand" : "border-line bg-surface text-ink3 hover:text-ink"
                              )}
                              title="Not observed"
                            >
                              N/A
                            </button>
                            <button
                              onClick={() =>
                                setShowEvidenceFor((prev) =>
                                  prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                                )
                              }
                              className={cn(
                                "h-7 rounded-md border px-1.5 text-[10.5px] transition-colors",
                                evidenceOpen ? "border-brand/40 bg-brandsoft text-brand" : "border-line text-ink3 hover:text-ink"
                              )}
                              title="Add factual observation"
                            >
                              Evidence
                            </button>
                          </div>
                        </div>
                        {evidenceOpen && (
                          <div className="mt-1.5">
                            <textarea
                              value={entry.evidence}
                              onChange={(e) => setEvidence(c.id, e.target.value)}
                              rows={2}
                              placeholder={
                                needsEvidence
                                  ? "Factual evidence is mandatory for this rating — dates, facts, witnesses, documents…"
                                  : "Factual observation supporting the rating…"
                              }
                              className={cn(
                                "w-full rounded-lg border bg-surface px-2.5 py-1.5 text-[11.5px] leading-4 text-ink placeholder:text-ink3 focus:outline-none focus:ring-2 focus:ring-brand/15",
                                evidenceMissing ? "border-bad/60" : "border-line focus:border-brand"
                              )}
                            />
                            {needsEvidence && (
                              <p className={cn("mt-0.5 flex items-center gap-1 text-[10.5px]", evidenceMissing ? "text-bad" : "text-warn")}>
                                <Info className="h-3 w-3" /> Extreme rating (1, 2 or 5) — factual justification mandatory.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Narrative */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field label="Strengths" required className="sm:col-span-1">
              <Textarea rows={3} value={strengths} onChange={(e) => setStrengths(e.target.value)} placeholder="Observed strengths, supported by facts…" />
            </Field>
            <Field label="Areas for improvement">
              <Textarea rows={3} value={improvements} onChange={(e) => setImprovements(e.target.value)} placeholder="Behaviours to develop…" />
            </Field>
            <Field label="Recommended actions">
              <Textarea rows={2} value={recommendedActions} onChange={(e) => setRecommendedActions(e.target.value)} placeholder="Coaching, training, follow-up…" />
            </Field>
            <Field label="Employee feedback">
              <Textarea rows={2} value={employeeFeedback} onChange={(e) => setEmployeeFeedback(e.target.value)} placeholder="Employee's own comments during the debrief…" />
            </Field>
            <Field
              label="Overall factual justification"
              className="sm:col-span-2"
              hint="Mandatory when at least one criterion is rated 1, 2 or 5."
              error={attempted && extremes.length > 0 && justification.trim().length < 20 ? "Justification required (min. 20 characters)." : undefined}
            >
              <Textarea
                rows={2}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Facts supporting the extreme ratings…"
                className={cn(attempted && extremes.length > 0 && justification.trim().length < 20 && "border-bad/60")}
              />
            </Field>
          </div>
        </div>

        {/* Summary */}
        <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
          <div className="rounded-xl border border-line bg-surface2 p-3 text-center">
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink3">Behavioural score</p>
            <p className={cn("mt-1 text-[30px] font-semibold leading-none num", TONE_STYLES[scoreTone(overall)].text)}>{overall.toFixed(1)}</p>
            <p className="mt-1 text-[10.5px] text-ink3">out of 100</p>
            <div className="mt-2 flex items-center justify-center gap-1.5 text-[10.5px] text-ink2">
              <Badge tone={overall >= 85 ? "ok" : overall >= 60 ? "warn" : "bad"}>
                {overall >= 85 ? "Excellent" : overall >= 75 ? "Very good" : overall >= 60 ? "Satisfactory" : overall > 0 ? "Needs improvement" : "Not rated"}
              </Badge>
            </div>
          </div>
          <div className="rounded-xl border border-line p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink3">Category averages</p>
            <div className="space-y-2">
              {RATING_CATEGORIES.map((cat) => {
                const avg = categoryAvg(cat.id);
                const tone = scoreTone(avg);
                return (
                  <div key={cat.id}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-ink2">{cat.name}</span>
                      <span className={cn("font-semibold num", TONE_STYLES[tone].text)}>{avg || "—"}</span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink-2)_12%,transparent)]">
                      <div className={cn("h-full rounded-full", TONE_STYLES[tone].dot)} style={{ width: `${avg}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-xl border border-line p-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink3">Scale reference</p>
            <ul className="space-y-1">
              {RATING_SCALE.map((s) => (
                <li key={s.value} className="flex items-center gap-1.5 text-[10.5px] text-ink2">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-surface2 text-[9.5px] font-semibold num text-ink">{s.value}</span>
                  {s.label}
                </li>
              ))}
              <li className="flex items-center gap-1.5 text-[10.5px] text-ink2">
                <span className="flex h-4 w-4 items-center justify-center rounded bg-surface2 text-[8.5px] font-semibold text-ink">N/A</span>
                Not observed
              </li>
            </ul>
          </div>
          {attempted && errors.length > 0 && (
            <div className="rounded-xl border border-bad/30 bg-badsoft p-2.5">
              <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-bad">
                <AlertCircle className="h-3.5 w-3.5" /> Before submitting
              </p>
              <ul className="list-inside list-disc space-y-0.5 text-[10.5px] leading-4 text-bad/90">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </Modal>
  );
}
