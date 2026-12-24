import type { Prisma } from "@prisma/client";

export const MEASURE_LIST_SOURCES = [
  "risk",
  "incident",
  "audit",
  "goal",
  "inspection",
  "meeting",
  "environment",
  "fireDrill",
  "moc",
  "sja",
  "review",
] as const;

export type MeasureListSource = (typeof MEASURE_LIST_SOURCES)[number];

export function isMeasureListSource(value: string | undefined): value is MeasureListSource {
  return MEASURE_LIST_SOURCES.some((source) => source === value);
}

/** Samme kildefilter som tiltakslisten på /dashboard/actions. */
export function measureListSourceWhere(source: string | undefined): Prisma.MeasureWhereInput {
  if (!isMeasureListSource(source)) return {};

  switch (source) {
    case "risk":
      return { riskId: { not: null } };
    case "incident":
      return { incidentId: { not: null } };
    case "audit":
      return { auditId: { not: null } };
    case "goal":
      return { goalId: { not: null } };
    case "inspection":
      return { inspectionFindings: { some: {} } };
    case "meeting":
      return { decisionMeasures: { some: {} } };
    case "environment":
      return { environmentalAspectId: { not: null } };
    case "fireDrill":
      return { fireDrillId: { not: null } };
    case "moc":
      return { mocId: { not: null } };
    case "sja":
      return { sjaId: { not: null } };
    case "review":
      return {
        OR: [{ employeeReviewActionId: { not: null } }, { managementReviewId: { not: null } }],
      };
  }
}
