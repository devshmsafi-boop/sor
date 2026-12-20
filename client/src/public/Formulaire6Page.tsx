import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileDown, Loader2, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, Field, Input, Select, Textarea } from "../components/ui/primitives";
import { SignaturePad } from "./components/SignaturePad";
import { generateFormulaire6Pdf } from "./pdf/generateFormulaire6Pdf";
import svnLogoDataUrl from "./pdf/svn-logo.webp?inline";
import { api, ApiError, type ContractDTO, type ReportZoneOptionDTO } from "../api/client";
import {
  DAILY_HSE_INDICATORS,
  REPORT_DAYS,
  type DailyIndicatorEntry,
  type DailyReportData,
  type EquipmentEntry,
  type SensibilisationEntry,
  type UndesiredEventEntry,
  type WasteEntry,
} from "./dailyReportModel";

const WASTE_ROWS: WasteEntry[] = [
  { type: "Déchets ménagers", nature: "Déchets ménagers", binColor: "Benne verte", quantity: "", observation: "" },
  { type: "Déchets industriels banals (DIB)", nature: "Plastiques", binColor: "Benne bleue", quantity: "", observation: "" },
  { type: "Déchets industriels banals (DIB)", nature: "Carton, papiers", binColor: "Benne jaune", quantity: "", observation: "" },
];

function createDailyReport(): DailyReportData {
  return {
    sector: "",
    unit: "",
    location: "",
    sensibilisations: REPORT_DAYS.map((day) => ({ day, theme: "", participants: "", minutes: "", comments: "" })),
    indicateurs: DAILY_HSE_INDICATORS.map((label) => ({ label, daily: REPORT_DAYS.map(() => ""), observation: "" })),
    evenements: [{ zone: "", description: "", hour: "", immediateActions: "" }],
    dechets: WASTE_ROWS.map((row) => ({ ...row })),
    engins: [{ designation: "", condition: "", zone: "", observation: "" }],
  };
}

function isValidDate(value: string) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateLabel(value: string) {
  if (!isValidDate(value)) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("fr-FR");
}

function rowTotal(values: string[]) {
  return values.reduce((sum, value) => sum + (Number(value) || 0), 0);
}

function displayTotal(values: string[]) {
  return values.every((value) => !value.trim()) ? "" : String(rowTotal(values));
}

function CompactInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`h-8 w-full min-w-16 rounded border border-line bg-white px-2 text-[12px] text-ink focus:border-brand focus:outline-none ${props.className ?? ""}`} />;
}

function CompactTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`min-h-8 w-full min-w-24 resize-y rounded border border-line bg-white px-2 py-1.5 text-[12px] text-ink focus:border-brand focus:outline-none ${props.className ?? ""}`} />;
}

function ReportSection({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-lg border border-[#a6b69d] bg-white shadow-sm">
      <div className="flex min-h-9 items-center justify-between gap-3 border-b border-[#a6b69d] bg-[#e7efdf] px-3 py-2">
        <h2 className="text-[13px] font-semibold text-[#263328]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const tableClass = "w-full min-w-[820px] border-collapse text-left text-[11px]";
const thClass = "border border-[#a6b69d] bg-[#f6f8f3] px-2 py-2 text-center font-semibold text-[#354238]";
const tdClass = "border border-[#c8d0c4] px-2 py-1.5 align-middle";

export default function Formulaire6Page() {
  const [contracts, setContracts] = useState<ContractDTO[]>([]);
  const [contractId, setContractId] = useState("");
  const [contractsLoaded, setContractsLoaded] = useState(false);
  const [zoneOptions, setZoneOptions] = useState<ReportZoneOptionDTO[]>([]);
  const [zoneLoadError, setZoneLoadError] = useState("");
  const [periodeDebut, setPeriodeDebut] = useState("");
  const [periodeFin, setPeriodeFin] = useState("");
  const [report, setReport] = useState<DailyReportData>(createDailyReport);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitState, setSubmitState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [storagePath, setStoragePath] = useState<string | null>(null);
  const selectedContract = useMemo(() => contracts.find((contract) => contract.id === contractId) ?? null, [contracts, contractId]);
  const sectorOptions = useMemo(() => [...new Set(zoneOptions.map((option) => option.sector))], [zoneOptions]);
  const unitOptions = useMemo(() => [...new Set(zoneOptions.filter((option) => option.sector === report.sector).map((option) => option.unit))], [report.sector, zoneOptions]);
  const locationOptions = useMemo(() => zoneOptions.filter((option) => option.sector === report.sector && option.unit === report.unit).map((option) => option.location), [report.sector, report.unit, zoneOptions]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.listContracts(), api.listReportZoneOptions()]).then(([contractResult, zoneResult]) => {
      if (!active) return;
      if (contractResult.status === "fulfilled") {
        setContracts(contractResult.value);
        if (contractResult.value.length === 1) setContractId(contractResult.value[0].id);
      }
      if (zoneResult.status === "fulfilled") setZoneOptions(zoneResult.value);
      else setZoneLoadError(zoneResult.reason instanceof ApiError ? zoneResult.reason.userMessage : "Impossible de charger les secteurs et les zones. Appliquez la migration SQL 0004.");
      setContractsLoaded(true);
    });
    return () => { active = false; };
  }, []);

  function updateSensibilisation(index: number, patch: Partial<SensibilisationEntry>) {
    setReport((current) => ({ ...current, sensibilisations: current.sensibilisations.map((row, i) => i === index ? { ...row, ...patch } : row) }));
  }

  function updateIndicator(index: number, patch: Partial<DailyIndicatorEntry>) {
    setReport((current) => ({ ...current, indicateurs: current.indicateurs.map((row, i) => i === index ? { ...row, ...patch } : row) }));
  }

  function updateIndicatorDay(index: number, dayIndex: number, value: string) {
    setReport((current) => ({
      ...current,
      indicateurs: current.indicateurs.map((row, i) => i === index ? { ...row, daily: row.daily.map((entry, j) => j === dayIndex ? value : entry) } : row),
    }));
  }

  function updateEvent(index: number, patch: Partial<UndesiredEventEntry>) {
    setReport((current) => ({ ...current, evenements: current.evenements.map((row, i) => i === index ? { ...row, ...patch } : row) }));
  }

  function updateWaste(index: number, patch: Partial<WasteEntry>) {
    setReport((current) => ({ ...current, dechets: current.dechets.map((row, i) => i === index ? { ...row, ...patch } : row) }));
  }

  function updateEquipment(index: number, patch: Partial<EquipmentEntry>) {
    setReport((current) => ({ ...current, engins: current.engins.map((row, i) => i === index ? { ...row, ...patch } : row) }));
  }

  function validate() {
    const errors: Record<string, string> = {};
    if (!periodeDebut) errors.periodeDebut = "Date de début requise.";
    else if (!isValidDate(periodeDebut)) errors.periodeDebut = "Saisissez une date de début valide.";
    if (!periodeFin) errors.periodeFin = "Date de fin requise.";
    else if (!isValidDate(periodeFin)) errors.periodeFin = "Saisissez une date de fin valide.";
    if (isValidDate(periodeDebut) && isValidDate(periodeFin) && periodeFin < periodeDebut) errors.periodeFin = "La date de fin doit être postérieure à la date de début.";
    if (!report.sector) errors.sector = "Sélectionnez un secteur.";
    if (!report.unit) errors.unit = "Sélectionnez une unité.";
    if (!report.location) errors.location = "Sélectionnez un emplacement.";
    if (contracts.length > 1 && !contractId) errors.contractId = "Sélectionnez le contrat concerné.";
    if (!signatureDataUrl) errors.signature = "Le visa du chef de chantier / représentant du contractant est requis.";
    return errors;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitState("submitting");
    setSubmitError(null);
    setStoragePath(null);
    let objectPath: string | null = null;
    const reportDetails = { dailyReport: JSON.stringify(report) };
    try {
      const doc = generateFormulaire6Pdf({ periodeDebut, periodeFin, report, signatureDataUrl: signatureDataUrl ?? "" });
      const pdfBase64 = doc.output("datauristring").split(",")[1];
      const contractNumber = selectedContract?.numeroContrat ?? "SVN";
      doc.save(`Rapport-journalier-${contractNumber}-${periodeDebut}.pdf`);
      const archived = await api.uploadForm6Pdf({ periodeDebut, pdfBase64 });
      objectPath = archived.objectPath;
      setStoragePath(objectPath);

      if (contractId) {
        const sumIndicator = (label: string) => rowTotal(report.indicateurs.find((indicator) => indicator.label === label)?.daily ?? []);
        await api.submitForm6({
          contractId,
          periodeDebut,
          periodeFin,
          tauxActionsAccident: null,
          nbSpa: null,
          nbSor: sumIndicator("Nombre total de SOR"),
          tauxActionsSor: null,
          tauxActionsEvaluations: null,
          observations: reportDetails,
          signatureImageUrl: signatureDataUrl,
          pdfUrl: objectPath,
        });
      }
      setSubmitState("success");
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      setSubmitError(apiError ? objectPath ? `PDF archivé, mais rapport non enregistré : ${apiError.userMessage}` : `PDF généré mais non archivé : ${apiError.userMessage}` : "Échec de la génération du PDF.");
      setSubmitState("error");
    }
  }

  if (submitState === "success") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center">
        <CheckCircle2 className="h-10 w-10 text-ok" />
        <p className="mt-3 text-[15px] font-semibold text-ink">Rapport journalier généré</p>
        <p className="mt-1 max-w-sm text-[13px] text-ink2">PDF téléchargé et archivé dans le bucket PDF ({storagePath}){contractId ? " ; rapport enregistré dans le dashboard." : ". Aucun contrat lié : le rapport ne figure pas dans le dashboard."}</p>
        <Button className="mt-5" variant="secondary" onClick={() => window.location.reload()}>Saisir un nouveau rapport</Button>
      </main>
    );
  }

  if (!contractsLoaded) {
    return <main className="flex min-h-screen items-center justify-center gap-2 bg-bg text-[13px] text-ink2"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</main>;
  }

  if (zoneLoadError) {
    return <main className="flex min-h-screen items-center justify-center bg-bg px-4"><p className="max-w-xl rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{zoneLoadError}</p></main>;
  }

  const reportZone = [report.unit, report.location].filter(Boolean).join(" — ");

  return (
    <main className="min-h-screen bg-[#f5f7f3] px-3 py-5 text-ink sm:px-5 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <Link to="/" className="inline-flex text-[12px] text-ink2 hover:text-ink">← Choisir un formulaire</Link>
        <header className="grid grid-cols-[auto_1fr_auto] items-center gap-3 border border-dashed border-[#83917b] bg-white px-3 py-2 sm:gap-5 sm:px-5">
          <img src={svnLogoDataUrl} alt="Logo SVN" className="h-auto w-20 object-contain sm:w-28" />
          <h1 className="text-center text-base font-bold sm:text-lg">Rapport Journalier</h1>
          <div className="text-right text-[10px] leading-4 text-slate-700 sm:text-xs">IND_HSE_43_A<br />{dateLabel(periodeDebut || new Date().toISOString().slice(0, 10))}<br />Page 1 sur 1</div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!contracts.length && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">Aucun contrat disponible : le PDF pourra être téléchargé et archivé, mais il ne sera pas ajouté au dashboard.</p>}
          {contracts.length > 1 && (
            <section className="rounded-lg border border-line bg-white p-4">
              <Field label="Contrat concerné" required error={fieldErrors.contractId}>
                <Select value={contractId} onChange={(event) => setContractId(event.target.value)}>
                  <option value="">Sélectionner un contrat</option>
                  {contracts.map((contract) => <option key={contract.id} value={contract.id}>{contract.numeroContrat} — {contract.libelle}</option>)}
                </Select>
              </Field>
            </section>
          )}

          <section className="rounded-lg border border-line bg-white p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.2fr]">
              <Field label="Date de début" required error={fieldErrors.periodeDebut}><Input type="date" value={periodeDebut} onChange={(event) => setPeriodeDebut(event.target.value)} /></Field>
              <Field label="Date de fin" required error={fieldErrors.periodeFin}><Input type="date" value={periodeFin} onChange={(event) => setPeriodeFin(event.target.value)} /></Field>
              <Field label="Secteur" required error={fieldErrors.sector}><Select value={report.sector} onChange={(event) => setReport((current) => ({ ...current, sector: event.target.value, unit: "", location: "" }))}><option value="">Choisir un secteur</option>{sectorOptions.map((sector) => <option key={sector} value={sector}>{sector}</option>)}</Select></Field>
              <Field label="Unité" required error={fieldErrors.unit}><Select value={report.unit} disabled={!report.sector} onChange={(event) => setReport((current) => ({ ...current, unit: event.target.value, location: "" }))}><option value="">Choisir une unité</option>{unitOptions.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</Select></Field>
              <Field label="Emplacement" required error={fieldErrors.location}><Select value={report.location} disabled={!report.unit} onChange={(event) => setReport((current) => ({ ...current, location: event.target.value }))}><option value="">Choisir un emplacement</option>{locationOptions.map((location) => <option key={location} value={location}>{location}</option>)}</Select></Field>
            </div>
          </section>

          <ReportSection title="Sensibilisations">
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead><tr>{["Zone", "Jours", "Thèmes", "Nombre de participants", "Durée en min", "Commentaires"].map((label) => <th key={label} className={thClass}>{label}</th>)}</tr></thead>
                <tbody>
                  {report.sensibilisations.map((row, index) => (
                    <tr key={row.day}>
                      {index === 0 && <td rowSpan={report.sensibilisations.length} className={`${tdClass} text-center font-medium`}>{reportZone || "—"}</td>}
                      <td className={`${tdClass} whitespace-nowrap text-center`}>{row.day}</td>
                      <td className={tdClass}><CompactTextarea aria-label={`${row.day} thème`} rows={1} value={row.theme} onChange={(event) => updateSensibilisation(index, { theme: event.target.value })} /></td>
                      <td className={tdClass}><CompactInput aria-label={`${row.day} participants`} inputMode="numeric" type="number" min="0" step="1" value={row.participants} onChange={(event) => updateSensibilisation(index, { participants: event.target.value })} /></td>
                      <td className={tdClass}><CompactInput aria-label={`${row.day} durée en minutes`} inputMode="numeric" type="number" min="0" step="1" value={row.minutes} onChange={(event) => updateSensibilisation(index, { minutes: event.target.value })} /></td>
                      <td className={tdClass}><CompactTextarea aria-label={`${row.day} commentaires`} rows={1} value={row.comments} onChange={(event) => updateSensibilisation(index, { comments: event.target.value })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ReportSection>

          <ReportSection title="Indicateur HSE">
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead><tr><th className={thClass}>Indicateur</th>{REPORT_DAYS.map((day, index) => <th key={`${day}-${index}`} className={thClass}>{day.slice(0, 1)}</th>)}<th className={thClass}>Total</th><th className={thClass}>Observations</th></tr></thead>
                <tbody>
                  {report.indicateurs.map((row, index) => (
                    <tr key={row.label}>
                      <td className={`${tdClass} min-w-48 font-medium`}>{row.label}</td>
                      {row.daily.map((value, dayIndex) => <td key={dayIndex} className={tdClass}><CompactInput aria-label={`${row.label}, ${REPORT_DAYS[dayIndex]}`} inputMode="numeric" type="number" min="0" step="1" value={value} onChange={(event) => updateIndicatorDay(index, dayIndex, event.target.value)} className="min-w-12 px-1 text-center" /></td>)}
                      <td className={`${tdClass} text-center font-semibold`}>{displayTotal(row.daily)}</td>
                      <td className={tdClass}><CompactTextarea aria-label={`${row.label}, observations`} rows={1} value={row.observation} onChange={(event) => updateIndicator(index, { observation: event.target.value })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ReportSection>

          <ReportSection title="Événements indésirables (incidents, presqu’accidents, accidents)" action={<Button type="button" size="sm" onClick={() => setReport((current) => ({ ...current, evenements: [...current.evenements, { zone: "", description: "", hour: "", immediateActions: "" }] }))}><Plus className="h-3.5 w-3.5" />Ajouter</Button>}>
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead><tr>{["Zone", "Description", "Heure", "Actions immédiates", ""].map((label, index) => <th key={index} className={thClass}>{label}</th>)}</tr></thead>
                <tbody>{report.evenements.map((row, index) => <tr key={index}>
                  <td className={tdClass}><CompactInput aria-label="Zone de l’événement" value={row.zone} onChange={(event) => updateEvent(index, { zone: event.target.value })} /></td>
                  <td className={tdClass}><CompactTextarea aria-label="Description de l’événement" rows={1} value={row.description} onChange={(event) => updateEvent(index, { description: event.target.value })} /></td>
                  <td className={tdClass}><CompactInput aria-label="Heure de l’événement" type="time" value={row.hour} onChange={(event) => updateEvent(index, { hour: event.target.value })} /></td>
                  <td className={tdClass}><CompactTextarea aria-label="Actions immédiates" rows={1} value={row.immediateActions} onChange={(event) => updateEvent(index, { immediateActions: event.target.value })} /></td>
                  <td className={tdClass}><button type="button" aria-label="Supprimer l’événement" disabled={report.evenements.length === 1} onClick={() => setReport((current) => ({ ...current, evenements: current.evenements.filter((_, i) => i !== index) }))} className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button></td>
                </tr>)}</tbody>
              </table>
            </div>
          </ReportSection>

          <ReportSection title="Déchets évacués">
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead><tr>{["Type de déchets", "Nature des déchets", "Couleur de la benne", "Quantité évacuée", "Observations"].map((label) => <th key={label} className={thClass}>{label}</th>)}</tr></thead>
                <tbody>{report.dechets.map((row, index) => <tr key={index}>
                  <td className={tdClass}>{row.type}</td><td className={tdClass}>{row.nature}</td><td className={tdClass}>{row.binColor}</td>
                  <td className={tdClass}><CompactInput aria-label={`${row.type}, quantité évacuée`} inputMode="decimal" type="number" min="0" step="any" value={row.quantity} onChange={(event) => updateWaste(index, { quantity: event.target.value })} /></td>
                  <td className={tdClass}><CompactTextarea aria-label={`${row.type}, observations`} rows={1} value={row.observation} onChange={(event) => updateWaste(index, { observation: event.target.value })} /></td>
                </tr>)}</tbody>
              </table>
            </div>
          </ReportSection>

          <ReportSection title="Engins et matériels" action={<Button type="button" size="sm" onClick={() => setReport((current) => ({ ...current, engins: [...current.engins, { designation: "", condition: "", zone: "", observation: "" }] }))}><Plus className="h-3.5 w-3.5" />Ajouter</Button>}>
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead><tr>{["Désignation", "État", "Affectation / Zone", "Observations", ""].map((label, index) => <th key={index} className={thClass}>{label}</th>)}</tr></thead>
                <tbody>{report.engins.map((row, index) => <tr key={index}>
                  <td className={tdClass}><CompactInput aria-label="Désignation de l’engin" value={row.designation} onChange={(event) => updateEquipment(index, { designation: event.target.value })} /></td>
                  <td className={tdClass}><Select aria-label="État de l’engin" value={row.condition} onChange={(event) => updateEquipment(index, { condition: event.target.value as EquipmentEntry["condition"] })}><option value="">—</option><option value="Bon">Bon</option><option value="En panne">En panne</option></Select></td>
                  <td className={tdClass}><CompactInput aria-label="Affectation ou zone de l’engin" value={row.zone} onChange={(event) => updateEquipment(index, { zone: event.target.value })} /></td>
                  <td className={tdClass}><CompactTextarea aria-label="Observations sur l’engin" rows={1} value={row.observation} onChange={(event) => updateEquipment(index, { observation: event.target.value })} /></td>
                  <td className={tdClass}><button type="button" aria-label="Supprimer l’engin" disabled={report.engins.length === 1} onClick={() => setReport((current) => ({ ...current, engins: current.engins.filter((_, i) => i !== index) }))} className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button></td>
                </tr>)}</tbody>
              </table>
            </div>
          </ReportSection>

          <ReportSection title="Visa du chef de chantier / représentant du contractant">
            <div className="p-4"><SignaturePad onChange={setSignatureDataUrl} error={fieldErrors.signature} signatureLabel="Signature du chef de chantier / représentant du contractant" height={120} /></div>
          </ReportSection>

          {submitError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{submitError}</div>}
          <Button type="submit" variant="primary" className="w-full" disabled={submitState === "submitting"}>
            {submitState === "submitting" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            {submitState === "submitting" ? "Génération…" : "Générer le rapport PDF"}
          </Button>
        </form>
      </div>
    </main>
  );
}
