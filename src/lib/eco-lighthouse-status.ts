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
  hasProcurementRoutine: boolean;
  hasEnvironmentAction: boolean;
  hasStaffBriefing: boolean;
  hasInspection: boolean;
  hasWellbeingRound: boolean;
  hasHandbook: boolean;
  hasFirstAid: boolean;
  hasFireDrill: boolean;
  suppliersWithRequirements: number;
  hasWasteSetup: boolean;
  hasEnergyData: boolean;
  hasBiodiversityAspect: boolean;
  submittedCriteria: string[];
}

export const EMPTY_ECO_SIGNALS: EcoSignals = {
  hasPolicy: false,
  aspectCount: 0,
  hasEnvironmentGoal: false,
  hasPriorYearEnvironmentData: false,
  hasManagementReview: false,
  hasLegalDocument: false,
  hasProcurementRoutine: false,
  hasEnvironmentAction: false,
  hasStaffBriefing: false,
  hasInspection: false,
  hasWellbeingRound: false,
  hasHandbook: false,
  hasFirstAid: false,
  hasFireDrill: false,
  suppliersWithRequirements: 0,
  hasWasteSetup: false,
  hasEnergyData: false,
  hasBiodiversityAspect: false,
  submittedCriteria: [],
};

const AUTO_RULES: Record<string, (signals: EcoSignals) => boolean> = {
  "2155": (signals) => signals.hasPolicy,
  "2156": (signals) => signals.aspectCount > 0,
  "2157": (signals) => signals.hasEnvironmentGoal && signals.hasEnvironmentAction,
  "2161": (signals) => signals.hasPriorYearEnvironmentData,
  "2162": (signals) => signals.hasManagementReview,
  "2164": (signals) => signals.hasStaffBriefing,
  "2183": (signals) => signals.hasLegalDocument,
  "2167": (signals) => signals.hasProcurementRoutine,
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

export interface EcoModuleLink {
  href: string;
  label: string;
  gap: string;
}

/** Hvor i HMS Nova punktet blir dokumentert. */
export const ECO_MODULE_LINKS: Record<string, EcoModuleLink> = {
  "2154": { href: "/dashboard/organisasjonskart", label: "Organisasjonskart", gap: "Pek ut minst to ansvarlige for klima, miljø og arbeidsmiljø." },
  "2155": { href: "/dashboard/documents", label: "Dokumenter", gap: "En godkjent policy for klima, miljø og arbeidsmiljø mangler." },
  "2156": { href: "/dashboard/environment", label: "Miljøstyring", gap: "Ingen åpne miljøaspekter er registrert." },
  "2157": { href: "/dashboard/goals", label: "Mål", gap: "Miljømål med frist, og et tiltak med frist og ansvarlig, mangler." },
  "2161": { href: "/dashboard/environment", label: "Miljøstyring", gap: "Ingen klima- eller miljømåling fra i fjor er registrert." },
  "2162": { href: "/dashboard/management-reviews", label: "Ledelsens gjennomgang", gap: "Ingen fullført gjennomgang siste 12 måneder." },
  "2164": { href: "/dashboard/meetings", label: "Møter", gap: "Ingen gjennomført møte siste 12 måneder tar opp miljø eller klima." },
  "2166": { href: "/dashboard/meetings", label: "Møter", gap: "Orientering til styret settes manuelt. Referatet ligger under møter." },
  "2183": { href: "/dashboard/juridisk-register", label: "Juridisk register", gap: "Oversikt over lover som gjelder virksomheten mangler." },
  "2180": { href: "/dashboard/environment/miljofyrtarn", label: "Miljøfyrtårn", gap: "Datterselskap settes manuelt. Uten datterselskap merkes punktet ikke relevant." },
  "2158": { href: "/dashboard/inspections", label: "Vernerunde", gap: "Ingen fullført vernerunde eller sikkerhetsvandring siste 12 måneder." },
  "2159": { href: "/dashboard/wellbeing", label: "Psykososial puls", gap: "Ingen kartlegging av psykososialt arbeidsmiljø siste 12 måneder." },
  "2177": { href: "/dashboard/hms-handbok", label: "HMS-håndbok", gap: "Håndboken har ingen gjeldende versjon." },
  "2178": { href: "/dashboard/training", label: "Opplæring", gap: "Ingen gyldig førstehjelpsopplæring er registrert." },
  "2179": { href: "/dashboard/fire-drills", label: "Brannøvelser", gap: "Ingen fullført brannøvelse siste 12 måneder." },
  "2167": { href: "/dashboard/rutiner", label: "Rutiner", gap: "Ingen aktiv innkjøpsrutine er registrert." },
  "2168": { href: "/dashboard/leverandorer", label: "Leverandører", gap: "Ingen leverandør har krav registrert." },
  "2169": { href: "/dashboard/environment", label: "Miljøstyring", gap: "Avfall er verken registrert som miljøaspekt eller som farlig avfall." },
  "2170": { href: "/dashboard/environment", label: "Miljøstyring", gap: "Avfall for leietakere settes manuelt. Andre merker punktet ikke relevant." },
  "2172": { href: "/dashboard/goals", label: "Mål", gap: "Reise til jobb settes manuelt. Mål og tiltak ligger under miljømål." },
  "2247": { href: "/dashboard/goals", label: "Mål", gap: "Reiser i arbeidet settes manuelt. Mål og tiltak ligger under miljømål." },
  "2248": { href: "/dashboard/environment", label: "Miljøstyring", gap: "Ingen energimåling siste 12 måneder." },
  "2163": { href: "/dashboard/documents", label: "Dokumenter", gap: "At miljøarbeidet er kjent utad, settes manuelt." },
  "2165": { href: "/dashboard/feedback", label: "Tilbakemeldinger", gap: "Innspill utenfra settes manuelt." },
  "2146": { href: "/dashboard/environment", label: "Miljøstyring", gap: "Ingen miljøaspekt er merket med naturmangfold." },
  "2148": { href: "/dashboard/environment", label: "Miljøstyring", gap: "Sjekk av fremmede arter settes manuelt. Uten uteområde merkes punktet ikke relevant." },
};

export function ecoModuleLink(criterionId: string): EcoModuleLink {
  return ECO_MODULE_LINKS[criterionId] ?? {
    href: "/dashboard/environment",
    label: "Miljøstyring",
    gap: "Punktet er ikke koblet til en funksjon ennå.",
  };
}

export function ecoGapHint(criterionId: string, signals: EcoSignals): string {
  if (criterionId === "2157" && signals.hasEnvironmentGoal && !signals.hasEnvironmentAction) {
    return "Miljømål med frist finnes. Tiltak med frist og ansvarlig mangler.";
  }
  return ecoModuleLink(criterionId).gap;
}

export const EVIDENCE_KINDS = [
  "DOCUMENT",
  "ASPECT",
  "MEASUREMENT",
  "GOAL",
  "MEASURE",
  "REVIEW",
  "MEETING",
  "INSPECTION",
  "WELLBEING",
  "HANDBOOK",
  "TRAINING",
  "FIRE_DRILL",
  "ROUTINE",
  "SUPPLIER",
  "ORG",
  "FEEDBACK",
] as const;

export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

/** Hvilke registreringer som kan være bevis for kriteriet. */
export const CRITERION_EVIDENCE_KINDS: Record<string, EvidenceKind[]> = {
  "2154": ["ORG"],
  "2155": ["DOCUMENT"],
  "2156": ["ASPECT"],
  "2157": ["GOAL", "MEASURE"],
  "2161": ["MEASUREMENT"],
  "2162": ["REVIEW"],
  "2164": ["MEETING"],
  "2166": ["MEETING"],
  "2183": ["DOCUMENT"],
  "2180": [],
  "2158": ["INSPECTION"],
  "2159": ["WELLBEING"],
  "2177": ["HANDBOOK"],
  "2178": ["TRAINING"],
  "2179": ["FIRE_DRILL"],
  "2167": ["ROUTINE"],
  "2168": ["SUPPLIER"],
  "2169": ["ASPECT"],
  "2170": ["ASPECT"],
  "2172": ["GOAL"],
  "2247": ["GOAL"],
  "2248": ["MEASUREMENT", "ASPECT"],
  "2163": ["DOCUMENT"],
  "2165": ["FEEDBACK"],
  "2146": ["ASPECT"],
  "2148": ["ASPECT"],
};

export function evidenceKindsFor(criterionId: string): EvidenceKind[] {
  return CRITERION_EVIDENCE_KINDS[criterionId] ?? [];
}

export function evidenceHref(kind: EvidenceKind, id: string, aspectId?: string): string {
  if (kind === "DOCUMENT") return `/dashboard/documents/${id}`;
  if (kind === "ASPECT") return `/dashboard/environment/${id}`;
  if (kind === "MEASUREMENT") return `/dashboard/environment/${aspectId ?? ""}`.replace(/\/$/, "");
  if (kind === "GOAL") return `/dashboard/goals/${id}`;
  if (kind === "MEASURE") return `/dashboard/measures/${id}`;
  if (kind === "REVIEW") return `/dashboard/management-reviews/${id}`;
  if (kind === "MEETING") return `/dashboard/meetings/${id}`;
  if (kind === "INSPECTION") return `/dashboard/inspections/${id}`;
  if (kind === "WELLBEING") return "/dashboard/wellbeing";
  if (kind === "HANDBOOK") return "/dashboard/hms-handbok";
  if (kind === "TRAINING") return `/dashboard/training/${id}`;
  if (kind === "FIRE_DRILL") return `/dashboard/fire-drills/${id}`;
  if (kind === "ROUTINE") return `/dashboard/rutiner/${id}`;
  if (kind === "SUPPLIER") return `/dashboard/leverandorer/${id}`;
  if (kind === "ORG") return "/dashboard/organisasjonskart";
  return "/dashboard/feedback";
}

export function parseEvidenceKey(value: string): { kind: EvidenceKind; id: string } | null {
  const separator = value.indexOf(":");
  if (separator <= 0) return null;
  const kind = value.slice(0, separator);
  const id = value.slice(separator + 1);
  if (!EVIDENCE_KINDS.includes(kind as EvidenceKind) || id.length < 8) return null;
  return { kind: kind as EvidenceKind, id };
}

export function criterionIsAutoSatisfied(criterionId: string, signals: EcoSignals): boolean {
  if (signals.submittedCriteria.includes(criterionId)) return true;
  return AUTO_RULES[criterionId]?.(signals) ?? false;
}

/**
 * Manuelt «ikke relevant» og manuelt «dokumentert» står.
 * Valgt registrering eller automatisk treff løfter ellers punktet til dokumentert.
 */
export function displayEcoStatus(
  criterionId: string,
  manualStatus: EcoStatus,
  signals: EcoSignals,
  evidenceLinked = false
): EcoStatus {
  if (manualStatus === "NOT_RELEVANT" || manualStatus === "DOCUMENTED") return manualStatus;
  if (evidenceLinked || criterionIsAutoSatisfied(criterionId, signals)) return "DOCUMENTED";
  return manualStatus;
}

export interface EcoProgressItem {
  criterionId: string;
  manualStatus: EcoStatus;
  dueDate: Date | null;
  evidenceLinked?: boolean;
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
    status: displayEcoStatus(item.criterionId, item.manualStatus, signals, item.evidenceLinked),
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
