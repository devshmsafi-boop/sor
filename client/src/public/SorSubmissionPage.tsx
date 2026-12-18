import { useState } from "react";
import { ArrowLeft, CheckCircle2, FileDown, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, Field, Input, Textarea } from "../components/ui/primitives";
import { SignaturePad } from "./components/SignaturePad";
import { api, ApiError } from "../api/client";
import { PublicFormHeader } from "./components/PublicFormHeader";
import { generateSorPdf } from "./pdf/generateSorPdf";

const categories = ["Safe behavior", "At-risk behavior", "Environment", "Equipment", "Work procedure", "PPE", "Organization", "Other"];
const causeOptions = ["Manque de formation", "Manque confiance", "Manque ressources", "Autre"];
const risks = ["Low", "Medium", "High", "Critical"];
const today = new Date().toISOString().slice(0, 10);

type SubmitState = "idle" | "submitting" | "success" | "error";

export default function SorSubmissionPage() {
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("09:00");
  const [observerName, setObserverName] = useState("");
  const [responsibleName, setResponsibleName] = useState("");
  const [zone, setZone] = useState("");
  const [category, setCategory] = useState("PPE");
  const [riskLevel, setRiskLevel] = useState("Medium");
  const [description, setDescription] = useState("");
  const [immediateActionRequired, setImmediateActionRequired] = useState(true);
  const [personUnderstands, setPersonUnderstands] = useState(true);
  const [rootCause, setRootCause] = useState("");
  const [causeClassification, setCauseClassification] = useState(causeOptions[0]);
  const [preventionAction, setPreventionAction] = useState("");
  const [actionOwner, setActionOwner] = useState("");
  const [actionDate, setActionDate] = useState(today);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [state, setState] = useState<SubmitState>("idle");
  const [reportRef, setReportRef] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signatureDataUrl) {
      setError("La signature de l’observateur est obligatoire.");
      return;
    }
    setState("submitting");
    setError("");

    const reportNumber = reference.trim() || `PR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    try {
      const doc = generateSorPdf({
        reference: reportNumber,
        date,
        time,
        observerName: observerName.trim(),
        responsibleName: responsibleName.trim(),
        zone: zone.trim(),
        category,
        riskLevel,
        description: description.trim(),
        immediateActionRequired,
        personUnderstands,
        rootCause: rootCause.trim(),
        causeClassification,
        preventionAction: preventionAction.trim(),
        actionOwner: actionOwner.trim(),
        actionDate,
        signatureDataUrl,
      });
      const dataUrl = doc.output("datauristring");
      const reportPdfBase64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      doc.save(`Rapport-SOR-${reportNumber}-${date}.pdf`);
      const result = await api.submitPublicSor({
        ref: reportNumber,
        observedAt: new Date(`${date}T${time}:00`).toISOString(),
        observerName: observerName.trim(),
        responsibleName: responsibleName.trim(),
        zone: zone.trim(),
        category,
        riskLevel,
        description: description.trim(),
        immediateActionRequired,
        personUnderstands,
        rootCause: rootCause.trim(),
        causeClassification,
        preventionAction: preventionAction.trim(),
        actionOwner: actionOwner.trim(),
        actionDate,
        reportPdfBase64,
      });
      setReportRef(result.ref);
      setState("success");
    } catch (submitError) {
      setError(submitError instanceof ApiError
        ? `PDF téléchargé, mais rapport non enregistré : ${submitError.userMessage}`
        : "Impossible de générer ou d’enregistrer le rapport SOR.");
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center">
        <CheckCircle2 className="h-10 w-10 text-ok" />
        <p className="mt-3 text-[15px] font-semibold text-ink">Rapport SOR enregistré</p>
        <p className="mt-1 max-w-sm text-[13px] text-ink2">Le PDF a été téléchargé et archivé. Référence : {reportRef}.</p>
        <Link to="/" className="mt-5 inline-flex h-9 items-center rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-medium text-ink">Soumettre un autre rapport</Link>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-bg px-4 py-10">
      <PublicFormHeader title="Rapport d’Observation Sécurité (SOR)" subtitle="Annexe HSE · OCP" />
      <form onSubmit={submit} className="w-full max-w-[720px] space-y-4">
        <Link to="/" className="inline-flex items-center gap-1 text-[12px] text-ink2 hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Choisir un formulaire</Link>

        <section className="card px-5 py-4">
          <h2 className="mb-3 text-[13px] font-semibold text-ink">Identification du rapport</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="SOR N°" hint="Laisser vide pour générer une référence.">
              <Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Référence facultative" maxLength={40} />
            </Field>
            <Field label="Date" required><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></Field>
            <Field label="Heure" required><Input type="time" value={time} onChange={(event) => setTime(event.target.value)} required /></Field>
            <Field label="Zone" required><Input value={zone} onChange={(event) => setZone(event.target.value)} required maxLength={120} /></Field>
            <Field label="Nom de(s) l’observateur(s)" required><Input value={observerName} onChange={(event) => setObserverName(event.target.value)} required maxLength={120} /></Field>
            <Field label="Responsable hiérarchique ou HSE" required><Input value={responsibleName} onChange={(event) => setResponsibleName(event.target.value)} required maxLength={120} /></Field>
            <Field label="Classification" required>
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-9 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[13px] text-ink">
                {categories.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Niveau de risque" required>
              <select value={riskLevel} onChange={(event) => setRiskLevel(event.target.value)} className="h-9 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[13px] text-ink">
                {risks.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
          </div>
        </section>

        <section className="card space-y-3 px-5 py-4">
          <h2 className="text-[13px] font-semibold text-ink">Observation et analyse</h2>
          <Field label="Observation" required hint="Décrivez les faits observés." >
            <Textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} minLength={20} maxLength={3000} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Cause indirecte principale" required><Input value={rootCause} onChange={(event) => setRootCause(event.target.value)} required maxLength={2000} /></Field>
            <Field label="Classification de la cause" required>
              <select value={causeClassification} onChange={(event) => setCauseClassification(event.target.value)} className="h-9 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[13px] text-ink">
                {causeOptions.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <YesNo label="Action corrective immédiate nécessaire ?" value={immediateActionRequired} onChange={setImmediateActionRequired} />
            <YesNo label="La personne comprend et s’engage ?" value={personUnderstands} onChange={setPersonUnderstands} />
          </div>
        </section>

        <section className="card px-5 py-4">
          <h2 className="mb-3 text-[13px] font-semibold text-ink">Signature de l’observateur</h2>
          <SignaturePad onChange={setSignatureDataUrl} error={error.includes("signature") ? error : undefined} />
        </section>

        <section className="card px-5 py-4">
          <h2 className="mb-3 text-[13px] font-semibold text-ink">Actions et clôture</h2>
          <div className="grid gap-3">
            <Field label="Action de prévention proposée" required><Textarea value={preventionAction} onChange={(event) => setPreventionAction(event.target.value)} rows={3} maxLength={2000} required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Responsable de l’action" required><Input value={actionOwner} onChange={(event) => setActionOwner(event.target.value)} required maxLength={120} /></Field>
              <Field label="Date de réalisation" required><Input type="date" value={actionDate} onChange={(event) => setActionDate(event.target.value)} required /></Field>
            </div>
          </div>
        </section>

        {error && <p role="alert" className="rounded-[10px] border border-bad/40 bg-bad/10 px-3 py-2 text-[12.5px] text-bad">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={state === "submitting"}>
          {state === "submitting" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
          {state === "submitting" ? "Enregistrement…" : "Générer et enregistrer le rapport SOR"}
        </Button>
      </form>
    </main>
  );
}

function YesNo({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[11.5px] font-medium text-ink">{label}</legend>
      <div className="flex h-9 items-center gap-5 rounded-[10px] border border-line bg-surface px-3">
        {[true, false].map((answer) => (
          <label key={String(answer)} className="flex items-center gap-1.5 text-[12px] text-ink2">
            <input type="radio" name={label} checked={value === answer} onChange={() => onChange(answer)} />
            {answer ? "Oui" : "Non"}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
