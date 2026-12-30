import {
  INSPECTION_FINDING_STATUSES,
  type InspectionFindingStatusValue,
} from "@/lib/inspection-finding-status";

/** IK-HMS § 5 nr. 6–7: alvorlige funn skal inn i avviksbehandlingen. */
export const INSPECTION_FINDING_INCIDENT_SEVERITY = 4;

export function clampInspectionFindingSeverity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 3;
  return Math.max(1, Math.min(5, Math.round(value)));
}

export function findingMustBeReportedAsIncident(severity: unknown): boolean {
  return clampInspectionFindingSeverity(severity) >= INSPECTION_FINDING_INCIDENT_SEVERITY;
}

/**
 * Ikke OK lager alltid et funn. Avvik opprettes bare når brukeren ber om det,
 * eller når alvorligheten er 4–5.
 */
export function shouldReportInspectionFindingAsIncident(input: {
  reportAsIncident?: unknown;
  severity?: unknown;
}): boolean {
  if (findingMustBeReportedAsIncident(input.severity)) return true;
  return input.reportAsIncident === true;
}

export function isInspectionFindingStatus(value: unknown): value is InspectionFindingStatusValue {
  return (
    typeof value === "string" &&
    (INSPECTION_FINDING_STATUSES as readonly string[]).includes(value)
  );
}

export function isClosedInspectionFindingStatus(status: string): boolean {
  return status === "RESOLVED" || status === "CLOSED";
}

export function isOpenInspectionFindingStatus(status: string): boolean {
  return status === "OPEN" || status === "IN_PROGRESS";
}

/** Utbedring uten avvik må dokumenteres når funnet lukkes. IK-HMS § 5 nr. 7. */
export function findingCloseRequiresResolutionNotes(input: {
  status: string;
  linkedIncidentId?: string | null;
  resolutionNotes?: string | null;
}): boolean {
  if (input.linkedIncidentId) return false;
  if (!isClosedInspectionFindingStatus(input.status)) return false;
  return !(input.resolutionNotes ?? "").trim();
}
