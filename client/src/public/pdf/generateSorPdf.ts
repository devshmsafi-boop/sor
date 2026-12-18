import { jsPDF } from "jspdf";
import ocpLogoDataUrl from "./ocp-logo.png?inline";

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
  immediateActionRequired: boolean;
  personUnderstands: boolean;
  rootCause: string;
  causeClassification: string;
  preventionAction: string;
  actionOwner: string;
  actionDate: string;
  signatureDataUrl: string | null;
}

const margin = 7;
const width = 196;

export function generateSorPdf(data: SorPdfData): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const text = (value: string, x: number, y: number, maxWidth: number, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(8.5);
    doc.text(doc.splitTextToSize(value || "—", maxWidth), x, y);
  };
  const cell = (x: number, y: number, w: number, h: number, label: string, value: string, bold = false) => {
    doc.setDrawColor(90, 90, 90);
    doc.setLineWidth(0.2);
    doc.rect(x, y, w, h);
    text(label, x + 1.5, y + 4, w - 3, true);
    text(value, x + 1.5, y + 9, w - 3, bold);
  };

  doc.setProperties({ title: `Rapport SOR ${data.reference}`, subject: "Rapport d’Observation Sécurité" });
  doc.addImage(ocpLogoDataUrl, "PNG", margin, 8, 25, 20);
  doc.setDrawColor(90, 90, 90);
  doc.rect(margin + 27, 8, 169, 20);
  text("Rapport d’Observation Sécurité (SOR)", margin + 30, 15, 162, true);
  text("HSE · OCP", margin + 30, 22, 162);

  let y = 28;
  cell(margin, y, 116, 14, "Nom de(s) l’Observateur(s)", data.observerName);
  cell(margin + 116, y, 36, 14, "Date", data.date);
  cell(margin + 152, y, 44, 14, "Heure", data.time);
  y += 14;
  cell(margin, y, 58, 14, "SOR N°", data.reference);
  cell(margin + 58, y, 138, 14, "Responsable hiérarchique ou HSE", data.responsibleName);
  y += 14;
  cell(margin, y, width, 36, "Observation", `${data.description}\nZone : ${data.zone} · Classe : ${data.category} · Risque : ${data.riskLevel}`);
  y += 36;
  cell(margin, y, 98, 15, "Action corrective immédiate nécessaire ?", data.immediateActionRequired ? "Oui  [X]     Non  [ ]" : "Oui  [ ]     Non  [X]");
  cell(margin + 98, y, 98, 15, "La personne comprend et s’engage ?", data.personUnderstands ? "Oui  [X]     Non  [ ]" : "Oui  [ ]     Non  [X]");
  y += 15;
  cell(margin, y, width, 24, "Cause indirecte principale", data.rootCause);
  y += 24;
  cell(margin, y, width, 18, "Classification de la cause indirecte principale", data.causeClassification);
  y += 18;
  cell(margin, y, width, 30, "Action de prévention proposée", data.preventionAction);
  y += 30;
  cell(margin, y, width, 25, "Signature de(s) l’observateur(s)", "");
  if (data.signatureDataUrl) doc.addImage(data.signatureDataUrl, "PNG", margin + 2, y + 7, 48, 15);
  y += 25;

  doc.setFillColor(235, 235, 235);
  doc.rect(margin, y, width, 7, "F");
  doc.setDrawColor(90, 90, 90);
  doc.rect(margin, y, width, 7);
  text("À renseigner par la ligne hiérarchique ou le HSE du contractant", margin + 1.5, y + 4.7, width - 3, true);
  y += 7;
  cell(margin, y, 112, 29, "Actions envisagées pour remédier à la cause", data.preventionAction);
  cell(margin + 112, y, 48, 29, "Responsable", data.actionOwner);
  cell(margin + 160, y, 36, 29, "Date de réalisation", data.actionDate);
  y += 29;
  cell(margin, y, width, 24, "Date et signature du responsable attestant la clôture du SOR", data.responsibleName);

  return doc;
}
