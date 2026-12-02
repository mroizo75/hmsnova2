import type { SjaConclusion, SjaStatus } from "@prisma/client";

/**
 * AML § 3-1 og IK-HMS § 5 nr. 6 krever at farer er kartlagt før arbeidet.
 * Om en annen person skal godkjenne SJA-en, er virksomhetens eget valg.
 */
/** Feil i innsendt SJA skal kunne rettes så lenge arbeidet ikke er avsluttet. IK-HMS § 5 nr. 6. */
export function canCorrectSubmittedSja(status: string): boolean {
  return status === "DRAFT" || status === "ACTIVE";
}

export type SjaListStatusFilter = "draft" | "active" | "completed" | "cancelled";

export function parseSjaListStatusFilter(value: string | undefined): SjaListStatusFilter | undefined {
  if (value === "draft" || value === "active" || value === "completed" || value === "cancelled") {
    return value;
  }
  return undefined;
}

export function matchesSjaListStatus(
  analysis: { status: string },
  filter: SjaListStatusFilter | undefined,
): boolean {
  if (!filter) return true;
  if (filter === "draft") return analysis.status === "DRAFT";
  if (filter === "active") return analysis.status === "ACTIVE";
  if (filter === "completed") return analysis.status === "COMPLETED";
  return analysis.status === "CANCELLED";
}

export function submittedSjaState(approvalRequired: boolean): {
  status: SjaStatus;
  conclusion: SjaConclusion;
} {
  if (approvalRequired) {
    return { status: "DRAFT", conclusion: "NOT_DECIDED" };
  }
  return { status: "ACTIVE", conclusion: "NOT_DECIDED" };
}
