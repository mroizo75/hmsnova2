/** Samme utvalg som «Oppfølging nå» på dashbordet. */

export const CRITICAL_RISK_MIN_SCORE = 15;

export function isOverdueMeasure(
  measure: { status: string; dueAt: Date | string },
  now: Date = new Date(),
): boolean {
  if (measure.status === "DONE") return false;
  const dueAt = measure.dueAt instanceof Date ? measure.dueAt : new Date(measure.dueAt);
  return dueAt.getTime() < now.getTime();
}

export function isCriticalFollowUpRisk(risk: { score: number | null | undefined }): boolean {
  return (risk.score ?? 0) >= CRITICAL_RISK_MIN_SCORE;
}

export function isOpenFollowUpIncident(incident: { status: string }): boolean {
  return incident.status === "OPEN" || incident.status === "INVESTIGATING";
}

export type InspectionStatusFilter = "planned" | "in_progress" | "completed";

export function parseInspectionStatusFilter(
  value: string | undefined,
): InspectionStatusFilter | undefined {
  if (value === "planned" || value === "in_progress" || value === "completed") return value;
  return undefined;
}

export function matchesInspectionStatus(
  inspection: { status: string },
  filter: InspectionStatusFilter | undefined,
): boolean {
  if (!filter) return true;
  if (filter === "planned") return inspection.status === "PLANNED";
  if (filter === "in_progress") return inspection.status === "IN_PROGRESS";
  return inspection.status === "COMPLETED";
}

/** Samme statusfilter som vernerunde-oversikten, for avvikslisten. */
export type IncidentStatusFilter = "open" | "registered" | "investigating" | "action" | "closed";

export type IncidentCategoryFilter = "avvik" | "ruh";

const RUH_INCIDENT_TYPES = new Set([
  "ULYKKE",
  "NESTEN",
  "FARLIG_SITUASJON",
  "YRKESSYKDOM",
  "SKADE",
]);

export function parseIncidentStatusFilter(
  value: string | undefined,
): IncidentStatusFilter | undefined {
  if (
    value === "open" ||
    value === "registered" ||
    value === "investigating" ||
    value === "action" ||
    value === "closed"
  ) {
    return value;
  }
  return undefined;
}

export function parseIncidentCategoryFilter(
  value: string | undefined,
): IncidentCategoryFilter | undefined {
  if (value === "avvik" || value === "ruh") return value;
  return undefined;
}

export function matchesIncidentStatus(
  incident: { status: string },
  filter: IncidentStatusFilter | undefined,
): boolean {
  if (!filter) return true;
  if (filter === "open") return isOpenFollowUpIncident(incident);
  if (filter === "registered") return incident.status === "OPEN";
  if (filter === "investigating") return incident.status === "INVESTIGATING";
  if (filter === "action") return incident.status === "ACTION_TAKEN";
  return incident.status === "CLOSED";
}

export function matchesIncidentCategory(
  incident: { type: string },
  filter: IncidentCategoryFilter | undefined,
): boolean {
  if (!filter) return true;
  const isRuh = RUH_INCIDENT_TYPES.has(incident.type);
  return filter === "ruh" ? isRuh : !isRuh;
}
