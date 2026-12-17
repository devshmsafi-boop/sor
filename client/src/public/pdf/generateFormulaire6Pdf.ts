import { jsPDF } from "jspdf";
import ocpLogoDataUrl from "./ocp-logo.png?inline";

/**
 * Reproduction fidèle de `Formulaire_N_6_SVN_MP1_11_2026.pdf` (Annexe
 * S-HSE-27 — Reporting des principaux indicateurs HSE), format A4 portrait.
 *
 * Mise en page du PDF de référence (de haut en bas) :
 *  1. En-tête : logo OCP (gauche) + titre « Annexe S » centré, sur fond
 *     blanc ; bloc méta à droite (Annexe S-HSE-27 / Edition 2.1 / Date
 *     d'émission / Page).
 *  2. Phrase d'instruction (fréquence hebdo/mensuelle), en italique.
 *  3. Tableau méta 2 colonnes : Contrat N°, Libellé, Chef de projet,
 *     Entreprise, Durée des travaux, Fréquence de suivi.
 *  4. Bloc « Période : du [date] au [date] ».
 *  5. Tableau Indicateur / Valeur / Observations (8 lignes fixes).
 *  6. Visa représentant du contractant (signature).
 *
 * Toute cette structure est statique — seuls le bloc contrat, la période,
 * les 8 valeurs/observations et la signature viennent de la soumission.
 */

export interface Formulaire6PdfData {
  contrat: {
    numeroContrat: string;
    libelle: string;
    chefDeProjet: string;
    entreprise: string;
    dureeTravaux: string;
    frequenceSuivi: string;
  };
  periodeDebut: string; // AAAA-MM-JJ
  periodeFin: string; // AAAA-MM-JJ
  indicateurs: {
    heuresTravaillees: { valeur: string; observation: string };
    accidentsAvecArret: { valeur: string; observation: string };
    accidentsSansArret: { valeur: string; observation: string };
    tauxActionsAccident: { valeur: string; observation: string };
    nbSpa: { valeur: string; observation: string };
    nbSor: { valeur: string; observation: string };
    tauxActionsSor: { valeur: string; observation: string };
    tauxActionsEvaluations: { valeur: string; observation: string };
  };
  /** PNG base64 (data URL) capturé par le composant `SignaturePad`. */
  signatureDataUrl: string;
  /** « 37/39 » sur le PDF de référence ; configurable si la pagination change. */
  pageLabel?: string;
}

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 14;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const INK = "#1c2733";
const INK_SOFT = "#4a5568";
const LINE = "#c3cad3";
const BRAND_GREEN = "#12784f";

function formatDateFr(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

function drawHeader(doc: jsPDF, pageLabel: string) {
  const top = MARGIN;
  const headerH = 29;
  const logoW = 38;
  const metaW = 40;
  const titleX = MARGIN + logoW;
  const titleW = CONTENT_WIDTH - logoW - metaW;
  const metaX = titleX + titleW;

  doc.setDrawColor(LINE);
  doc.setLineWidth(0.2);
  doc.rect(MARGIN, top, logoW, headerH);
  doc.rect(titleX, top, titleW, headerH);
  doc.rect(metaX, top, metaW, headerH);
  doc.addImage(ocpLogoDataUrl, "PNG", MARGIN + 2, top + 2, logoW - 4, headerH - 4);

  doc.setTextColor(INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Annexe S", titleX + titleW / 2, top + 5.5, { align: "center" });
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text("Exigences Hygiène, Sécurité et Environnement", titleX + titleW / 2, top + 11, { align: "center" });
  doc.text("de OCP vis-à-vis de ses contractants", titleX + titleW / 2, top + 15, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Formulaire n°6 : Reporting des principaux indicateurs HSE", titleX + titleW / 2, top + 23, {
    align: "center",
    maxWidth: titleW - 3,
  });

  const metaRows = ["Annexe S-HSE-27", "Edition : 2.1", "Date d'émission 27/07/2018", `Page ${pageLabel}`];
  const metaRowH = headerH / metaRows.length;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(INK_SOFT);
  metaRows.forEach((text, i) => {
    const rowY = top + i * metaRowH;
    if (i > 0) doc.line(metaX, rowY, metaX + metaW, rowY);
    doc.text(text, metaX + metaW / 2, rowY + metaRowH / 2 + 1, { align: "center", maxWidth: metaW - 2 });
  });

  return top + headerH + 2;
}

/** Tableau méta 2 colonnes (libellé / valeur), largeur pleine page. */
function drawContractTable(
  doc: jsPDF,
  y: number,
  contrat: Formulaire6PdfData["contrat"]
): number {
  const rows: [string, string][] = [
    ["Contrat N°", contrat.numeroContrat],
    ["Libellé", contrat.libelle],
    ["Chef de projet", contrat.chefDeProjet],
    ["Entreprise", contrat.entreprise],
    ["Durée des travaux", contrat.dureeTravaux],
    ["Fréquence de suivi (hebdomadaire/mensuelle)", contrat.frequenceSuivi],
  ];
  const labelW = 70;
  const valueW = CONTENT_WIDTH - labelW;
  const rowH = 7;

  doc.setFontSize(9);
  doc.setDrawColor(LINE);
  doc.setLineWidth(0.2);

  rows.forEach(([label, value], i) => {
    const rowY = y + i * rowH;
    doc.rect(MARGIN, rowY, labelW, rowH);
    doc.rect(MARGIN + labelW, rowY, valueW, rowH);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(INK);
    doc.text(label, MARGIN + 2, rowY + rowH / 2 + 1.2, { maxWidth: labelW - 4 });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(INK_SOFT);
    doc.text(value || "—", MARGIN + labelW + 2, rowY + rowH / 2 + 1.2, { maxWidth: valueW - 4 });
  });

  return y + rows.length * rowH;
}

function drawPeriodBlock(doc: jsPDF, y: number, periodeDebut: string, periodeFin: string): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(INK);
  doc.text("Période :", MARGIN, y + 5);
  doc.setFont("helvetica", "normal");
  doc.text(`du ${formatDateFr(periodeDebut)}   au ${formatDateFr(periodeFin)}`, MARGIN + 20, y + 5);
  return y + 10;
}

const INDICATEUR_LABELS: [keyof Formulaire6PdfData["indicateurs"], string][] = [
  ["heuresTravaillees", "Nombre des heures travaillées (Heures/Homme)"],
  ["accidentsAvecArret", "Nombre d'accident avec arrêt d'activité"],
  ["accidentsSansArret", "Nombre d'accident sans arrêt d'activité"],
  ["tauxActionsAccident", "Taux de réalisation des actions issues des analyses d'accident"],
  ["nbSpa", "Nombre des SPA réalisées"],
  ["nbSor", "Nombre des SOR réalisées"],
  ["tauxActionsSor", "Taux de réalisation des actions issues des SOR"],
  ["tauxActionsEvaluations", "Taux de réalisation des actions issues des évaluations périodiques du CP et HSE OCP"],
];

function drawIndicatorsTable(doc: jsPDF, y: number, indicateurs: Formulaire6PdfData["indicateurs"]): number {
  const col1W = 65; // Indicateur
  const col2W = 25; // Valeur
  const col3W = CONTENT_WIDTH - col1W - col2W; // Observations
  const headerH = 8;

  doc.setDrawColor(LINE);
  doc.setLineWidth(0.2);
  doc.setFillColor("#eef1f4");
  doc.rect(MARGIN, y, col1W, headerH, "F");
  doc.rect(MARGIN + col1W, y, col2W, headerH, "F");
  doc.rect(MARGIN + col1W + col2W, y, col3W, headerH, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(INK);
  doc.text("Indicateur", MARGIN + col1W / 2, y + headerH / 2 + 1.2, { align: "center" });
  doc.text("Valeur", MARGIN + col1W + col2W / 2, y + headerH / 2 + 1.2, { align: "center" });
  doc.text("Observations", MARGIN + col1W + col2W + col3W / 2, y + headerH / 2 + 1.2, { align: "center" });

  let rowY = y + headerH;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);

  for (const [key, label] of INDICATEUR_LABELS) {
    const entry = indicateurs[key];
    const labelLines = doc.splitTextToSize(label, col1W - 4);
    const obsLines = doc.splitTextToSize(entry.observation || "", col3W - 4);
    const rowH = Math.max(9, (Math.max(labelLines.length, obsLines.length) + 0.4) * 4.2);

    doc.rect(MARGIN, rowY, col1W, rowH);
    doc.rect(MARGIN + col1W, rowY, col2W, rowH);
    doc.rect(MARGIN + col1W + col2W, rowY, col3W, rowH);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(INK);
    doc.text(labelLines, MARGIN + 2, rowY + 4.2);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(INK);
    doc.text(entry.valeur || "—", MARGIN + col1W + col2W / 2, rowY + rowH / 2 + 1, { align: "center" });

    doc.setTextColor(INK_SOFT);
    doc.text(obsLines, MARGIN + col1W + col2W + 2, rowY + 4.2);

    rowY += rowH;
  }

  return rowY;
}

function drawSignatureBlock(doc: jsPDF, y: number, signatureDataUrl: string): void {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(INK);
  doc.text("Visa représentant du contractant", PAGE_WIDTH / 2, y + 6, { align: "center" });

  const sigW = 20;
  const sigH = 14;
  if (signatureDataUrl) {
    try {
      doc.addImage(signatureDataUrl, "PNG", MARGIN + 18, y + 9, sigW, sigH, undefined, "FAST");
    } catch {
      // Une signature corrompue ne doit jamais faire échouer la génération
      // du PDF : le cadre vide reste visible, l'erreur est silencieuse ici
      // (la validation côté formulaire a déjà empêché la soumission sans
      // signature valide).
    }
  }
}

/** Génère le PDF et retourne le document jsPDF (le code appelant choisit
 *  `doc.save(...)`, `doc.output("blob")`, etc. selon le besoin). */
export function generateFormulaire6Pdf(data: Formulaire6PdfData): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  doc.setProperties({ title: `Formulaire n6 - ${data.contrat.numeroContrat}` });

  let y = drawHeader(doc, data.pageLabel ?? "");

  doc.setFont("helvetica", "bolditalic");
  doc.setFontSize(8.5);
  doc.setTextColor(INK);
  const instruction = [
    "Ce formulaire doit être renseigné par le contractant et transmis au chef de projet en respectant la fréquence suivante :",
    "• Hebdomadaire si la durée du contrat < 3 mois",
    "• Mensuelle si la durée du contrat > 3 mois",
  ].flatMap((line) => doc.splitTextToSize(line, CONTENT_WIDTH));
  doc.text(instruction, MARGIN, y);
  y += instruction.length * 3.7 + 4;

  y = drawContractTable(doc, y, data.contrat) + 4;
  y = drawPeriodBlock(doc, y, data.periodeDebut, data.periodeFin) + 2;
  y = drawIndicatorsTable(doc, y, data.indicateurs) + 10;

  if (y > PAGE_HEIGHT - 45) {
    doc.addPage();
    y = MARGIN;
  }
  drawSignatureBlock(doc, y, data.signatureDataUrl);

  return doc;
}

/** Génère le PDF et déclenche son téléchargement immédiat. */
export function downloadFormulaire6Pdf(data: Formulaire6PdfData, fileName: string): void {
  generateFormulaire6Pdf(data).save(fileName);
}
