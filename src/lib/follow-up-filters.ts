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
