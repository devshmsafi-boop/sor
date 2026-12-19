import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowRight, Download, FileSpreadsheet, Loader2, Search, ShieldCheck } from "lucide-react";
import { Modal } from "../components/ui/Overlays";
import { api, ApiError } from "../api/client";
import type { ContractDTO, Form6SubmissionSummaryDTO } from "../api/client";
import type { SorObservation } from "../types";
import { formatDate } from "../utils/format";
import { exportAllSorReportsToXlsx } from "../utils/excelExport";

const statusTone: Record<string, string> = {
  Open: "bg-amber-50 text-amber-700",
  "In review": "bg-blue-50 text-blue-700",
  "Action assigned": "bg-violet-50 text-violet-700",
  Closed: "bg-emerald-50 text-emerald-700",
};

function groupCount(items: SorObservation[], getLabel: (item: SorObservation) => string) {
  const groups = new Map<string, number>();
  for (const item of items) {
    const label = getLabel(item).trim() || "Non renseigné";
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  return [...groups].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 5);
}

function formatSorDate(sor: SorObservation) {
  return `${formatDate(sor.date)}${sor.time ? ` · ${sor.time}` : ""}`;
}

function CauseBars({ title, items }: { title: string; items: { label: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
      <div className="mt-4 space-y-3">
        {items.length ? items.map((item) => (
          <div key={item.label}>
            <div className="mb-1 flex items-center justify-between gap-3 text-xs">
              <span className="min-w-0 truncate text-slate-600">{item.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-slate-800">{item.count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-700" style={{ width: `${(item.count / max) * 100}%` }} />
            </div>
          </div>
        )) : <p className="py-8 text-center text-xs text-slate-400">Aucune observation</p>}
      </div>
    </section>
  );
}

export default function SorDashboard() {
  const [sors, setSors] = useState<SorObservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<SorObservation | null>(null);
  const [downloadingSorId, setDownloadingSorId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.listSors().then((items) => {
      if (!active) return;
      setSors(items);
      setLoading(false);
    }).catch((error) => {
      if (!active) return;
      setLoadError(error instanceof ApiError ? error.userMessage : "Impossible de charger les rapports SOR.");
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr");
    if (!query) return sors;
    return sors.filter((sor) =>
      `${sor.ref} ${sor.observerName} ${sor.description} ${sor.rootCause} ${sor.category} ${sor.status}`
        .toLocaleLowerCase("fr").includes(query)
    );
  }, [search, sors]);

  const causes = useMemo(() => groupCount(sors, (sor) => sor.rootCause || sor.category), [sors]);
  const observers = useMemo(() => groupCount(sors, (sor) => sor.observerName), [sors]);
  const openCount = sors.filter((sor) => sor.status !== "Closed").length;
  const closedCount = sors.length - openCount;

  async function openSorPdf(id: string) {
    setDownloadingSorId(id);
    const pdfWindow = window.open("about:blank", "_blank");
    if (pdfWindow) pdfWindow.opener = null;
    try {
      const { signedUrl } = await api.getSorPdfUrl(id);
      if (pdfWindow) pdfWindow.location.replace(signedUrl);
      else window.location.assign(signedUrl);
    } catch {
      pdfWindow?.close();
    } finally {
      setDownloadingSorId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md bg-emerald-800 text-xs font-bold text-white">SOR</span>
            <h1 className="truncate text-sm font-medium text-slate-600">Rapports d’observation sécurité</h1>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" /> Lecture seule
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">HSE · SOR & RAPPORT JOURNALIER</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Tableau de bord</h2>
            <p className="mt-1 text-sm text-slate-500">Consultation des rapports SOR et des rapports journaliers archivés</p>
          </div>
          <div className="grid min-w-[250px] grid-cols-3 gap-2">
            <Stat label="Rapports" value={sors.length} />
            <Stat label="À suivre" value={openCount} />
            <Stat label="Clôturés" value={closedCount} />
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Chargement des rapports…</div>
        ) : loadError ? (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{loadError}</div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <CauseBars title="Causes indirectes principales" items={causes} />
              <CauseBars title="Rapports par observateur" items={observers} />
            </div>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800">Rapports SOR</h2>
                  <p className="mt-0.5 text-xs text-slate-500">{filtered.length} rapport{filtered.length === 1 ? "" : "s"}</p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <label className="relative block w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Rechercher un rapport…"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={!sors.length}
                    onClick={() => exportAllSorReportsToXlsx(sors)}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-emerald-800 bg-emerald-800 px-3 text-xs font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                    title="Télécharger tous les rapports SOR au format Excel"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Exporter Excel
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">SOR N°</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Observateur</th>
                      <th className="px-4 py-3">Observation</th><th className="px-4 py-3">Cause</th><th className="px-4 py-3">Classe</th><th className="px-4 py-3">PDF</th><th className="w-10 px-3 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((sor) => (
                      <tr
                        key={sor.id}
                        tabIndex={0}
                        onClick={() => setSelected(sor)}
                        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(sor); } }}
                        className="cursor-pointer text-xs transition hover:bg-emerald-50/50 focus:bg-emerald-50/50 focus:outline-none"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">{sor.ref}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatSorDate(sor)}</td>
                        <td className="px-4 py-3 text-slate-600">{sor.observerName || "—"}</td>
                        <td className="max-w-[280px] px-4 py-3 text-slate-700"><span className="line-clamp-1">{sor.description}</span></td>
                        <td className="max-w-[180px] px-4 py-3 text-slate-600"><span className="line-clamp-1">{sor.rootCause || "—"}</span></td>
                        <td className="whitespace-nowrap px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{sor.category}</span></td>
                        <td className="px-4 py-3" onClick={(event) => event.stopPropagation()}>
                          {sor.pdfUrl ? <button type="button" disabled={downloadingSorId === sor.id} onClick={() => void openSorPdf(sor.id)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-[10px] font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">{downloadingSorId === sor.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} PDF</button> : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-3 py-3 text-right text-slate-400"><ArrowRight className="inline h-4 w-4" /></td>
                      </tr>
                    ))}
                    {!filtered.length && <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">Aucun rapport SOR trouvé.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
        <Form6Reports />
      </main>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `SOR ${selected.ref}` : "Détail SOR"} subtitle={selected ? formatSorDate(selected) : undefined} size="md">
        {selected && <SorDetails sor={selected} />}
      </Modal>
    </div>
  );
}

function Form6Reports() {
  const [items, setItems] = useState<Form6SubmissionSummaryDTO[]>([]);
  const [contracts, setContracts] = useState<ContractDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.listForm6Submissions(), api.listContracts()])
      .then(([submissions, contractList]) => {
        if (!active) return;
        setItems(submissions);
        setContracts(contractList);
      })
      .catch((loadError) => {
        if (!active) return;
        setError(loadError instanceof ApiError ? loadError.userMessage : "Impossible de charger les rapports journaliers.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function openPdf(id: string) {
    setDownloadingId(id);
    setError("");
    const pdfWindow = window.open("about:blank", "_blank");
    if (pdfWindow) pdfWindow.opener = null;
    try {
      const { signedUrl } = await api.getForm6PdfUrl(id);
      if (pdfWindow) pdfWindow.location.replace(signedUrl);
      else window.location.assign(signedUrl);
    } catch (downloadError) {
      pdfWindow?.close();
      setError(downloadError instanceof ApiError ? downloadError.userMessage : "Impossible de préparer le téléchargement du PDF.");
    } finally {
      setDownloadingId(null);
    }
  }

  const contractNumbers = new Map(contracts.map((contract) => [contract.id, contract.numeroContrat]));

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Rapports journaliers</h2>
          <p className="mt-0.5 text-xs text-slate-500">{items.length} rapport{items.length === 1 ? "" : "s"} · PDF archivés</p>
        </div>
      </div>
      {error && <div className="border-b border-red-100 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>}
      {loading ? (
        <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Chargement des rapports journaliers…</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Période</th><th className="px-4 py-3">Contrat</th><th className="px-4 py-3">Heures</th>
                <th className="px-4 py-3">Accidents avec / sans arrêt</th><th className="px-4 py-3">SPA / SOR</th><th className="px-4 py-3">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="text-xs">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">{formatDate(item.periodeDebut)} – {formatDate(item.periodeFin)}</td>
                  <td className="px-4 py-3 text-slate-600">{contractNumbers.get(item.contractId) ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">{item.heuresTravaillees}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">{item.accidentsAvecArret} / {item.accidentsSansArret}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">{item.nbSpa ?? "—"} / {item.nbSor}</td>
                  <td className="px-4 py-3">
                    {item.pdfUrl ? (
                      <button type="button" onClick={() => void openPdf(item.id)} disabled={downloadingId === item.id} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">
                        {downloadingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                        Télécharger
                      </button>
                    ) : <span className="text-slate-400">PDF indisponible</span>}
                  </td>
                </tr>
              ))}
              {!items.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">Aucun rapport journalier enregistré.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm"><p className="text-[10px] text-slate-500">{label}</p><p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{value}</p></div>;
}

function SorDetails({ sor }: { sor: SorObservation }) {
  return (
    <div className="space-y-4 text-sm">
      <div className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-2 rounded-lg bg-slate-50 p-3 text-xs">
        <DetailRow label="Date" value={formatSorDate(sor)} />
        <DetailRow label="Observateur" value={sor.observerName || "—"} />
        <DetailRow label="Classe" value={sor.category} />
        <DetailRow label="Classification cause" value={sor.causeClassification || "—"} />
        <DetailRow label="Statut" value={<span className={`rounded-full px-2 py-1 text-[10px] font-medium ${statusTone[sor.status] ?? "bg-slate-100 text-slate-600"}`}>{sor.status}</span>} />
      </div>
      <DetailBlock label="Observation" value={sor.description} />
      <DetailBlock label="Cause" value={sor.rootCause || "—"} />
      <DetailBlock label="Action immédiate" value={sor.immediateAction || "—"} />
      <DetailBlock label="Action corrective / prévention" value={sor.correctiveAction || "—"} />
      {Object.entries(sor.reportDetails).map(([key, value]) => <DetailRow key={key} label={key} value={String(value)} />)}
      <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-400">Consultation uniquement · aucune modification disponible</p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return <><span className="text-slate-500">{label}</span><span className="font-medium text-slate-800">{value}</span></>;
}

function DetailBlock({ label, value }: { label: string; value: string }) {
  return <div><p className="mb-1 text-xs font-semibold text-slate-500">{label}</p><p className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm leading-5 text-slate-800">{value}</p></div>;
}
