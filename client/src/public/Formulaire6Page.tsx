import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileDown, Hexagon, Loader2 } from "lucide-react";
import { Button, Field, Input, Textarea } from "../components/ui/primitives";
import { SignaturePad } from "./components/SignaturePad";
import { generateFormulaire6Pdf } from "./pdf/generateFormulaire6Pdf";
import { api, ApiError, type ContractDTO } from "../api/client";

/**
 * Les 8 indicateurs du Formulaire n°6, dans l'ordre exact du tableau de
 * l'Annexe S-HSE-27. `nullable: true` reproduit les cases où le PDF de
 * référence porte « NA » (ex. aucun accident sur la période) : le champ
 * reste vide par défaut plutôt que pré-rempli à 0.
 */
const INDICATOR_FIELDS = [
  { key: "heuresTravaillees", label: "Nombre des heures travaillées (Heures/Homme)", nullable: false },
  { key: "accidentsAvecArret", label: "Nombre d'accident avec arrêt d'activité", nullable: false },
  { key: "accidentsSansArret", label: "Nombre d'accident sans arrêt d'activité", nullable: false },
  {
    key: "tauxActionsAccident",
    label: "Taux de réalisation des actions issues des analyses d'accident (%)",
    nullable: true,
  },
  { key: "nbSpa", label: "Nombre des SPA réalisées", nullable: true },
  { key: "nbSor", label: "Nombre des SOR réalisées", nullable: false },
  { key: "tauxActionsSor", label: "Taux de réalisation des actions issues des SOR (%)", nullable: true },
  {
    key: "tauxActionsEvaluations",
    label: "Taux de réalisation des actions issues des évaluations périodiques du CP et HSE OCP (%)",
    nullable: true,
  },
] as const;

type IndicatorKey = (typeof INDICATOR_FIELDS)[number]["key"];

interface IndicatorEntry {
  valeur: string;
  observation: string;
}

type IndicatorState = Record<IndicatorKey, IndicatorEntry>;

function emptyIndicators(): IndicatorState {
  return INDICATOR_FIELDS.reduce((acc, f) => {
    acc[f.key] = { valeur: f.nullable ? "" : "0", observation: "" };
    return acc;
  }, {} as IndicatorState);
}

type LoadState = "loading" | "ready" | "error";
type SubmitState = "idle" | "submitting" | "success" | "error";

const DEFAULT_CONTRACT = {
  numeroContrat: "2200006309/26",
  libelle: "Soutraitance des travaux de proccédés des Atelier Phosphoriques MPI SAFI",
  chefDeProjet: "SAID NAJIH",
  entreprise: "SVN",
  dureeTravaux: "1 ans",
  frequenceSuivi: "Mensuell",
};

export default function Formulaire6Page() {
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [contracts, setContracts] = useState<ContractDTO[]>([]);
  const [contractId, setContractId] = useState<string>("");

  const [periodeDebut, setPeriodeDebut] = useState("2026-01-01");
  const [periodeFin, setPeriodeFin] = useState("2026-02-01");
  const [indicators, setIndicators] = useState<IndicatorState>(emptyIndicators);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [storagePath, setStoragePath] = useState<string | null>(null);

  // Le bloc contrat (Contrat N° / Libellé / Chef de projet / Entreprise /
  // Durée / Fréquence) est toujours chargé depuis la base, jamais saisi à
  // la main : on liste les contrats disponibles (lecture publique, policy
  // RLS `read anon`) et on sélectionne celui concerné par ce rapport.
  useEffect(() => {
    let active = true;
    api
      .listContracts()
      .then((list) => {
        if (!active) return;
        setContracts(list);
        if (list.length === 1) setContractId(list[0].id);
        setLoadState("ready");
      })
      .catch((err) => {
        if (!active) return;
        const apiErr = err instanceof ApiError ? err : null;
        setLoadError(apiErr?.userMessage ?? "Impossible de charger la liste des contrats.");
        setContracts([]);
        setLoadState("ready");
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedContract = useMemo(
    () => contracts.find((c) => c.id === contractId) ?? null,
    [contracts, contractId]
  );

  function updateIndicator(key: IndicatorKey, patch: Partial<IndicatorEntry>) {
    setIndicators((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  function parseNumberField(key: IndicatorKey, nullable: boolean): number | null {
    const raw = indicators[key].valeur.trim();
    if (!raw) return nullable ? null : NaN;
    const n = Number(raw.replace(",", "."));
    return Number.isFinite(n) ? n : NaN;
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (contracts.length > 1 && !contractId) errors.contractId = "Sélectionnez le contrat concerné.";
    if (!periodeDebut) errors.periodeDebut = "Date de début requise.";
    if (!periodeFin) errors.periodeFin = "Date de fin requise.";
    if (periodeDebut && periodeFin && periodeFin < periodeDebut) {
      errors.periodeFin = "La fin de période ne peut pas précéder le début.";
    }
    for (const f of INDICATOR_FIELDS) {
      const n = parseNumberField(f.key, f.nullable);
      if (Number.isNaN(n)) {
        errors[f.key] = f.nullable
          ? "Valeur numérique invalide (laisser vide si non applicable)."
          : "Valeur numérique obligatoire.";
      }
    }
    if (!signatureDataUrl) errors.signature = "La signature est obligatoire avant génération du PDF.";
    return errors;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitState("submitting");
    setSubmitError(null);
    setStoragePath(null);
    const contract = selectedContract ?? DEFAULT_CONTRACT;

    let objectPath: string | null = null;
    try {
      const doc = generateFormulaire6Pdf({
        contrat: contract,
        periodeDebut,
        periodeFin,
        indicateurs: {
          heuresTravaillees: { valeur: indicators.heuresTravaillees.valeur, observation: indicators.heuresTravaillees.observation },
          accidentsAvecArret: { valeur: indicators.accidentsAvecArret.valeur, observation: indicators.accidentsAvecArret.observation },
          accidentsSansArret: { valeur: indicators.accidentsSansArret.valeur, observation: indicators.accidentsSansArret.observation },
          tauxActionsAccident: { valeur: indicators.tauxActionsAccident.valeur || "NA", observation: indicators.tauxActionsAccident.observation },
          nbSpa: { valeur: indicators.nbSpa.valeur || "NA", observation: indicators.nbSpa.observation },
          nbSor: { valeur: indicators.nbSor.valeur, observation: indicators.nbSor.observation },
          tauxActionsSor: { valeur: indicators.tauxActionsSor.valeur || "NA", observation: indicators.tauxActionsSor.observation },
          tauxActionsEvaluations: {
            valeur: indicators.tauxActionsEvaluations.valeur || "NA",
            observation: indicators.tauxActionsEvaluations.observation,
          },
        },
        signatureDataUrl: signatureDataUrl ?? "",
      });
      const dataUrl = doc.output("datauristring");
      const pdfBase64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      doc.save(`Formulaire-n6-${contract.numeroContrat}-${periodeDebut}.pdf`);
      const archived = await api.uploadForm6Pdf({ periodeDebut, pdfBase64 });
      objectPath = archived.objectPath;
      setStoragePath(objectPath);
      if (contractId) {
        await api.submitForm6({
          contractId,
          periodeDebut,
          periodeFin,
          heuresTravaillees: parseNumberField("heuresTravaillees", false)!,
          accidentsAvecArret: parseNumberField("accidentsAvecArret", false)!,
          accidentsSansArret: parseNumberField("accidentsSansArret", false)!,
          tauxActionsAccident: parseNumberField("tauxActionsAccident", true),
          nbSpa: parseNumberField("nbSpa", true),
          nbSor: parseNumberField("nbSor", false)!,
          tauxActionsSor: parseNumberField("tauxActionsSor", true),
          tauxActionsEvaluations: parseNumberField("tauxActionsEvaluations", true),
          observations: Object.fromEntries(INDICATOR_FIELDS.map((field) => [field.key, indicators[field.key].observation])),
          signatureImageUrl: signatureDataUrl,
          pdfUrl: objectPath,
        });
      }
      setSubmitState("success");
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setSubmitError(
        apiErr
          ? objectPath
            ? `PDF archivé, mais rapport non enregistré : ${apiErr.userMessage}`
            : `PDF généré mais non archivé : ${apiErr.userMessage}`
          : "Échec de la génération du PDF."
      );
      setSubmitState("error");
      return;
    }

  }

  if (submitState === "success") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center">
        <CheckCircle2 className="h-10 w-10 text-ok" />
        <p className="mt-3 text-[15px] font-semibold text-ink">
          {contractId ? "PDF généré, archivé et enregistré" : "PDF généré et archivé"}
        </p>
        <p className="mt-1 max-w-sm text-[13px] text-ink2">
          {contractId
            ? `Téléchargé, archivé dans le bucket PDF (${storagePath}) et enregistré dans form6_submissions.`
            : `Téléchargé et enregistré dans le bucket PDF (${storagePath}). Aucun contrat lié n’étant disponible, la ligne n’a pas été insérée dans form6_submissions.`}
        </p>
        <Button className="mt-5" variant="secondary" onClick={() => window.location.reload()}>
          Soumettre un nouveau rapport
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center bg-bg px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#12784f] ring-1 ring-inset ring-white/20">
          <Hexagon className="h-5 w-5 text-[#f7d574]" strokeWidth={2.3} />
        </span>
        <div>
          <p className="text-[14px] font-semibold text-ink">Formulaire n°6 — Reporting des indicateurs HSE</p>
          <p className="text-[12px] text-ink2">Annexe S-HSE-27 · OCP</p>
        </div>
      </div>

      {loadState === "loading" && (
        <div className="flex items-center gap-2 text-[13px] text-ink2">
          <Loader2 className="h-4 w-4 animate-spin" /> Chargement du contrat…
        </div>
      )}

      {loadState === "error" && (
        <div className="card w-full max-w-[720px] border-bad/40 bg-bad/10 px-5 py-4 text-[13px] text-bad">
          {loadError}
        </div>
      )}

      {loadState === "ready" && (
        <form onSubmit={handleSubmit} className="w-full max-w-[720px] space-y-4">
          {/* Bloc contrat — lecture seule, chargé depuis la base */}
          <section className="card px-5 py-4">
            <h2 className="mb-3 text-[13px] font-semibold text-ink">Contrat</h2>
            {contracts.length > 1 ? (
              <Field label="Contrat concerné par ce rapport" required error={fieldErrors.contractId}>
                <select
                  className="h-9 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[13px] text-ink"
                  value={contractId}
                  onChange={(e) => setContractId(e.target.value)}
                >
                  <option value="">— Sélectionner —</option>
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.numeroContrat} — {c.libelle}
                    </option>
                  ))}
                </select>
              </Field>
            ) : contracts.length === 0 ? (
              <p className={`text-[13px] ${loadError ? "text-bad" : "text-ink2"}`}>
                {loadError ?? "Aucun contrat lié disponible. Le PDF pourra être généré, mais la soumission ne sera pas inscrite dans form6_submissions."}
              </p>
            ) : null}

            {(selectedContract || contracts.length === 0) && (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
                <div>
                  <dt className="text-ink3">Contrat N°</dt>
                  <dd className="text-ink">{(selectedContract ?? DEFAULT_CONTRACT).numeroContrat}</dd>
                </div>
                <div>
                  <dt className="text-ink3">Entreprise</dt>
                  <dd className="text-ink">{(selectedContract ?? DEFAULT_CONTRACT).entreprise}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-ink3">Libellé</dt>
                  <dd className="text-ink">{(selectedContract ?? DEFAULT_CONTRACT).libelle}</dd>
                </div>
                <div>
                  <dt className="text-ink3">Chef de projet</dt>
                  <dd className="text-ink">{(selectedContract ?? DEFAULT_CONTRACT).chefDeProjet}</dd>
                </div>
                <div>
                  <dt className="text-ink3">Durée des travaux</dt>
                  <dd className="text-ink">{(selectedContract ?? DEFAULT_CONTRACT).dureeTravaux}</dd>
                </div>
                <div>
                  <dt className="text-ink3">Fréquence de suivi</dt>
                  <dd className="text-ink">{(selectedContract ?? DEFAULT_CONTRACT).frequenceSuivi}</dd>
                </div>
              </dl>
            )}
          </section>

          {/* Période */}
          <section className="card px-5 py-4">
            <h2 className="mb-3 text-[13px] font-semibold text-ink">Période</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Du" required error={fieldErrors.periodeDebut}>
                <Input type="date" value={periodeDebut} onChange={(e) => setPeriodeDebut(e.target.value)} />
              </Field>
              <Field label="Au" required error={fieldErrors.periodeFin}>
                <Input type="date" value={periodeFin} onChange={(e) => setPeriodeFin(e.target.value)} />
              </Field>
            </div>
          </section>

          {/* Indicateurs */}
          <section className="card px-5 py-4">
            <h2 className="mb-3 text-[13px] font-semibold text-ink">Indicateurs</h2>
            <div className="space-y-3">
              {INDICATOR_FIELDS.map((f) => (
                <div key={f.key} className="rounded-[10px] border border-line p-3">
                  <p className="mb-2 text-[12.5px] font-medium text-ink">
                    {f.label}
                    {!f.nullable && <span className="text-bad"> *</span>}
                  </p>
                  <div className="grid grid-cols-[120px_1fr] gap-2.5">
                    <Field label="Valeur" error={fieldErrors[f.key]}>
                      <Input
                        inputMode="decimal"
                        placeholder={f.nullable ? "NA" : "0"}
                        value={indicators[f.key].valeur}
                        onChange={(e) => updateIndicator(f.key, { valeur: e.target.value })}
                      />
                    </Field>
                    <Field label="Observations" hint={f.nullable ? "Laisser vide si non applicable (NA)." : undefined}>
                      <Textarea
                        rows={1}
                        value={indicators[f.key].observation}
                        onChange={(e) => updateIndicator(f.key, { observation: e.target.value })}
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Signature */}
          <section className="card px-5 py-4">
            <h2 className="mb-3 text-[13px] font-semibold text-ink">Signature</h2>
            <SignaturePad onChange={setSignatureDataUrl} error={fieldErrors.signature} />
          </section>

          {submitError && (
            <div className="rounded-[10px] border border-bad/40 bg-bad/10 px-3 py-2 text-[12.5px] text-bad">
              {submitError}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={submitState === "submitting"}
          >
            <FileDown className="h-4 w-4" />
            {submitState === "submitting" ? "Génération…" : "Générer le PDF"}
          </Button>
        </form>
      )}
    </div>
  );
}
