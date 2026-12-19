import { jsPDF } from "jspdf";
import svnLogoDataUrl from "./svn-logo.webp?inline";
import { REPORT_DAYS, type DailyReportData } from "../dailyReportModel";

export interface Formulaire6PdfData {
  periodeDebut: string;
  periodeFin: string;
  report: DailyReportData;
  signatureDataUrl: string;
}

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const LEFT = 9;
const CONTENT_WIDTH = 192;
const GREEN = "#e5eedf";
const LINE = "#77836f";
const DARK = "#263328";

function formatDate(value: string) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function drawPageHeader(doc: jsPDF, page: number, totalPages: number, reportDate: string) {
  const top = 5;
  const height = 12;
  const logoWidth = 24;
  const metaWidth = 40;
  const titleX = LEFT + logoWidth;
  const titleWidth = CONTENT_WIDTH - logoWidth - metaWidth;
  const metaX = titleX + titleWidth;

  doc.setDrawColor(LINE);
  doc.setLineWidth(0.25);
  doc.setLineDashPattern([1, 0.8], 0);
  doc.rect(LEFT, top, logoWidth, height);
  doc.rect(titleX, top, titleWidth, height);
  doc.rect(metaX, top, metaWidth, height);
  doc.setLineDashPattern([], 0);
  doc.addImage(svnLogoDataUrl, "WEBP", LEFT + 1.5, top + 1, logoWidth - 3, height - 2, undefined, "FAST");

  doc.setTextColor(DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Rapport Journalier", titleX + titleWidth / 2, top + 7.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.text("IND_HSE_43_A", metaX + metaWidth / 2, top + 3.3, { align: "center" });
  doc.text(reportDate, metaX + metaWidth / 2, top + 6.2, { align: "center" });
  doc.text(`Page ${page} sur ${totalPages}`, metaX + metaWidth / 2, top + 9.3, { align: "center" });
  return top + height + 3;
}

function sectionHeader(doc: jsPDF, title: string, y: number) {
  doc.setFillColor(GREEN);
  doc.setDrawColor(LINE);
  doc.rect(LEFT, y, CONTENT_WIDTH, 5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.6);
  doc.setTextColor(DARK);
  doc.text(title, PAGE_WIDTH / 2, y + 3.4, { align: "center" });
  return y + 5;
}

function drawColumnHeader(doc: jsPDF, headers: string[], widths: number[], y: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(DARK);
  doc.setDrawColor(LINE);
  let x = LEFT;
  headers.forEach((header, index) => {
    doc.setFillColor("#f5f7f3");
    doc.rect(x, y, widths[index], 5, "FD");
    const lines = doc.splitTextToSize(header, widths[index] - 1.5);
    doc.text(lines, x + widths[index] / 2, y + 2.7, { align: "center", baseline: "middle", maxWidth: widths[index] - 1.5 });
    x += widths[index];
  });
  return y + 5;
}

function drawTable(
  doc: jsPDF,
  title: string,
  headers: string[],
  widths: number[],
  rows: string[][],
  y: number,
  minimumRowHeight: number,
  reportDate: string,
): number {
  const drawTitleAndHeader = (continued = false) => {
    let next = drawPageHeader(doc, doc.getCurrentPageInfo().pageNumber, doc.getNumberOfPages(), reportDate);
    next = sectionHeader(doc, continued ? `${title} (suite)` : title, next);
    return drawColumnHeader(doc, headers, widths, next);
  };

  y = sectionHeader(doc, title, y);
  y = drawColumnHeader(doc, headers, widths, y);
  const lineHeight = 2.35;

  rows.forEach((row) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    const cells = row.map((value, index) => doc.splitTextToSize(value || "", widths[index] - 1.8));
    const lines = Math.max(1, ...cells.map((cell) => cell.length));
    const rowHeight = Math.max(minimumRowHeight, lines * lineHeight + 1.6);
    if (y + rowHeight > PAGE_HEIGHT - 14) {
      doc.addPage();
      y = drawTitleAndHeader(true);
    }

    let x = LEFT;
    row.forEach((value, index) => {
      doc.setDrawColor(LINE);
      doc.setLineWidth(0.18);
      doc.rect(x, y, widths[index], rowHeight);
      if (value) {
        doc.setTextColor(DARK);
        doc.text(cells[index], x + widths[index] / 2, y + rowHeight / 2, {
          align: index === 0 ? "left" : "center",
          baseline: "middle",
          maxWidth: widths[index] - 1.8,
        });
      }
      x += widths[index];
    });
    y += rowHeight;
  });

  return y + 1.2;
}

function drawSignatures(doc: jsPDF, y: number, signatureDataUrl: string, reportDate: string) {
  const requiredHeight = 19;
  if (y + requiredHeight > PAGE_HEIGHT - 8) {
    doc.addPage();
    y = drawPageHeader(doc, doc.getCurrentPageInfo().pageNumber, doc.getNumberOfPages(), reportDate) + 1;
  }
  const columnWidth = CONTENT_WIDTH / 2;
  doc.setDrawColor(LINE);
  doc.setLineWidth(0.2);
  doc.rect(LEFT, y, columnWidth, requiredHeight);
  doc.rect(LEFT + columnWidth, y, columnWidth, requiredHeight);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  doc.setTextColor(DARK);
  doc.text("VISA Animateur HSE", LEFT + columnWidth / 2, y + 3.5, { align: "center" });
  doc.text("VISA Chef de chantier / représentant du contractant", LEFT + columnWidth + columnWidth / 2, y + 3.5, { align: "center", maxWidth: columnWidth - 3 });
  if (signatureDataUrl) {
    try {
      doc.addImage(signatureDataUrl, "PNG", LEFT + columnWidth + 5, y + 5, columnWidth - 10, 12, undefined, "FAST");
    } catch {
      // Keep the visa area available if a signature image cannot be decoded.
    }
  }
}

function drawSensibilisationTable(doc: jsPDF, rows: string[][], zone: string, y: number, reportDate: string): number {
  const title = "Sensibilisations";
  const headers = ["Zone", "Jours", "Thèmes", "Nombre de participants", "Durée en min", "Commentaires"];
  const widths = [18, 15, 62, 27, 20, 50];
  y = sectionHeader(doc, title, y);
  y = drawColumnHeader(doc, headers, widths, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  const lineHeight = 2.35;
  const rowHeights = rows.map((row) => {
    const lineCount = Math.max(1, ...row.slice(1).map((value, index) => doc.splitTextToSize(value || "", widths[index + 1] - 1.8).length));
    return Math.max(5.2, lineCount * lineHeight + 1.6);
  });
  const tableHeight = rowHeights.reduce((sum, height) => sum + height, 0);
  if (y + tableHeight > PAGE_HEIGHT - 14) {
    doc.addPage();
    y = drawPageHeader(doc, doc.getCurrentPageInfo().pageNumber, doc.getNumberOfPages(), reportDate);
    y = sectionHeader(doc, `${title} (suite)`, y);
    y = drawColumnHeader(doc, headers, widths, y);
  }

  doc.setDrawColor(LINE);
  doc.setLineWidth(0.18);
  doc.rect(LEFT, y, widths[0], tableHeight);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  if (zone) doc.text(doc.splitTextToSize(zone, widths[0] - 1.8), LEFT + widths[0] / 2, y + tableHeight / 2, { align: "center", baseline: "middle" });
  let rowY = y;
  rows.forEach((row, rowIndex) => {
    let x = LEFT + widths[0];
    row.slice(1).forEach((value, columnIndex) => {
      const width = widths[columnIndex + 1];
      doc.rect(x, rowY, width, rowHeights[rowIndex]);
      if (value) {
        const lines = doc.splitTextToSize(value, width - 1.8);
        doc.setTextColor(DARK);
        doc.text(lines, x + width / 2, rowY + rowHeights[rowIndex] / 2, { align: columnIndex === 0 ? "left" : "center", baseline: "middle", maxWidth: width - 1.8 });
      }
      x += width;
    });
    rowY += rowHeights[rowIndex];
  });
  return y + tableHeight + 1.2;
}

export function generateFormulaire6Pdf(data: Formulaire6PdfData): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  doc.setProperties({ title: `Rapport journalier SVN - ${formatDate(data.periodeDebut)}` });
  const reportDate = formatDate(data.periodeDebut);
  let y = drawPageHeader(doc, 1, 1, reportDate);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(DARK);
  doc.text(`Date : ${formatDate(data.periodeDebut)}    au    ${formatDate(data.periodeFin)}`, LEFT + 3, y + 2.5);
  doc.text(`Secteur : ${data.report.sector || "—"}`, LEFT + 110, y + 2.5);
  doc.text(`Zone : ${[data.report.unit, data.report.location].filter(Boolean).join(" — ") || "—"}`, LEFT + 3, y + 7);
  y += 9.5;

  const sensibilisations = data.report.sensibilisations.map((row) => [
    "",
    row.day,
    row.theme,
    row.participants,
    row.minutes ? `${row.minutes} min` : "",
    row.comments,
  ]);
  y = drawSensibilisationTable(doc, sensibilisations, [data.report.unit, data.report.location].filter(Boolean).join(" — "), y, reportDate);

  const indicatorRows = data.report.indicateurs.map((row) => [
    row.label,
    ...row.daily,
    row.daily.every((value) => !value.trim()) ? "" : String(row.daily.reduce((sum, value) => sum + (Number(value) || 0), 0)),
    row.observation,
  ]);
  y = drawTable(doc, "Indicateur HSE", ["Réalisé", ...REPORT_DAYS.map((day) => day.slice(0, 1)), "Total", "Observations"], [53, 9, 9, 9, 9, 9, 9, 9, 13, 63], indicatorRows, y, 5.1, reportDate);

  const eventRows = data.report.evenements.map((row) => [row.zone, row.description, row.hour, row.immediateActions]);
  y = drawTable(doc, "Événements indésirables (incidents, presqu’accidents, accidents)", ["Zone", "Description", "Heure", "Actions immédiates"], [21, 90, 20, 61], eventRows, y, 7, reportDate);

  const wasteRows = data.report.dechets.map((row) => [row.type, row.nature, row.binColor, row.quantity, row.observation]);
  y = drawTable(doc, "Déchets évacués", ["Type de déchets", "Nature des déchets", "Couleur de la benne", "Quantité évacuée", "Observations"], [38, 38, 38, 29, 49], wasteRows, y, 6.2, reportDate);

  const equipmentRows = data.report.engins.map((row) => [row.designation, row.condition, row.zone, row.observation]);
  y = drawTable(doc, "Engins et matériels", ["Désignation", "État", "Affectation / Zone", "Observations"], [45, 28, 55, 64], equipmentRows, y, 6.5, reportDate);

  drawSignatures(doc, y, data.signatureDataUrl, reportDate);
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setFillColor(255, 255, 255);
    doc.rect(161.5, 5.5, 39, 11, "F");
    doc.setDrawColor(LINE);
    doc.line(161, 9, 201, 9);
    doc.line(161, 13, 201, 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(DARK);
    doc.text("IND_HSE_43_A", 181, 8.3, { align: "center" });
    doc.text(reportDate, 181, 11.2, { align: "center" });
    doc.text(`Page ${page} sur ${totalPages}`, 181, 14.3, { align: "center" });
  }
  return doc;
}

export function downloadFormulaire6Pdf(data: Formulaire6PdfData, fileName: string): void {
  generateFormulaire6Pdf(data).save(fileName);
}
