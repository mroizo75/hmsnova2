"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getRequiredTenantContext } from "@/lib/tenant-context";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import {
  AI_RISK_MEASURE_STATUS,
  completeMeasureSchema,
  createMeasureSchema,
  postponeMeasureDueAt,
  resolveMeasureFollowUp,
  riskAssessmentMeasureDueAt,
  riskUnderWork,
  updateMeasureSchema,
} from "@/features/measures/schemas/measure.schema";
import { resolveIncidentStage } from "@/lib/incident-stage";
import { notifyTaskAssigned } from "@/lib/task-assignment-notice";
import { IncidentStage } from "@prisma/client";
import { ZodError, z } from "zod";
import { AuditLog } from "@/lib/audit-log";
import { MEASURE_LIST_SOURCES, measureListSourceWhere } from "@/features/measures/lib/measure-source";

async function getSessionContext() {
  const tenantContext = await getRequiredTenantContext();

  const user = await prisma.user.findUnique({
    where: { id: tenantContext.userId },
    include: { tenants: true },
  });
  
  if (!user || user.tenants.length === 0) {
    throw new Error("User not associated with a tenant");
  }
  
  return { user, tenantId: tenantContext.tenantId };
}

function formatActionError(error: unknown, fallback: string): string {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => issue.message).join(". ");
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

const postponeOverdueMeasuresSchema = z.object({
  years: z.union([z.literal(1), z.literal(2)]),
  source: z.enum(MEASURE_LIST_SOURCES).optional(),
});

const parseOptionalNumber = (value: any) => {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

// Hent alle tiltak for en tenant
export async function getMeasures(_tenantId: string) {
  try {
    const { tenantId } = await getSessionContext();
    
    const measures = await prisma.measure.findMany({
      where: { tenantId },
      include: {
        risk: { select: { id: true, title: true } },
        incident: { select: { id: true, title: true } },
        audit: { select: { id: true, title: true } },
        goal: { select: { id: true, title: true } },
      },
      orderBy: [
        { status: "asc" },
        { dueAt: "asc" },
      ],
    });
    
    // Sjekk om tiltak er forfalte
    const updatedMeasures = measures.map(measure => {
      if (measure.status !== "DONE" && new Date() > new Date(measure.dueAt)) {
        return { ...measure, status: "OVERDUE" as const };
      }
      return measure;
    });
    
    return { success: true, data: updatedMeasures };
  } catch (error: any) {
    console.error("Get measures error:", error);
    return { success: false, error: error.message || "Kunne ikke hente tiltak" };
  }
}

// Hent ett tiltak
export async function getMeasure(id: string) {
  try {
    const { tenantId } = await getSessionContext();

    const measure = await prisma.measure.findUnique({
      where: { id, tenantId },
      include: {
        risk: { select: { id: true, title: true } },
        incident: { select: { id: true, title: true } },
        audit: { select: { id: true, title: true } },
        goal: { select: { id: true, title: true } },
        responsible: { select: { id: true, name: true, email: true } },
      },
    });

    if (!measure) {
      return { success: false, error: "Tiltak ikke funnet", data: null };
    }

    return { success: true, data: measure };
  } catch (error: unknown) {
    const err = error as Error;
    console.error("Get measure error:", err);
    return { success: false, error: err.message || "Kunne ikke hente tiltak", data: null };
  }
}

// Hent tiltak for en spesifikk risiko
export async function getMeasuresByRisk(riskId: string) {
  try {
    const { user, tenantId } = await getSessionContext();
    
    const measures = await prisma.measure.findMany({
      where: { riskId, tenantId },
      orderBy: { createdAt: "desc" },
    });
    
    return { success: true, data: measures };
  } catch (error: any) {
    console.error("Get measures by risk error:", error);
    return { success: false, error: error.message || "Kunne ikke hente tiltak" };
  }
}

// Opprett nytt tiltak
export async function createMeasure(input: any) {
  try {
    const { user, tenantId } = await getSessionContext();
    const linkedToRisk = Boolean(input.riskId);
    const followUpFrequency = resolveMeasureFollowUp(input.followUpFrequency, linkedToRisk);
    const noFurtherFollowUp = followUpFrequency === null;
    const normalizedInput = {
      ...input,
      tenantId,
      dueAt: linkedToRisk ? riskAssessmentMeasureDueAt() : new Date(input.dueAt),
      status: linkedToRisk ? AI_RISK_MEASURE_STATUS : noFurtherFollowUp ? "DONE" : input.status,
      followUpFrequency,
      costEstimate: parseOptionalNumber(input.costEstimate),
      benefitEstimate: parseOptionalNumber(input.benefitEstimate),
    };
    const validated = createMeasureSchema.parse(normalizedInput);
    if (validated.followUpFrequency === null && (validated.description?.trim().length ?? 0) < 10) {
      return {
        success: false,
        error: "Beskriv hva som er gjort når tiltaket ikke skal følges opp videre.",
      };
    }
    if (validated.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: validated.projectId,
          tenantId,
        },
        select: { id: true },
      });
      if (!project) {
        return { success: false, error: "Prosjekt ikke funnet for valgt tenant" };
      }
    }
    
    const measure = await prisma.measure.create({
      data: {
        tenantId: validated.tenantId,
        projectId: validated.projectId,
        riskId: validated.riskId,
        incidentId: validated.incidentId,
        auditId: validated.auditId,
        goalId: validated.goalId,
        fireDrillId: validated.fireDrillId,
        environmentalAspectId: validated.environmentalAspectId,
        mocId: validated.mocId,
        sjaId: validated.sjaId,
        managementReviewId: validated.managementReviewId,
        title: validated.title,
        description: validated.description,
        dueAt: validated.dueAt,
        responsibleId: validated.responsibleId,
        status: validated.status,
        category: validated.category,
        followUpFrequency: validated.followUpFrequency,
        completedAt: validated.followUpFrequency === null ? new Date() : undefined,
        costEstimate: validated.costEstimate,
        benefitEstimate: validated.benefitEstimate,
      },
    });
    
    // Oppdater risikostatus hvis tiltaket er knyttet til en risiko
    if (validated.riskId) {
      const linkedRisk = await prisma.risk.findFirst({
        where: { id: validated.riskId, tenantId },
        select: { status: true, nextReviewDate: true, assessmentDate: true },
      });
      const followUp = riskUnderWork();
      await prisma.risk.update({
        where: { id: validated.riskId },
        data: {
          status: linkedRisk?.status === "CLOSED" ? "CLOSED" : followUp.status,
          controlFrequency: followUp.controlFrequency,
          ...(linkedRisk?.nextReviewDate ? {} : { nextReviewDate: followUp.nextReviewDate }),
          ...(linkedRisk?.assessmentDate ? {} : { assessmentDate: followUp.assessmentDate }),
        },
      });
    }

    if (validated.incidentId) {
      const relatedIncident = await prisma.incident.findFirst({
        where: { id: validated.incidentId, tenantId },
        select: { status: true, stage: true },
      });
      // Et allerede lukket avvik (ISO 9001 kap. 10.2 d: verifisert effekt) skal ikke
      // gjenåpnes stille i bakgrunnen bare fordi det senere legges til et nytt tiltak.
      if (relatedIncident && relatedIncident.status !== "CLOSED") {
        await prisma.incident.update({
          where: { id: validated.incidentId, tenantId },
          data: {
            stage: resolveIncidentStage(relatedIncident.stage, "ACTION_TAKEN"),
            status: "ACTION_TAKEN",
          },
        });
      }
    }
    
    // Audit log
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: user.id,
        action: "MEASURE_CREATED",
        resource: `Measure:${measure.id}`,
        metadata: JSON.stringify({
          title: measure.title,
          riskId: validated.riskId,
          responsibleId: validated.responsibleId,
        }),
      },
    });
    
    revalidatePath("/dashboard/risks");
    revalidatePath("/dashboard/actions");
    if (validated.projectId) {
      revalidatePath(`/dashboard/projects/${validated.projectId}`);
    }
    if (validated.riskId) {
      revalidatePath(`/dashboard/risks/${validated.riskId}`);
    }
    triggerRealtimeEvent(tenantId, "measure-updated", { id: measure.id });

    if (validated.responsibleId && validated.status !== "DONE") {
      const due = validated.dueAt.toLocaleDateString("nb-NO");
      await notifyTaskAssigned({
        tenantId,
        assigneeId: validated.responsibleId,
        actorId: user.id,
        type: "MEASURE_ASSIGNED",
        title: "Du har fått et tiltak",
        message: `«${measure.title}» er tildelt deg og har frist ${due}.`,
        link: `/ansatt/tiltak/${measure.id}`,
      });
    }
    
    return { success: true, data: measure };
  } catch (error: any) {
    console.error("Create measure error:", error);
    return { success: false, error: error.message || "Kunne ikke opprette tiltak" };
  }
}

// Oppdater tiltak
export async function updateMeasure(input: any) {
  try {
    const { user, tenantId } = await getSessionContext();
    const normalizedInput = {
      ...input,
      dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
      costEstimate: parseOptionalNumber(input.costEstimate),
      benefitEstimate: parseOptionalNumber(input.benefitEstimate),
      completedAt: input.completedAt ? new Date(input.completedAt) : undefined,
      followUpFrequency:
        input.followUpFrequency === undefined
          ? undefined
          : resolveMeasureFollowUp(input.followUpFrequency, false),
    };
    const validated = updateMeasureSchema.parse(normalizedInput);

    const existingMeasure = await prisma.measure.findUnique({
      where: { id: validated.id, tenantId },
    });

    if (!existingMeasure) {
      return { success: false, error: "Tiltak ikke funnet" };
    }

    const data: Record<string, unknown> = {
      ...validated,
      costEstimate: validated.costEstimate,
      benefitEstimate: validated.benefitEstimate,
      effectiveness: validated.effectiveness,
      effectivenessNote: validated.effectivenessNote,
      updatedAt: new Date(),
    };

    if (existingMeasure.riskId && validated.followUpFrequency === null) {
      data.followUpFrequency = "ANNUAL";
    }

    if (validated.status === "DONE") {
      data.completedAt = validated.completedAt ?? new Date();
    } else if (validated.status) {
      data.completedAt = null;
      data.effectiveness = "NOT_EVALUATED";
      data.effectivenessNote = null;
    }

    if (data.followUpFrequency === null) {
      const note = String(validated.description ?? existingMeasure.description ?? "").trim();
      if (note.length < 10) {
        return {
          success: false,
          error: "Beskriv hva som er gjort når tiltaket ikke skal følges opp videre.",
        };
      }
      data.status = "DONE";
      data.completedAt = data.completedAt ?? new Date();
    }

    const measure = await prisma.measure.update({
      where: { id: validated.id, tenantId },
      data: Object.fromEntries(
        Object.entries(data).filter(([k, v]) => v !== undefined && k !== "id")
      ) as any,
    });
    
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: user.id,
        action: "MEASURE_UPDATED",
        resource: `Measure:${measure.id}`,
        metadata: JSON.stringify({ title: measure.title }),
      },
    });

    revalidatePath("/dashboard/risks");
    revalidatePath("/dashboard/actions");
    revalidatePath(`/dashboard/measures/${measure.id}`);
    if (measure.riskId) {
      revalidatePath(`/dashboard/risks/${measure.riskId}`);
    }
    triggerRealtimeEvent(tenantId, "measure-updated", { id: measure.id });

    if (
      validated.responsibleId &&
      validated.responsibleId !== existingMeasure.responsibleId
    ) {
      const due = (validated.dueAt ?? existingMeasure.dueAt).toLocaleDateString("nb-NO");
      await notifyTaskAssigned({
        tenantId,
        assigneeId: validated.responsibleId,
        actorId: user.id,
        type: "MEASURE_ASSIGNED",
        title: "Du har fått et tiltak",
        message: `«${measure.title}» er tildelt deg og har frist ${due}.`,
        link: `/ansatt/tiltak/${measure.id}`,
      });
    }

    return { success: true, data: measure };
  } catch (error: any) {
    console.error("Update measure error:", error);
    return { success: false, error: error.message || "Kunne ikke oppdatere tiltak" };
  }
}

// Fullfør tiltak (ISO 9001: Evaluering av tiltak)
export async function completeMeasure(input: any) {
  try {
    const { user, tenantId } = await getSessionContext();
    const normalizedInput = {
      ...input,
      completedAt: new Date(input.completedAt),
    };
    const validated = completeMeasureSchema.parse(normalizedInput);
    
    const measure = await prisma.measure.update({
      where: { id: validated.id, tenantId },
      data: {
        status: "DONE",
        completedAt: validated.completedAt,
        effectiveness: validated.effectiveness,
        effectivenessNote: validated.completionNote,
        updatedAt: new Date(),
      },
    });
    
    // Sjekk om alle tiltak for risikoen er fullført
    if (measure.riskId) {
      const allMeasures = await prisma.measure.findMany({
        where: { riskId: measure.riskId, tenantId },
      });
      
      const allCompleted = allMeasures.every(m => m.status === "DONE");
      
      if (allCompleted) {
        await prisma.risk.update({
          where: { id: measure.riskId },
          data: { status: "CLOSED" },
        });
      }
    }

    if (measure.incidentId) {
      const relatedIncident = await prisma.incident.findFirst({
        where: { id: measure.incidentId, tenantId },
        select: { status: true },
      });
      // Et allerede lukket avvik (verifisert effekt) skal ikke få stage endret i bakgrunnen.
      if (relatedIncident && relatedIncident.status !== "CLOSED") {
        const incidentMeasures = await prisma.measure.findMany({
          where: { incidentId: measure.incidentId, tenantId },
        });

        const incidentAllCompleted = incidentMeasures.every(m => m.status === "DONE");

        await prisma.incident.update({
          where: { id: measure.incidentId, tenantId },
          data: {
            stage: incidentAllCompleted ? IncidentStage.ACTIONS_COMPLETE : IncidentStage.ACTIONS_DEFINED,
          },
        });
      }
    }
    
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: user.id,
        action: "MEASURE_COMPLETED",
        resource: `Measure:${measure.id}`,
        metadata: JSON.stringify({
          title: measure.title,
          completionNote: validated.completionNote,
        }),
      },
    });
    
    revalidatePath("/dashboard/risks");
    revalidatePath("/dashboard/actions");
    if (measure.riskId) {
      revalidatePath(`/dashboard/risks/${measure.riskId}`);
    }
    triggerRealtimeEvent(tenantId, "measure-updated", { id: measure.id });
    
    return { success: true, data: measure };
  } catch (error: any) {
    console.error("Complete measure error:", error);
    return { success: false, error: error.message || "Kunne ikke fullføre tiltak" };
  }
}

/** Den som er tildelt tiltaket kan oppdatere fremdriften. IK-HMS § 5 nr. 6. Effekt vurderes senere. */
export async function reportOwnMeasureProgress(input: {
  id: string;
  status: "IN_PROGRESS" | "DONE";
  note?: string;
}) {
  try {
    const { user, tenantId } = await getSessionContext();
    if (input.status !== "IN_PROGRESS" && input.status !== "DONE") {
      return { success: false, error: "Ugyldig status" };
    }
    const note = input.note?.trim() ?? "";
    if (input.status === "DONE" && note.length < 10) {
      return { success: false, error: "Skriv kort hva som er gjort, minst 10 tegn" };
    }

    const existing = await prisma.measure.findFirst({
      where: { id: input.id, tenantId, responsibleId: user.id },
    });
    if (!existing) {
      return { success: false, error: "Tiltaket er ikke tildelt deg" };
    }
    if (existing.status === "DONE") {
      return { success: false, error: "Tiltaket er allerede fullført" };
    }

    const measure = await prisma.measure.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        completedAt: input.status === "DONE" ? new Date() : null,
        effectiveness: "NOT_EVALUATED",
        effectivenessNote: input.status === "DONE" ? note : existing.effectivenessNote,
      },
    });

    if (input.status === "DONE" && measure.incidentId) {
      const incidentMeasures = await prisma.measure.findMany({
        where: { incidentId: measure.incidentId, tenantId },
      });
      const incident = await prisma.incident.findFirst({
        where: { id: measure.incidentId, tenantId },
        select: { status: true },
      });
      if (incident && incident.status !== "CLOSED") {
        await prisma.incident.update({
          where: { id: measure.incidentId, tenantId },
          data: {
            stage: incidentMeasures.every((item) => item.status === "DONE")
              ? IncidentStage.ACTIONS_COMPLETE
              : IncidentStage.ACTIONS_DEFINED,
          },
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: user.id,
        action: input.status === "DONE" ? "MEASURE_COMPLETED" : "MEASURE_UPDATED",
        resource: `Measure:${measure.id}`,
        metadata: JSON.stringify({ title: measure.title, status: input.status }),
      },
    });

    revalidatePath("/ansatt/tiltak");
    revalidatePath(`/ansatt/tiltak/${measure.id}`);
    revalidatePath("/dashboard/actions");
    triggerRealtimeEvent(tenantId, "measure-updated", { id: measure.id });
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke oppdatere tiltaket";
    return { success: false, error: message };
  }
}

// Slett tiltak
export async function deleteMeasure(id: string) {
  try {
    const { user, tenantId } = await getSessionContext();
    
    const measure = await prisma.measure.findUnique({
      where: { id, tenantId },
    });
    
    if (!measure) {
      return { success: false, error: "Tiltak ikke funnet" };
    }
    
    await prisma.measure.delete({
      where: { id, tenantId },
    });
    
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: user.id,
        action: "MEASURE_DELETED",
        resource: `Measure:${id}`,
        metadata: JSON.stringify({ title: measure.title }),
      },
    });
    
    revalidatePath("/dashboard/risks");
    revalidatePath("/dashboard/actions");
    if (measure.riskId) {
      revalidatePath(`/dashboard/risks/${measure.riskId}`);
    }
    triggerRealtimeEvent(tenantId, "measure-updated", { id });
    
    return { success: true };
  } catch (error: any) {
    console.error("Delete measure error:", error);
    return { success: false, error: error.message || "Kunne ikke slette tiltak" };
  }
}

// Få statistikk over tiltak
export async function getMeasureStats(_tenantId: string) {
  try {
    const { tenantId } = await getSessionContext();
    
    const measures = await prisma.measure.findMany({
      where: { tenantId },
    });
    
    const now = new Date();
    const overdue = measures.filter(m => m.status !== "DONE" && new Date(m.dueAt) < now).length;
    
    const stats = {
      total: measures.length,
      pending: measures.filter(m => m.status === "PENDING").length,
      inProgress: measures.filter(m => m.status === "IN_PROGRESS").length,
      done: measures.filter(m => m.status === "DONE").length,
      overdue,
    };
    
    return { success: true, data: stats };
  } catch (error: any) {
    console.error("Get measure stats error:", error);
    return { success: false, error: error.message || "Kunne ikke hente statistikk" };
  }
}

/**
 * Setter tiltak som står som «ikke startet» til «pågår».
 * Fullførte tiltak endres ikke. IK-HMS § 5 nr. 6: tiltaket er iverksatt og skal følges.
 */
export async function markPendingMeasuresInProgress(input: {
  riskId?: string;
  assessmentId?: string;
}) {
  try {
    const { user, tenantId } = await getSessionContext();
    if (!input.riskId && !input.assessmentId) {
      return { success: false as const, error: "Velg en risiko eller en risikovurdering" };
    }

    const where = input.assessmentId
      ? {
          tenantId,
          status: "PENDING" as const,
          risk: { tenantId, riskAssessmentId: input.assessmentId },
        }
      : {
          tenantId,
          riskId: input.riskId,
          status: "PENDING" as const,
        };

    const result = await prisma.measure.updateMany({
      where,
      data: { status: "IN_PROGRESS", updatedAt: new Date() },
    });

    await AuditLog.log(tenantId, user.id, "MEASURES_MARKED_IN_PROGRESS", "Measure", input.assessmentId ?? input.riskId ?? tenantId, {
      riskId: input.riskId ?? null,
      assessmentId: input.assessmentId ?? null,
      count: result.count,
    });

    revalidatePath("/dashboard/risks");
    revalidatePath("/dashboard/measures");
    if (input.riskId) revalidatePath(`/dashboard/risks/${input.riskId}`);
    if (input.assessmentId) revalidatePath(`/dashboard/risks/assessment/${input.assessmentId}`);
    triggerRealtimeEvent(tenantId, "measure-updated");
    return { success: true as const, count: result.count };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke oppdatere tiltakene";
    return { success: false as const, error: message };
  }
}

/**
 * Flytter fristen på alle åpne, forfalte tiltak ett eller to år.
 * Fullførte tiltak endres ikke. IK-HMS § 5 nr. 6: oppfølgingen fortsetter, saken lukkes ikke.
 */
export async function postponeOverdueMeasures(input: { years: 1 | 2; source?: string }) {
  try {
    const { user, tenantId } = await getSessionContext();
    const parsed = postponeOverdueMeasuresSchema.parse(input);
    const now = new Date();

    const overdue = await prisma.measure.findMany({
      where: {
        tenantId,
        status: { not: "DONE" },
        dueAt: { lt: now },
        ...measureListSourceWhere(parsed.source),
      },
      select: { id: true, dueAt: true, status: true },
    });

    if (overdue.length === 0) {
      return { success: true as const, count: 0 };
    }

    await prisma.$transaction(
      async (tx) => {
        for (const measure of overdue) {
          await tx.measure.update({
            where: { id: measure.id, tenantId },
            data: {
              dueAt: postponeMeasureDueAt(measure.dueAt, parsed.years, now),
              ...(measure.status === "OVERDUE" ? { status: "IN_PROGRESS" as const } : {}),
            },
          });
        }
      },
      { timeout: 30_000 },
    );

    await AuditLog.log(tenantId, user.id, "MEASURES_DUE_POSTPONED", "Measure", tenantId, {
      years: parsed.years,
      source: parsed.source ?? null,
      count: overdue.length,
      measureIds: overdue.map((measure) => measure.id),
    });

    revalidatePath("/dashboard/actions");
    revalidatePath("/dashboard");
    triggerRealtimeEvent(tenantId, "measure-updated");
    return { success: true as const, count: overdue.length };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke flytte fristene") };
  }
}

