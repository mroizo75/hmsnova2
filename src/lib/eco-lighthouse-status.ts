import { ECO_LIGHTHOUSE_CRITERIA } from "@/lib/eco-lighthouse-criteria";

export const ECO_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "DOCUMENTED", "NOT_RELEVANT"] as const;
export type EcoStatus = (typeof ECO_STATUSES)[number];

/** Bevis som allerede ligger i HMS Nova. Tomt objekt betyr ingen treff. */
export interface EcoSignals {
  hasPolicy: boolean;
  aspectCount: number;
  hasEnvironmentGoal: boolean;
  hasPriorYearEnvironmentData: boolean;
  hasManagementReview: boolean;
  hasLegalDocument: boolean;
  hasInspection: boolean;
  hasWellbeingRound: boolean;
  hasHandbook: boolean;
  hasFirstAid: boolean;
  hasFireDrill: boolean;
  suppliersWithRequirements: number;
  hasWasteSetup: boolean;
  hasEnergyData: boolean;
  hasBiodiversityAspect: boolean;
}

export const EMPTY_ECO_SIGNALS: EcoSignals = {
  hasPolicy: false,
  aspectCount: 0,
  hasEnvironmentGoal: false,
  hasPriorYearEnvironmentData: false,
  hasManagementReview: false,
  hasLegalDocument: false,
  hasInspection: false,
  hasWellbeingRound: false,
  hasHandbook: false,
  hasFirstAid: false,
  hasFireDrill: false,
  suppliersWithRequirements: 0,
  hasWasteSetup: false,
  hasEnergyData: false,
  hasBiodiversityAspect: false,
};

const AUTO_RULES: Record<string, (signals: EcoSignals) => boolean> = {
  "2155": (signals) => signals.hasPolicy,
  "2156": (signals) => signals.aspectCount > 0,
  "2157": (signals) => signals.hasEnvironmentGoal,
  "2161": (signals) => signals.hasPriorYearEnvironmentData,
  "2162": (signals) => signals.hasManagementReview,
  "2183": (signals) => signals.hasLegalDocument,
  "2158": (signals) => signals.hasInspection,
  "2159": (signals) => signals.hasWellbeingRound,
  "2177": (signals) => signals.hasHandbook,
  "2178": (signals) => signals.hasFirstAid,
  "2179": (signals) => signals.hasFireDrill,
  "2168": (signals) => signals.suppliersWithRequirements > 0,
  "2169": (signals) => signals.hasWasteSetup,
  "2248": (signals) => signals.hasEnergyData,
  "2146": (signals) => signals.hasBiodiversityAspect,
};

export function criterionIsAutoSatisfied(criterionId: string, signals: EcoSignals): boolean {
  return AUTO_RULES[criterionId]?.(signals) ?? false;
}

/**
 * Manuelt «ikke relevant» og manuelt «dokumentert» står.
 * Automatisk bevis løfter ellers punktet til dokumentert.
 */
export function displayEcoStatus(
  criterionId: string,
  manualStatus: EcoStatus,
  signals: EcoSignals
): EcoStatus {
  if (manualStatus === "NOT_RELEVANT" || manualStatus === "DOCUMENTED") return manualStatus;
  if (criterionIsAutoSatisfied(criterionId, signals)) return "DOCUMENTED";
  return manualStatus;
}

export interface EcoProgressItem {
  criterionId: string;
  manualStatus: EcoStatus;
  dueDate: Date | null;
}

export interface EcoProgress {
  documented: number;
  relevant: number;
  percent: number;
  openCount: number;
  overdueCount: number;
  annualReportMissing: boolean;
}

export function ecoProgress(items: EcoProgressItem[], signals: EcoSignals, now = new Date()): EcoProgress {
  const rows = items.map((item) => ({
    ...item,
    status: displayEcoStatus(item.criterionId, item.manualStatus, signals),
  }));
  const relevant = rows.filter((row) => row.status !== "NOT_RELEVANT");
  const documented = relevant.filter((row) => row.status === "DOCUMENTED").length;
  const open = relevant.filter((row) => row.status !== "DOCUMENTED");
  const overdueCount = open.filter((row) => row.dueDate !== null && row.dueDate < now).length;
  const annual = rows.find((row) => row.criterionId === "2161");
  return {
    documented,
    relevant: relevant.length,
    percent: relevant.length === 0 ? 0 : Math.round((documented / relevant.length) * 100),
    openCount: open.length,
    overdueCount,
    annualReportMissing: annual ? annual.status !== "DOCUMENTED" && annual.status !== "NOT_RELEVANT" : true,
  };
}

export function catalogAsProgressItems(manual: Partial<Record<string, EcoStatus>> = {}): EcoProgressItem[] {
  return ECO_LIGHTHOUSE_CRITERIA.map((criterion) => ({
    criterionId: criterion.id,
    manualStatus: manual[criterion.id] ?? "NOT_STARTED",
    dueDate: null,
  }));
}
