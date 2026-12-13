"use server";

import { revalidatePath } from "next/cache";
import { ZodError, z } from "zod";
import { prisma } from "@/lib/db";
import { AuditLog } from "@/lib/audit-log";
import { getPermissions } from "@/lib/permissions";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import {
  AI_RISK_MEASURE_STATUS,
  RISK_ASSESSMENT_MEASURE_FREQUENCY,
  riskAssessmentMeasureDueAt,
  riskUnderWork,
} from "@/features/measures/schemas/measure.schema";
import { chemicalRiskProfile, clampMatrix, clipText } from "@/features/risks/lib/source-risk";
import { getActionContext } from "./action-context";

const sourceSchema = z.object({
  sourceType: z.enum(["CHEMICAL", "GOAL", "INCIDENT", "DOCUMENT", "ASPECT"]),
  sourceId: z.string().cuid(),
});

export type RiskSourceType = z.infer<typeof sourceSchema>["sourceType"];

export interface SourceRiskLink {
  riskId: string;
  title: string;
  assessmentTitle: string | null;
}

function formatActionError(error: unknown, fallback: string): string {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => issue.message).join(". ");
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export async function ensureCurrentRiskAssessment(tenantId: string, userId: string) {
  const year = new Date().getFullYear();
  const existing = await prisma.riskAssessment.findFirst({
    where: { tenantId, assessmentYear: year },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true },
  });
  if (existing) return existing;
  return prisma.riskAssessment.create({
    data: {
      tenantId,
      title: `Risikovurdering ${year}`,
      assessmentYear: year,
      createdBy: userId,
    },
    select: { id: true, title: true },
  });
}

async function memberId(tenantId: string, userId: string | null | undefined, fallback: string) {
  if (!userId) return fallback;
  const member = await prisma.userTenant.findFirst({
    where: { tenantId, userId },
    select: { userId: true },
  });
  return member?.userId ?? fallback;
}

export async function listSourceRiskLinks(input: {
  sourceType: RiskSourceType;
  sourceId: string;
}): Promise<
  { success: true; data: SourceRiskLink[]; canCreate: boolean } | { success: false; error: string }
> {
  try {
    const { tenantId, role } = await getActionContext();
    const validated = sourceSchema.parse(input);
    const data = await findLinks(tenantId, validated.sourceType, validated.sourceId);
    return { success: true, data, canCreate: getPermissions(role).canCreateRisks };
  } catch (error: unknown) {
    return { success: false, error: formatActionError(error, "Kunne ikke hente koblinger") };
  }
}

async function findLinks(
  tenantId: string,
  sourceType: RiskSourceType,
  sourceId: string,
): Promise<SourceRiskLink[]> {
  const toLink = (risk: {
    id: string;
    title: string;
    riskAssessment: { title: string } | null;
  }): SourceRiskLink => ({
    riskId: risk.id,
    title: risk.title,
    assessmentTitle: risk.riskAssessment?.title ?? null,
  });

  if (sourceType === "CHEMICAL") {
    const links = await prisma.riskChemicalLink.findMany({
      where: { tenantId, chemicalId: sourceId },
      include: {
        risk: { select: { id: true, title: true, riskAssessment: { select: { title: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    return links.map((link) => toLink(link.risk));
  }

  if (sourceType === "GOAL") {
    const risks = await prisma.risk.findMany({
      where: { tenantId, kpiId: sourceId },
      select: { id: true, title: true, riskAssessment: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
    });
    return risks.map(toLink);
  }

  if (sourceType === "INCIDENT") {
    const incident = await prisma.incident.findFirst({
      where: { id: sourceId, tenantId, riskReferenceId: { not: null } },
      select: {
        risk: { select: { id: true, title: true, riskAssessment: { select: { title: true } } } },
      },
    });
    return incident?.risk ? [toLink(incident.risk)] : [];
  }

  if (sourceType === "DOCUMENT") {
    const links = await prisma.riskDocumentLink.findMany({
      where: { tenantId, documentId: sourceId },
      include: {
        risk: { select: { id: true, title: true, riskAssessment: { select: { title: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    return links.map((link) => toLink(link.risk));
  }

  const risks = await prisma.risk.findMany({
    where: { tenantId, environmentalAspectId: sourceId },
    select: { id: true, title: true, riskAssessment: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
  });
  return risks.map(toLink);
}

export async function addSourceToRiskAssessment(input: {
  sourceType: RiskSourceType;
  sourceId: string;
}) {
  try {
    const { user, tenantId, role } = await getActionContext();
    if (!getPermissions(role).canCreateRisks) {
      return { success: false as const, error: "Ingen tilgang til å opprette risikovurdering" };
    }
    const validated = sourceSchema.parse(input);
    const existing = await findLinks(tenantId, validated.sourceType, validated.sourceId);
    if (existing.length > 0) {
      return { success: true as const, data: { riskId: existing[0].riskId, created: false } };
    }

    const draft = await buildDraft(tenantId, user.id, validated.sourceType, validated.sourceId);
    if (draft.ok === false) {
      return { success: false as const, error: draft.error };
    }

    const assessment = await ensureCurrentRiskAssessment(tenantId, user.id);
    const dueAt = riskAssessmentMeasureDueAt();
    const followUp = draft.measure ? riskUnderWork() : null;
    const risk = await prisma.$transaction(async (tx) => {
      const created = await tx.risk.create({
        data: {
          tenantId,
          riskAssessmentId: assessment.id,
          title: draft.title,
          context: draft.context,
          description: draft.context,
          riskStatement: draft.title,
          existingControls: draft.existingControls,
          likelihood: draft.likelihood,
          consequence: draft.consequence,
          score: draft.likelihood * draft.consequence,
          ownerId: draft.ownerId,
          category: draft.category,
          status: followUp?.status ?? "OPEN",
          assessmentDate: followUp?.assessmentDate ?? new Date(),
          nextReviewDate: followUp?.nextReviewDate,
          controlFrequency: followUp?.controlFrequency,
          kpiId: draft.kpiId,
          environmentalAspectId: draft.aspectId,
          createdBy: user.id,
        },
      });

      if (draft.chemical) {
        await tx.riskChemicalLink.create({
          data: {
            tenantId,
            riskId: created.id,
            chemicalId: draft.chemical.id,
            exposure: draft.chemical.exposure,
            ppRequired: draft.chemical.ppRequired,
          },
        });
      }
      if (draft.documentId) {
        await tx.riskDocumentLink.create({
          data: {
            tenantId,
            riskId: created.id,
            documentId: draft.documentId,
            relation: "SUPPORTING",
          },
        });
      }
      if (draft.incidentId) {
        await tx.incident.update({
          where: { id: draft.incidentId },
          data: { riskReferenceId: created.id },
        });
      }
      if (draft.measure) {
        await tx.measure.create({
          data: {
            tenantId,
            riskId: created.id,
            title: draft.measure.title,
            description: draft.measure.description,
            dueAt,
            responsibleId: draft.ownerId,
            category: "MITIGATION",
            followUpFrequency: RISK_ASSESSMENT_MEASURE_FREQUENCY,
            status: AI_RISK_MEASURE_STATUS,
          },
        });
      }
      return created;
    });

    AuditLog.log(tenantId, user.id, "RISK_SOURCE_LINKED", "Risk", risk.id, {
      sourceType: validated.sourceType,
      sourceId: validated.sourceId,
      assessmentId: assessment.id,
    }).catch(() => undefined);

    revalidatePath("/dashboard/risks");
    revalidatePath(`/dashboard/risks/${risk.id}`);
    revalidatePath(`/dashboard/risks/assessment/${assessment.id}`);
    revalidatePath(`/dashboard/chemicals/${validated.sourceId}`);
    revalidatePath(`/dashboard/goals/${validated.sourceId}`);
    revalidatePath(`/dashboard/incidents/${validated.sourceId}`);
    revalidatePath(`/dashboard/documents/${validated.sourceId}`);
    revalidatePath(`/dashboard/environment/${validated.sourceId}`);
    triggerRealtimeEvent(tenantId, "risk-updated");

    return { success: true as const, data: { riskId: risk.id, created: true } };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke legge kilden inn i risikovurderingen") };
  }
}

type Draft =
  | {
      ok: true;
      title: string;
      context: string;
      existingControls: string | null;
      likelihood: number;
      consequence: number;
      ownerId: string;
      category: "HEALTH" | "ENVIRONMENTAL" | "OPERATIONAL" | "SAFETY";
      kpiId?: string;
      aspectId?: string;
      chemical?: { id: string; exposure: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"; ppRequired: boolean };
      documentId?: string;
      incidentId?: string;
      measure?: { title: string; description: string };
    }
  | { ok: false; error: string };

async function buildDraft(
  tenantId: string,
  userId: string,
  sourceType: RiskSourceType,
  sourceId: string,
): Promise<Draft> {
  if (sourceType === "CHEMICAL") {
    const chemical = await prisma.chemical.findFirst({
      where: { id: sourceId, tenantId },
    });
    if (!chemical) return { ok: false, error: "Kjemikaliet finnes ikke" };
    const profile = chemicalRiskProfile(chemical);
    const facts = [
      chemical.hazardClass ? `Fareklasse: ${chemical.hazardClass}.` : "",
      chemical.hazardStatements ? `H-setninger: ${chemical.hazardStatements}.` : "",
      chemical.location ? `Lagringssted: ${chemical.location}.` : "",
    ].filter(Boolean).join(" ");
    return {
      ok: true,
      title: clipText(`Kjemikalie: ${chemical.productName}`, 180),
      context: clipText(
        `Kartlegging og risikovurdering av «${chemical.productName}» i stoffkartoteket, jf. forskrift om utførelse av arbeid § 3-1. ${facts}`,
        4000,
      ),
      existingControls: chemical.precautionaryStatements
        ? clipText(chemical.precautionaryStatements, 2000)
        : "Sikkerhetsdatablad og merking skal være tilgjengelig der stoffet brukes.",
      likelihood: profile.likelihood,
      consequence: profile.consequence,
      ownerId: userId,
      category: "HEALTH",
      chemical: { id: chemical.id, exposure: profile.exposure, ppRequired: profile.ppRequired },
      measure: {
        title: clipText(`Følg sikkerhetsdatablad for ${chemical.productName}`, 180),
        description: clipText(
          `Bruk påkrevd verneutstyr og følg sikkerhetsdatabladet for ${chemical.productName}. ${facts}`,
          2000,
        ),
      },
    };
  }

  if (sourceType === "ASPECT") {
    const aspect = await prisma.environmentalAspect.findFirst({
      where: { id: sourceId, tenantId },
    });
    if (!aspect) return { ok: false, error: "Miljøaspektet finnes ikke" };
    const likelihood = clampMatrix(aspect.likelihood, 3);
    const consequence = clampMatrix(aspect.severity, 3);
    const ownerId = await memberId(tenantId, aspect.ownerId, userId);
    return {
      ok: true,
      title: clipText(`Miljøaspekt: ${aspect.title}`, 180),
      context: clipText(
        `Miljøaspekt «${aspect.title}». ${aspect.description ?? ""} Betydning ${aspect.significanceScore}. ISO 14001 kap. 6.1.2.`,
        4000,
      ),
      existingControls: aspect.controlMeasures ? clipText(aspect.controlMeasures, 2000) : null,
      likelihood,
      consequence,
      ownerId,
      category: "ENVIRONMENTAL",
      aspectId: aspect.id,
      measure: aspect.controlMeasures
        ? {
            title: clipText(`Følge opp tiltak for ${aspect.title}`, 180),
            description: clipText(aspect.controlMeasures, 2000),
          }
        : undefined,
    };
  }

  if (sourceType === "GOAL") {
    const goal = await prisma.goal.findFirst({ where: { id: sourceId, tenantId } });
    if (!goal) return { ok: false, error: "Målet finnes ikke" };
    if (goal.category !== "ENVIRONMENT") {
      return { ok: false, error: "Bare miljømål kan legges inn her" };
    }
    const ownerId = await memberId(tenantId, goal.ownerId, userId);
    return {
      ok: true,
      title: clipText(`Miljømål: ${goal.title}`, 180),
      context: clipText(
        `Miljømål «${goal.title}» for ${goal.year}. ${goal.description ?? ""} ISO 14001 kap. 6.2.`,
        4000,
      ),
      existingControls: null,
      likelihood: 3,
      consequence: 3,
      ownerId,
      category: "ENVIRONMENTAL",
      kpiId: goal.id,
    };
  }

  if (sourceType === "INCIDENT") {
    const incident = await prisma.incident.findFirst({ where: { id: sourceId, tenantId } });
    if (!incident) return { ok: false, error: "Avviket finnes ikke" };
    if (incident.type !== "MILJO") {
      return { ok: false, error: "Bare miljøavvik kan legges inn her" };
    }
    const ownerId = await memberId(tenantId, incident.responsibleId, userId);
    return {
      ok: true,
      title: clipText(`Miljøavvik: ${incident.title}`, 180),
      context: clipText(
        `Miljøavvik ${incident.avviksnummer ?? ""} «${incident.title}». ${incident.description} ISO 14001 kap. 10.2.`,
        4000,
      ),
      existingControls: incident.immediateAction ? clipText(incident.immediateAction, 2000) : null,
      likelihood: 3,
      consequence: clampMatrix(incident.severity, 3),
      ownerId,
      category: "ENVIRONMENTAL",
      incidentId: incident.id,
      measure: incident.immediateAction
        ? {
            title: clipText(`Følge opp miljøavvik ${incident.avviksnummer ?? incident.title}`, 180),
            description: clipText(incident.immediateAction, 2000),
          }
        : undefined,
    };
  }

  const document = await prisma.document.findFirst({ where: { id: sourceId, tenantId } });
  if (!document) return { ok: false, error: "Dokumentet finnes ikke" };
  const ownerId = await memberId(tenantId, document.ownerId, userId);
  const summary = [document.planSummary, document.doSummary, document.checkSummary, document.actSummary]
    .filter(Boolean)
    .join(" ");
  return {
    ok: true,
    title: clipText(`Dokument: ${document.title}`, 180),
    context: clipText(
      `Dokument «${document.title}» er tatt inn i risikovurderingen, jf. internkontrollforskriften § 5 nr. 6. ${summary}`,
      4000,
    ),
    existingControls: null,
    likelihood: 3,
    consequence: 3,
    ownerId,
    category: document.kind === "SDS" ? "HEALTH" : "OPERATIONAL",
    documentId: document.id,
  };
}
