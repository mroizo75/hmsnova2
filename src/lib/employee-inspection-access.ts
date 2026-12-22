/** Rapportside for ferdig vernerunde i ansattportalen. AML § 6-2: deltaker skal kunne se resultatet. */
export function employeeInspectionReportPath(inspectionId: string): string {
  return `/ansatt/vernerunder/${inspectionId}`;
}

export function parseInspectionParticipantIds(participants: string | null | undefined): string[] {
  if (!participants) return [];
  try {
    const parsed: unknown = JSON.parse(participants);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    return [];
  }
}

export function userCanViewEmployeeInspection(
  inspection: { conductedBy: string; participants: string | null },
  userId: string,
): boolean {
  if (!userId) return false;
  if (inspection.conductedBy === userId) return true;
  return parseInspectionParticipantIds(inspection.participants).includes(userId);
}

export function inspectionHasSubmittedReport(status: string | null | undefined): boolean {
  return Boolean(status && status !== "DRAFT");
}
