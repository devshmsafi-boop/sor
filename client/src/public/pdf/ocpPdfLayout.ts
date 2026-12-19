import { jsPDF } from "jspdf";
import ocpLogoDataUrl from "./ocp-logo.png?inline";

export const PDF_MARGIN = 14;
export const PDF_CONTENT_WIDTH = 182;

export function drawOcpHeader(doc: jsPDF, formTitle: string, pageLabel = ""): number {
  const top = PDF_MARGIN;
  const headerH = 29;
  const logoW = 38;
  const metaW = 40;
  const titleX = PDF_MARGIN + logoW;
  const titleW = PDF_CONTENT_WIDTH - logoW - metaW;
  const metaX = titleX + titleW;
  const line = [195, 202, 211] as const;

  doc.setDrawColor(...line);
  doc.setLineWidth(0.2);
  doc.rect(PDF_MARGIN, top, logoW, headerH);
  doc.rect(titleX, top, titleW, headerH);
  doc.rect(metaX, top, metaW, headerH);
  doc.addImage(ocpLogoDataUrl, "PNG", PDF_MARGIN + 2, top + 2, logoW - 4, headerH - 4);

  doc.setTextColor(28, 39, 51);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Annexe S", titleX + titleW / 2, top + 5.5, { align: "center" });
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text("Exigences Hygiène, Sécurité et Environnement", titleX + titleW / 2, top + 11, { align: "center" });
  doc.text("de OCP vis-à-vis de ses contractants", titleX + titleW / 2, top + 15, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(formTitle, titleX + titleW / 2, top + 23, { align: "center", maxWidth: titleW - 3 });

  const metaRows = ["Annexe S-HSE-27", "Edition : 2.1", "Date d'émission 27/07/2018", `Page ${pageLabel}`];
  const metaRowH = headerH / metaRows.length;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(74, 85, 104);
  metaRows.forEach((value, index) => {
    const rowY = top + index * metaRowH;
    if (index > 0) doc.line(metaX, rowY, metaX + metaW, rowY);
    doc.text(value, metaX + metaW / 2, rowY + metaRowH / 2 + 1, { align: "center", maxWidth: metaW - 2 });
  });

  return top + headerH + 2;
}
