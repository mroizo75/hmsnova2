import type { IncidentType, RuhCategory } from "@prisma/client";

/**
 * Mapper RUH-kategori til avvikstype.
 * AML § 5-1: personskade og arbeidsrelatert sykdom skal registreres.
 * AML § 5-2: ulykke og tilløp. AML § 2-3: farlige forhold.
 */
export function mapRuhCategoryToIncidentType(
  category: RuhCategory,
  injuryOccurred: boolean,
): IncidentType {
  if (category === "PERSONSKADE" || injuryOccurred) return "ULYKKE";
  if (category === "NESTENULYKKE") return "NESTEN";
  if (category === "UTSLIPP_MILJO") return "MILJO";
  if (category === "ERGONOMI") return "YRKESSYKDOM";
  if (category === "TRUSLER_VOLD" || category === "BRANN_EKSPLOSJON") {
    return "FARLIG_SITUASJON";
  }
  return "AVVIK";
}

/** AML § 5-1 og § 5-2: disse avvikstypene hører hjemme i RUH-registeret. */
export function isRuhIncidentType(type: IncidentType): boolean {
  return type === "ULYKKE" || type === "NESTEN" || type === "FARLIG_SITUASJON" || type === "YRKESSYKDOM";
}

export function mapIncidentTypeToRuhCategory(type: IncidentType): RuhCategory {
  if (type === "ULYKKE") return "PERSONSKADE";
  if (type === "NESTEN") return "NESTENULYKKE";
  if (type === "YRKESSYKDOM") return "ERGONOMI";
  if (type === "FARLIG_SITUASJON") return "ANNET";
  return "ANNET";
}

export function mapGuestIncidentType(type: string, injurySeverity?: string | null): IncidentType {
  if (type === "MATFORGIFTNING") return "MILJO";
  if (type === "BRANN") return "FARLIG_SITUASJON";
  if (
    type === "SKADE_PA_GJEST" ||
    type === "MEDISINSK_NODSITUASJON" ||
    injurySeverity === "ALVORLIG" ||
    injurySeverity === "LIVSTRUENDE"
  ) {
    return "ULYKKE";
  }
  if (type === "SAVNET_GJEST") return "FARLIG_SITUASJON";
  return "AVVIK";
}

export function shouldPromoteSkjenkingToIncident(type: string, status: string): boolean {
  return type === "AVVIK" || status === "APEN";
}

export function ruhIncidentTitle(ruhNummer: string | null | undefined, title: string): string {
  const prefix = ruhNummer ? `[RUH ${ruhNummer}] ` : "[RUH] ";
  return `${prefix}${title}`.slice(0, 200);
}

export function guestIncidentTitle(type: string): string {
  const labels: Record<string, string> = {
    SKADE_PA_GJEST: "Skade på gjest",
    SAVNET_GJEST: "Savnet gjest",
    MEDISINSK_NODSITUASJON: "Medisinsk nødsituasjon",
    BRANN: "Brann",
    MATFORGIFTNING: "Matforgiftning",
    ANNET: "Gjestehendelse",
  };
  return `[Gjestehendelse] ${labels[type] ?? type}`.slice(0, 200);
}

export function skjenkingIncidentTitle(type: string): string {
  const labels: Record<string, string> = {
    ALDERSKONTROLL: "Alderskontroll",
    BERUSELSE: "Beruselse",
    BORTVISNING: "Bortvisning",
    AVVIK: "Skjenkeavvik",
    ANNET: "Skjenkehendelse",
  };
  return `[Skjenking] ${labels[type] ?? type}`.slice(0, 200);
}

export interface ManagementReviewActionItem {
  title: string;
  description?: string;
  responsibleId?: string;
  dueAt?: string;
}

export function parseManagementReviewActionPlan(raw: string | null | undefined): ManagementReviewActionItem[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const title =
        typeof row.title === "string"
          ? row.title.trim()
          : typeof row.tiltak === "string"
            ? row.tiltak.trim()
            : typeof row.action === "string"
              ? row.action.trim()
              : "";
      if (title.length < 3) return [];
      return [
        {
          title: title.slice(0, 200),
          description: typeof row.description === "string" ? row.description : undefined,
          responsibleId: typeof row.responsibleId === "string" ? row.responsibleId : undefined,
          dueAt: typeof row.dueAt === "string" ? row.dueAt : typeof row.dueDate === "string" ? row.dueDate : undefined,
        },
      ];
    });
  } catch {
    return [];
  }
}

export function defaultMeasureDueAt(from: Date = new Date(), days = 30): Date {
  const due = new Date(from);
  due.setDate(due.getDate() + days);
  return due;
}
