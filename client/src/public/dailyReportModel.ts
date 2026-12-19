export const REPORT_DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"] as const;

export const DAILY_HSE_INDICATORS = [
  "Autorisation de travail papier",
  "Autorisation de travail (autre)",
  "Permis de travail",
  "Analyses AT / IT réalisées",
  "DA remontées",
  "Réunions matinales réalisées",
  "Réunions hebdomadaires réalisées",
  "Réunions de coordination réalisées",
  "Toolbox meetings / sensibilisations",
  "Check-lists engins réalisées",
  "Check-lists outillage réalisées",
  "Nombre total de SOR",
  "Audits réalisés",
] as const;

export interface SensibilisationEntry {
  day: string;
  theme: string;
  participants: string;
  minutes: string;
  comments: string;
}

export interface DailyIndicatorEntry {
  label: string;
  daily: string[];
  observation: string;
}

export interface UndesiredEventEntry {
  zone: string;
  description: string;
  hour: string;
  immediateActions: string;
}

export interface WasteEntry {
  type: string;
  nature: string;
  binColor: string;
  quantity: string;
  observation: string;
}

export interface EquipmentEntry {
  designation: string;
  condition: "Bon" | "En panne" | "";
  zone: string;
  observation: string;
}

export interface DailyReportData {
  sector: string;
  unit: string;
  location: string;
  sensibilisations: SensibilisationEntry[];
  indicateurs: DailyIndicatorEntry[];
  evenements: UndesiredEventEntry[];
  dechets: WasteEntry[];
  engins: EquipmentEntry[];
}
