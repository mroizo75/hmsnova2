import { z } from "zod";
import {
  ActionEffectiveness,
  ActionStatus,
  ControlFrequency,
  MeasureCategory,
} from "@prisma/client";

/**
 * ISO 9001 kap. 10.2: behovet for tiltak skal vurderes. «Ingen videre oppfølging»
 * er den vurderingen når saken allerede er håndtert, for eksempel meldt til forsikring.
 * IK-HMS § 5 nr. 7: det som er gjort skal likevel dokumenteres.
 * Tiltak i risikovurdering skal fortsatt følges opp årlig (IK-HMS § 5 nr. 6).
 */
export const NO_MEASURE_FOLLOW_UP = "NONE" as const;

const CONTROL_FREQUENCIES = ["WEEKLY", "MONTHLY", "QUARTERLY", "ANNUAL", "BIENNIAL"] as const;

export function isNoFurtherMeasureFollowUp(value: unknown): boolean {
  return value === NO_MEASURE_FOLLOW_UP || value === null;
}

/** Risiko tvinger årlig oppfølging. Ukjent verdi faller tilbake til årlig. */
export function resolveMeasureFollowUp(
  value: unknown,
  linkedToRisk: boolean
): ControlFrequency | null {
  if (linkedToRisk) return "ANNUAL";
  if (isNoFurtherMeasureFollowUp(value)) return null;
  if (typeof value === "string" && (CONTROL_FREQUENCIES as readonly string[]).includes(value)) {
    return value as ControlFrequency;
  }
  return "ANNUAL";
}

export function measureFollowUpLabel(frequency: ControlFrequency | null | undefined): string {
  if (!frequency) return "Ingen videre oppfølging";
  const labels: Record<ControlFrequency, string> = {
    WEEKLY: "Ukentlig",
    MONTHLY: "Månedlig",
    QUARTERLY: "Kvartalsvis",
    ANNUAL: "Årlig",
    BIENNIAL: "Annet hvert år",
  };
  return labels[frequency];
}

export const createMeasureSchema = z.object({
  tenantId: z.string().cuid(),
  projectId: z.string().cuid().optional(),
  riskId: z.string().cuid().optional(),
  incidentId: z.string().cuid().optional(),
  auditId: z.string().cuid().optional(),
  goalId: z.string().cuid().optional(),
  fireDrillId: z.string().cuid().optional(),
  environmentalAspectId: z.string().cuid().optional(),
  mocId: z.string().cuid().optional(),
  sjaId: z.string().cuid().optional(),
  managementReviewId: z.string().cuid().optional(),
  title: z.string().min(3, "Tittel må være minst 3 tegn"),
  description: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().min(10, "Beskrivelse må være minst 10 tegn").optional()
  ),
  dueAt: z.date(),
  responsibleId: z.string().cuid({ message: "Ansvarlig person må velges" }),
  status: z.nativeEnum(ActionStatus).default("PENDING"),
  category: z.nativeEnum(MeasureCategory).default("CORRECTIVE"),
  followUpFrequency: z.nativeEnum(ControlFrequency).nullable().default("ANNUAL"),
  costEstimate: z.number().int().min(0).optional(),
  benefitEstimate: z.number().int().min(0).optional(),
});

export const updateMeasureSchema = z.object({
  id: z.string().cuid(),
  title: z.string().min(3).optional(),
  description: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().min(1).optional()
  ),
  dueAt: z.date().optional(),
  responsibleId: z.string().cuid().optional(),
  status: z.nativeEnum(ActionStatus).optional(),
  category: z.nativeEnum(MeasureCategory).optional(),
  followUpFrequency: z.nativeEnum(ControlFrequency).nullable().optional(),
  costEstimate: z.number().int().min(0).optional(),
  benefitEstimate: z.number().int().min(0).optional(),
  completedAt: z.date().optional(),
  effectiveness: z.nativeEnum(ActionEffectiveness).optional(),
  effectivenessNote: z.string().optional(),
});

export const completeMeasureSchema = z.object({
  id: z.string().cuid(),
  completedAt: z.date(),
  completionNote: z.string().optional(), // Evaluering av tiltaket
  effectiveness: z.nativeEnum(ActionEffectiveness).default("EFFECTIVE"),
});

export type CreateMeasureInput = z.infer<typeof createMeasureSchema>;
export type UpdateMeasureInput = z.infer<typeof updateMeasureSchema>;
export type CompleteMeasureInput = z.infer<typeof completeMeasureSchema>;

/** AI-tiltak i risikovurdering er iverksatt og følges, ikke «ikke startet». IK-HMS § 5 nr. 6. */
export const AI_RISK_MEASURE_STATUS = "IN_PROGRESS" as const satisfies ActionStatus;

/** Oppfølging av tiltak i en risikovurdering er årlig (IK-HMS § 5 nr. 6). */
export const RISK_ASSESSMENT_MEASURE_FREQUENCY = "ANNUAL" as const satisfies ControlFrequency;

/**
 * Første frist er ett år fram, midt på dagen, slik at datoen ikke skifter ved tidssone.
 * Oppfølging av tiltak i risikovurdering er årlig (IK-HMS § 5 nr. 6).
 */
export function riskAssessmentMeasureDueAt(now = new Date()): Date {
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  due.setFullYear(due.getFullYear() + 1);
  return due;
}

/**
 * Risiko med tiltak, eller en risiko opprettet med AI, er under arbeid.
 * Neste revisjon er ett år fram (IK-HMS § 5 nr. 6), så datoen ikke må fylles inn for hånd.
 */
export function riskUnderWork(now = new Date()) {
  const assessmentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  return {
    status: "MITIGATING" as const,
    assessmentDate,
    nextReviewDate: riskAssessmentMeasureDueAt(now),
    controlFrequency: RISK_ASSESSMENT_MEASURE_FREQUENCY,
  };
}

/**
 * Flytter en frist ett eller to år frem i UTC, slik at datoen ikke skifter med tidssone.
 * Er fristen fortsatt passert etterpå, settes den samme antall år fra i dag.
 * IK-HMS § 5 nr. 6: tiltaket er fortsatt åpent og skal følges opp.
 */
export function postponeMeasureDueAt(dueAt: Date, years: 1 | 2, now = new Date()): Date {
  const shifted = new Date(
    Date.UTC(
      dueAt.getUTCFullYear() + years,
      dueAt.getUTCMonth(),
      dueAt.getUTCDate(),
      dueAt.getUTCHours(),
      dueAt.getUTCMinutes(),
      dueAt.getUTCSeconds(),
      dueAt.getUTCMilliseconds(),
    ),
  );
  if (shifted.getTime() > now.getTime()) return shifted;

  return new Date(Date.UTC(now.getUTCFullYear() + years, now.getUTCMonth(), now.getUTCDate(), 12, 0, 0, 0));
}

export function pendingMeasureIds(measures: Array<{ id: string; status: string }>): string[] {
  return measures.filter((measure) => measure.status === "PENDING").map((measure) => measure.id);
}

export function isMeasureOverdue(dueAt: Date, status: ActionStatus): boolean {
  if (status === "DONE") return false;
  return new Date() > new Date(dueAt);
}

/**
 * Get status label
 */
export function getMeasureStatusLabel(status: ActionStatus): string {
  const labels: Record<ActionStatus, string> = {
    PENDING: "Ikke startet",
    IN_PROGRESS: "Under arbeid",
    DONE: "Fullført",
    OVERDUE: "Forfalt",
  };
  return labels[status];
}

/**
 * Get status color
 */
export function getMeasureStatusColor(status: ActionStatus): string {
  const colors: Record<ActionStatus, string> = {
    PENDING: "bg-gray-100 text-gray-800 border-gray-300",
    IN_PROGRESS: "bg-blue-100 text-blue-800 border-blue-300",
    DONE: "bg-green-100 text-green-800 border-green-300",
    OVERDUE: "bg-red-100 text-red-800 border-red-300",
  };
  return colors[status];
}

