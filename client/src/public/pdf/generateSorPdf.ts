import { jsPDF } from "jspdf";
import { drawOcpHeader, PDF_CONTENT_WIDTH, PDF_MARGIN } from "./ocpPdfLayout";

export interface SorPdfData {
  reference: string;
  date: string;
  time: string;
  observerName: string;
  responsibleName: string;
  zone: string;
  category: string;
  riskLevel: string;
  description: string;
  immediateActionRequired: boolean | null;
  personUnderstands: boolean | null;
  rootCause: string;
  causeClassification: string;
  preventionAction: string;
  actionOwner: string;
  actionDate: string;
  signatureDataUrl: string | null;
}

type Cell = { label: string; value?: string; width: number; minHeight?: number; bold?: boolean };
const ink = [28, 39, 51] as const;
const line = [155, 160, 166] as const;

function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function wrap(doc: jsPDF, value: string, width: number, fontSize: number, bold = false) {
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(fontSize);
  return doc.splitTextToSize(value || "—", width);
}

function measureRow(doc: jsPDF, cells: Cell[]) {
  return Math.max(...cells.map((cell) => {
    const labelLines = wrap(doc, cell.label, cell.width - 3, 7, true);
    const valueLines = wrap(doc, cell.value ?? "", cell.width - 3, 8);
    return Math.max(cell.minHeight ?? 0, 2.5 + labelLines.length * 3 + valueLines.length * 3.5 + 2);
  }));
}

function drawRow(doc: jsPDF, y: number, cells: Cell[], height: number) {
  let x = PDF_MARGIN;
  for (const cell of cells) {
    doc.setDrawColor(...line);
    doc.setLineWidth(0.2);
    doc.rect(x, y, cell.width, height);
    const labelLines = wrap(doc, cell.label, cell.width - 3, 7, true);
    doc.setTextColor(...ink);
    doc.text(labelLines, x + 1.5, y + 3.2);
    const valueLines = wrap(doc, cell.value ?? "", cell.width - 3, 8, cell.bold);
    doc.setFont("helvetica", cell.bold ? "bold" : "normal");
    doc.setFontSize(8);
    doc.text(valueLines, x + 1.5, y + 4.5 + labelLines.length * 3);
    x += cell.width;
  }
  return y + height;
}

function drawCheckbox(doc: jsPDF, x: number, y: number, label: string, checked: boolean) {
  const size = 3;
  doc.setDrawColor(...ink);
  doc.setLineWidth(0.25);
  doc.rect(x, y - 2.5, size, size);
  if (checked) {
    doc.line(x + 0.5, y - 1, x + 1.2, y - 0.2);
    doc.line(x + 1.2, y - 0.2, x + 2.6, y - 2.1);
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...ink);
  doc.text(label, x + size + 1.5, y);
}

function drawYesNoCell(doc: jsPDF, x: number, y: number, width: number, label: string, answer: boolean | null) {
  doc.setDrawColor(...line);
  doc.setLineWidth(0.2);
  doc.rect(x, y, width, 16);
  const labelLines = wrap(doc, label, width - 3, 7, true);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...ink);
  doc.text(labelLines, x + 1.5, y + 3.2);
  const choiceY = y + 12.8;
  drawCheckbox(doc, x + 2, choiceY, "Oui", answer === true);
  drawCheckbox(doc, x + width / 2 + 2, choiceY, "Non", answer === false);
}

export function generateSorPdf(data: SorPdfData): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  doc.setProperties({ title: `Rapport SOR ${data.reference}`, subject: "Rapport d’Observation Sécurité" });
  let y = drawOcpHeader(doc, "Rapport d'Observation Sécurité (SOR)", "1/1");

  const row = (cells: Cell[]) => {
    const height = measureRow(doc, cells);
    if (y + height > 282) {
      doc.addPage();
      y = drawOcpHeader(doc, "Rapport d'Observation Sécurité (SOR)", "2/2");
    }
    y = drawRow(doc, y, cells, height);
  };
  const full = (label: string, value: string, minHeight: number) => row([{ label, value, width: PDF_CONTENT_WIDTH, minHeight }]);

  row([
    { label: "Nom de(s) l’Observateur(s)", value: data.observerName, width: 108, minHeight: 14 },
    { label: "Date", value: formatDate(data.date), width: 42, minHeight: 14 },
    { label: "Heure", value: `${data.time.replace(":", "h")} `, width: 32, minHeight: 14 },
  ]);
  row([
    { label: "SOR N°", value: data.reference, width: 56, minHeight: 14 },
    { label: "Page", value: "1", width: 26, minHeight: 14 },
    { label: "Nom du responsable hiérarchique ou HSE", value: data.responsibleName, width: 100, minHeight: 14 },
  ]);
  full("Observation", `${data.description}\nZone : ${data.zone} · Classification : ${data.category} · Risque : ${data.riskLevel}`, 35);

  const half = PDF_CONTENT_WIDTH / 2;
  const questionY = y;
  drawYesNoCell(doc, PDF_MARGIN, questionY, half, "Cette observation a-t-elle nécessité une action corrective immédiate ?", data.immediateActionRequired);
  drawYesNoCell(doc, PDF_MARGIN + half, questionY, half, "La personne a-t-elle compris et s’engage-t-elle à ne pas répéter le comportement ?", data.personUnderstands);
  y += 16;

  full("Cause indirecte principale", data.rootCause, 22);

  const classes = ["Manque de formation", "Manque confiance", "Manque ressources", "Autre"];
  const classWidths = [64, 42, 42, 34];
  const classCells = classWidths.map((width, index) => ({
    label: index === 0 ? "Classification de la cause indirecte principale :" : "",
    value: classes[index] === data.causeClassification ? `[X] ${classes[index]}` : `[ ] ${classes[index]}`,
    width,
    minHeight: 14,
  }));
  row(classCells);
  full("Action de prévention proposée", data.preventionAction, 27);

  const signatureHeight = 28;
  row([{ label: "Signature de(s) l’observateur(s)", width: PDF_CONTENT_WIDTH, minHeight: signatureHeight }]);
  if (data.signatureDataUrl) doc.addImage(data.signatureDataUrl, "PNG", PDF_MARGIN + 3, y - signatureHeight + 8, 42, 16);

  doc.setFillColor(235, 235, 235);
  doc.setDrawColor(...line);
  doc.rect(PDF_MARGIN, y, PDF_CONTENT_WIDTH, 7, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...ink);
  doc.text("À renseigner par la ligne hiérarchique ou le HSE du contractant", PDF_MARGIN + 1.5, y + 4.7);
  y += 7;

  row([
    { label: "Actions envisagées pour remédier à la cause indirecte", value: data.preventionAction, width: 106, minHeight: 27 },
    { label: "Responsable", value: data.actionOwner, width: 45, minHeight: 27 },
    { label: "Date de réalisation", value: formatDate(data.actionDate), width: 31, minHeight: 27 },
  ]);
  full("Date et signature du responsable attestant la clôture du SOR", data.responsibleName, 20);

  return doc;
}
