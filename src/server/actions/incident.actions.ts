"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { generateSequenceNumber } from "@/lib/sequence";
import { onIncidentCreated, onIncidentClosed } from "@/features/hms-ai/lib/event-handler";
import { getRequiredTenantContext } from "@/lib/tenant-context";
import { getAuthContext } from "@/lib/server-authorization";
import { ZodError } from "zod";
import {
  createIncidentSchema,
  updateIncidentSchema,
  investigateIncidentSchema,
  closeIncidentSchema,
  getIncidentStatusLabel,
} from "@/features/incidents/schemas/incident.schema";
import { isHealthcareTenant, normalizePatientReference } from "@/lib/patient-reference";

/** IK-HMS § 5: funn fra vernerunde skal stå som lukket når det tilknyttede avviket er lukket. */
async function syncInspectionFindingsForIncident(incidentId: string, status: "CLOSED" | "OPEN") {
  const findings = await prisma.inspectionFinding.findMany({
    where: { linkedIncidentId: incidentId },
    select: { inspectionId: true },
  });
  if (findings.length === 0) return;

  if (status === "CLOSED") {
    await prisma.inspectionFinding.updateMany({
      where: { linkedIncidentId: incidentId, status: { not: "CLOSED" } },
      data: { status: "CLOSED", resolvedAt: new Date() },
    });
  } else {
    await prisma.inspectionFinding.updateMany({
      where: { linkedIncidentId: incidentId, status: "CLOSED" },
      data: { status: "OPEN", resolvedAt: null },
    });
  }

  const inspectionIds = [...new Set(findings.map((finding) => finding.inspectionId))];
  for (const inspectionId of inspectionIds) {
    revalidatePath(`/dashboard/inspections/${inspectionId}`);
    revalidatePath(`/dashboard/inspections/${inspectionId}/mobil`);
  }
  revalidatePath("/dashboard/inspections");
}

function formatActionError(error: unknown, fallback: string): string {
  if (error instanceof ZodError) {
    const messages = error.issues.map((e) => e.message);
    return messages.join(". ");
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}
import { createNotification, notifyUsersByRoles } from "./notification.actions";
import { IncidentStage } from "@prisma/client";
import {
  parseModuleVisibilityConfig,
  getNotifyRolesForModule,
} from "@/lib/module-visibility";
import { dispatchNewIncidentNotifications, notifyIncidentDepartmentLeaders, notifyIncidentReporter, resolveIncidentDepartmentId } from "@/lib/incident-notification-routing.server";
import { normalizeProjectReference } from "@/lib/incident-project-reference";
import { logAiFeedback } from "@/lib/ai-feedback";
import { resolveIncidentProjectId } from "@/lib/incident-project-reference.server";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import { getIncidentCloseBlockers, reopenedIncidentState } from "@/lib/incident-close-rules";
import { suggestHandbookUpdates } from "@/lib/handbook-suggestions";
import { resolveIncidentStage } from "@/lib/incident-stage";
import { copyRolesForNewIncident } from "@/lib/incident-visibility";
import { loadViewerIncidentAccess, viewerCanSeeIncident } from "@/server/lib/incident-access";
import { incidentPassesSafetyQualityFilter } from "@/lib/incident-visibility";
import { ensureRuhForIncident } from "@/lib/hms-closed-loop";
import type { IncidentType } from "@prisma/client";

async function getSessionContext() {
  const context = await getRequiredTenantContext();

  const user = await prisma.user.findUnique({
    where: { id: context.userId },
    select: {
      id: true,
      email: true,
      name: true,
    },
  });
  
  if (!user) {
    throw new Error("Unauthorized");
  }

  return { user, tenantId: context.tenantId };
}

async function getTenantModuleVisibility(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { moduleVisibilityConfig: true },
  });
  return parseModuleVisibilityConfig(tenant?.moduleVisibilityConfig);
}

const sanitizeString = (value?: string | null) => {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const parseOptionalNumber = (value: any) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const parseBoolean = (value: any) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.toLowerCase() === "true") return true;
    if (value.toLowerCase() === "false") return false;
  }
  return undefined;
};

const parseOptionalDate = (value: any) => {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const normalizeSuggestedMeasures = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item, index, array) => item.length > 0 && array.indexOf(item) === index)
    .slice(0, 5);
};

const assertTenantScopedRelations = async (input: {
  tenantId: string;
  projectId?: string | null;
  assignmentId?: string | null;
  departmentId?: string | null;
  riskReferenceId?: string | null;
  reportedForUserId?: string | null;
  equipmentApprovalId?: string | null;
}): Promise<void> => {
  if (input.departmentId) {
    const department = await prisma.department.findFirst({
      where: { id: input.departmentId, tenantId: input.tenantId, isActive: true },
      select: { id: true },
    });
    if (!department) {
      throw new Error("Avdeling finnes ikke i valgt tenant");
    }
  }

  if (input.projectId) {
    const project = await prisma.project.findFirst({
      where: {
        id: input.projectId,
        tenantId: input.tenantId,
      },
      select: { id: true },
    });
    if (!project) {
      throw new Error("Prosjekt finnes ikke i valgt tenant");
    }
  }

  if (input.assignmentId) {
    const assignment = await prisma.assignment.findFirst({
      where: { id: input.assignmentId, tenantId: input.tenantId },
      select: { id: true },
    });
    if (!assignment) {
      throw new Error("Oppdrag finnes ikke i valgt tenant");
    }
  }

  if (input.riskReferenceId) {
    const risk = await prisma.risk.findFirst({
      where: {
        id: input.riskReferenceId,
        tenantId: input.tenantId,
      },
      select: { id: true },
    });
    if (!risk) {
      throw new Error("Risiko-referanse finnes ikke i valgt tenant");
    }
  }

  if (input.reportedForUserId) {
    const membership = await prisma.userTenant.findUnique({
      where: {
        userId_tenantId: {
          userId: input.reportedForUserId,
          tenantId: input.tenantId,
        },
      },
      select: { userId: true },
    });
    if (!membership) {
      throw new Error("Rapportert for-bruker finnes ikke i valgt tenant");
    }
  }

  if (input.equipmentApprovalId) {
    const equipment = await prisma.equipmentApproval.findFirst({
      where: { id: input.equipmentApprovalId, tenantId: input.tenantId },
      select: { id: true },
    });
    if (!equipment) {
      throw new Error("Arbeidsutstyr finnes ikke i valgt tenant");
    }
  }
};

const buildCriticalStopWorkNotification = (incident: {
  id: string;
  type: string;
  title: string;
}): {
  type: "NEW_INCIDENT";
  title: string;
  message: string;
  link: string;
} => {
  return {
    type: "NEW_INCIDENT",
    title: "KRITISK: Stoppet arbeid",
    message: `${incident.type}: ${incident.title} - stoppet arbeid krever umiddelbar oppfolging.`,
    link: `/dashboard/incidents/${incident.id}`,
  };
};

// Hent avvik for en tenant – respekterer "kun egne" for ansatte uten full lesetilgang
export async function getIncidents(_tenantId: string) {
  try {
    const auth = await getAuthContext();
    if (!auth) throw new Error("Ikke autentisert");

    const canReadAll = auth.permissions.canReadIncidents;
    const canReadOwn = auth.permissions.canReadOwnIncidents;

    if (!canReadAll && !canReadOwn) {
      throw new Error("Ikke autorisert til å se avvik");
    }

    const { tenantId, userId, role, departmentId } = auth;
    const access = await loadViewerIncidentAccess({
      role,
      tenantId,
      userId,
      canReadIncidents: canReadAll,
      canReadOwnIncidents: canReadOwn,
      departmentId,
    });
    const where = access.where;
    if (!where) {
      throw new Error("Ikke autorisert til å se avvik");
    }

    const incidents = await prisma.incident.findMany({
      where: where as object,
      include: {
        measures: {
          select: {
            id: true,
            title: true,
            status: true,
            dueAt: true,
          },
        },
        attachments: {
          select: {
            id: true,
            name: true,
            fileKey: true,
          },
        },
        risk: {
          select: {
            id: true,
            title: true,
            category: true,
            score: true,
          },
        },
      },
      orderBy: [
        { occurredAt: "desc" },
      ],
    });
    
    const visible = incidents.filter((incident) =>
      incidentPassesSafetyQualityFilter({
        scope: access.scope,
        leaderDepartmentIds: access.leaderDepartmentIds,
        viewerId: userId,
        reportedBy: incident.reportedBy,
        type: incident.type as IncidentType,
        subcategoryKeys: incident.subcategoryKeys,
        incidentDepartmentId: incident.departmentId,
      }),
    );

    return { success: true, data: visible, ownOnly: !canReadAll };
  } catch (error: unknown) {
    console.error("Get incidents error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke hente avvik") };
  }
}

// Hent et spesifikt avvik – brukere uten full tilgang ser kun egne
export async function getIncident(id: string) {
  try {
    const auth = await getAuthContext();
    if (!auth) throw new Error("Ikke autentisert");

    const canReadAll = auth.permissions.canReadIncidents;
    const canReadOwn = auth.permissions.canReadOwnIncidents;

    const { userId: _userId, tenantId } = auth;
    const user = { id: auth.userId, email: auth.userEmail };

    const incident = await prisma.incident.findFirst({
      where: { id, tenantId },
      include: {
        measures: {
          orderBy: { createdAt: "desc" },
        },
        attachments: true,
        risk: {
          select: {
            id: true,
            title: true,
            category: true,
            score: true,
          },
        },
      },
    });
    
    if (!incident) {
      return { success: false, error: "Avvik ikke funnet" };
    }

    const visibleIncident = await viewerCanSeeIncident({
      role: auth.role,
      tenantId,
      userId: auth.userId,
      canReadIncidents: canReadAll,
      canReadOwnIncidents: canReadOwn,
      departmentId: auth.departmentId,
      incident: {
        reportedBy: incident.reportedBy,
        type: incident.type as IncidentType,
        subcategoryKeys: incident.subcategoryKeys,
        departmentId: incident.departmentId,
        responsibleId: incident.responsibleId,
        projectId: incident.projectId,
      },
    });
    if (!visibleIncident) {
      return { success: false, error: "Avvik ikke funnet" };
    }
    
    return { success: true, data: incident };
  } catch (error: unknown) {
    console.error("Get incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke hente avvik") };
  }
}

// Opprett nytt avvik (ISO 9001: Rapportere avvik)
export async function createIncident(input: any) {
  try {
    const { user, tenantId } = await getSessionContext();
    const normalizedInput = {
      ...input,
      tenantId,
      reportedBy: user.id,
      occurredAt: new Date(input.occurredAt),
      lostTimeMinutes: parseOptionalNumber(input.lostTimeMinutes),
      lostWorkdays: parseOptionalNumber(input.lostWorkdays),
      medicalAttentionRequired: parseBoolean(input.medicalAttentionRequired),
      isFatal: parseBoolean(input.isFatal) ?? false,
      isLostTimeIncident: parseBoolean(input.isLostTimeIncident) ?? false,
      isRestrictedWork: parseBoolean(input.isRestrictedWork) ?? false,
      responseDeadline: parseOptionalDate(input.responseDeadline),
      customerSatisfaction: parseOptionalNumber(input.customerSatisfaction),
      subcategoryKeys: Array.isArray(input.subcategoryKeys) ? input.subcategoryKeys : [],
      submitterComment: typeof input.submitterComment === "string" ? input.submitterComment : undefined,
      aiSuggestedMeasures: normalizeSuggestedMeasures(input.aiSuggestedMeasures),
      equipmentApprovalId:
        typeof input.equipmentApprovalId === "string" &&
        input.equipmentApprovalId.trim().length > 0 &&
        input.equipmentApprovalId !== "__none__"
          ? input.equipmentApprovalId.trim()
          : undefined,
    };
    const validated = createIncidentSchema.parse(normalizedInput);
    const departmentId = await resolveIncidentDepartmentId(
      tenantId,
      user.id,
      validated.departmentId ?? null,
    );
    await assertTenantScopedRelations({
      tenantId,
      projectId: validated.projectId ?? null,
      assignmentId: validated.assignmentId ?? null,
      departmentId,
      riskReferenceId: validated.riskReferenceId ?? null,
      reportedForUserId: validated.reportedForUserId ?? null,
      equipmentApprovalId: validated.equipmentApprovalId ?? null,
    });

    const avviksnummer = await generateSequenceNumber(
      validated.tenantId,
      "AVVIK",
      new Date(validated.occurredAt).getFullYear()
    );

    const projectReference = normalizeProjectReference(validated.projectReference);
    // Treffer referansen et registrert prosjekt, varsles prosjektlederen for det
    const projectId = await resolveIncidentProjectId({
      tenantId,
      projectId: validated.projectId ?? null,
      projectReference,
    });

    const incident = await prisma.incident.create({
      data: {
        tenantId: validated.tenantId,
        avviksnummer,
        type: validated.type,
        title: validated.title,
        description: validated.description,
        severity: validated.severity ?? null,
        occurredAt: validated.occurredAt,
        reportedBy: user.id,
        reportedForUserId: validated.reportedForUserId ?? null,
        location: sanitizeString(validated.location),
        witnessName: sanitizeString(validated.witnessName),
        immediateAction: sanitizeString(validated.immediateAction),
        injuryType: sanitizeString(validated.injuryType),
        medicalAttentionRequired: validated.medicalAttentionRequired ?? false,
        lostTimeMinutes: validated.lostTimeMinutes,
        riskReferenceId: validated.riskReferenceId ?? null,
        equipmentApprovalId: validated.equipmentApprovalId ?? null,
        customerName: sanitizeString(validated.customerName),
        customerEmail: sanitizeString(validated.customerEmail),
        customerPhone: sanitizeString(validated.customerPhone),
        customerTicketId: sanitizeString(validated.customerTicketId),
        responseDeadline: validated.responseDeadline ?? null,
        customerSatisfaction: validated.customerSatisfaction ?? null,
        departmentId,
        // Prosjektkobling
        projectId,
        assignmentId: validated.assignmentId ?? null,
        projectReference,
        // Underkategorier
        subcategoryKeys: validated.subcategoryKeys?.length
          ? JSON.stringify(validated.subcategoryKeys)
          : null,
        comments: validated.submitterComment?.trim()
          ? {
              create: {
                authorId: user.id,
                body: validated.submitterComment.trim(),
                kind: "SUBMITTER",
              },
            }
          : undefined,
        // RUH-felt (AML § 5-2)
        involvedPersons: sanitizeString(validated.involvedPersons),
        injuryDescription: sanitizeString(validated.injuryDescription),
        suggestedActions: sanitizeString(validated.suggestedActions),
        // HSE-statistikk (TRIR)
        isFatal: validated.isFatal ?? false,
        isLostTimeIncident: validated.isLostTimeIncident ?? false,
        lostWorkdays: validated.lostWorkdays,
        isRestrictedWork: validated.isRestrictedWork ?? false,
        stage: IncidentStage.REPORTED,
      },
    });

    await ensureRuhForIncident(incident.id, tenantId);

    const aiSuggestedMeasures = validated.aiSuggestedMeasures ?? [];
    if (aiSuggestedMeasures.length > 0) {
      const dueAt = new Date();
      dueAt.setDate(dueAt.getDate() + 14);
      await prisma.measure.createMany({
        data: aiSuggestedMeasures.map((title) => ({
          tenantId,
          incidentId: incident.id,
          title,
          description: "AI-foreslått tiltak fra hendelsesanalyse. Bekreft ansvarlig og effekt.",
          dueAt,
          responsibleId: user.id,
          category: "CORRECTIVE",
          followUpFrequency: "ANNUAL",
        })),
      });
    }
    
    // Fire-and-forget: audit + notifikasjoner skal ikke blokkere brukeren
    void (async () => {
      try {
        await prisma.auditLog.create({
          data: {
            tenantId,
            userId: user.id,
            action: "INCIDENT_CREATED",
            resource: `Incident:${incident.id}`,
            metadata: JSON.stringify({
              title: incident.title,
              type: incident.type,
              severity: incident.severity,
            }),
          },
        });
        const visConfig = await getTenantModuleVisibility(tenantId);
        const notifyRoles = getNotifyRolesForModule(visConfig, "incidents", ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"]);
        await dispatchNewIncidentNotifications({
          tenantId,
          reporterId: user.id,
          projectId: incident.projectId,
          departmentId: incident.departmentId,
          fallbackRoles: notifyRoles,
          incidentId: incident.id,
          title: incident.title,
          typeLabel: incident.type,
          subcategoryKeys: incident.subcategoryKeys,
        });
        if (incident.isRestrictedWork || (incident.severity ?? 0) >= 5) {
          const criticalRoles = getNotifyRolesForModule(
            visConfig,
            "incidents",
            copyRolesForNewIncident(incident.type, incident.subcategoryKeys),
          );
          await notifyUsersByRoles(
            tenantId,
            criticalRoles,
            buildCriticalStopWorkNotification(incident),
          );
        }
      } catch (bgError) {
        console.error("Background notification error:", bgError);
      }
    })();

    revalidatePath("/dashboard/incidents");

    // HMS Intelligens-motor: analyser mønstre og oppdater score
    onIncidentCreated(tenantId, incident.id).catch(() => {});

    triggerRealtimeEvent(tenantId, "incident-updated", { id: incident.id });

    return { success: true, data: incident };
  } catch (error: unknown) {
    console.error("Create incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke opprette avvik") };
  }
}

// Oppdater avvik
export async function updateIncident(input: any) {
  try {
    const { user, tenantId } = await getSessionContext();
    const normalizedInput = {
      ...input,
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined,
      lostTimeMinutes: parseOptionalNumber(input.lostTimeMinutes),
      lostWorkdays: parseOptionalNumber(input.lostWorkdays),
      medicalAttentionRequired: parseBoolean(input.medicalAttentionRequired),
      isFatal: parseBoolean(input.isFatal),
      isLostTimeIncident: parseBoolean(input.isLostTimeIncident),
      isRestrictedWork: parseBoolean(input.isRestrictedWork),
      responseDeadline: parseOptionalDate(input.responseDeadline),
      customerSatisfaction: parseOptionalNumber(input.customerSatisfaction),
      subcategoryKeys: Array.isArray(input.subcategoryKeys) ? input.subcategoryKeys : undefined,
    };
    const validated = updateIncidentSchema.parse(normalizedInput);
    await assertTenantScopedRelations({
      tenantId,
      projectId: validated.projectId,
      assignmentId: validated.assignmentId,
      riskReferenceId: validated.riskReferenceId,
    });
    
    const existingIncident = await prisma.incident.findUnique({
      where: { id: validated.id, tenantId },
    });
    
    if (!existingIncident) {
      return { success: false, error: "Avvik ikke funnet" };
    }
    
    const updateData: Record<string, any> = {
      updatedAt: new Date(),
    };

    if (validated.title) updateData.title = validated.title;
    if (validated.description) updateData.description = validated.description;
    if (validated.type) updateData.type = validated.type;
    if (validated.severity !== undefined) updateData.severity = validated.severity;
    if (validated.occurredAt) updateData.occurredAt = validated.occurredAt;
    if (validated.location !== undefined) updateData.location = sanitizeString(validated.location);
    if (validated.witnessName !== undefined) updateData.witnessName = sanitizeString(validated.witnessName);
    if (validated.immediateAction !== undefined) updateData.immediateAction = sanitizeString(validated.immediateAction);
    if (validated.rootCause !== undefined) updateData.rootCause = validated.rootCause;
    if (validated.contributingFactors !== undefined) updateData.contributingFactors = validated.contributingFactors;
    if (validated.injuryType !== undefined) updateData.injuryType = sanitizeString(validated.injuryType);
    if (validated.medicalAttentionRequired !== undefined) updateData.medicalAttentionRequired = validated.medicalAttentionRequired;
    if (validated.lostTimeMinutes !== undefined) updateData.lostTimeMinutes = validated.lostTimeMinutes;
    if (validated.riskReferenceId !== undefined) updateData.riskReferenceId = validated.riskReferenceId ?? null;
    if (validated.measureEffectiveness) updateData.measureEffectiveness = validated.measureEffectiveness;
    if (validated.customerName !== undefined) updateData.customerName = sanitizeString(validated.customerName);
    if (validated.customerEmail !== undefined) updateData.customerEmail = sanitizeString(validated.customerEmail);
    if (validated.customerPhone !== undefined) updateData.customerPhone = sanitizeString(validated.customerPhone);
    if (validated.customerTicketId !== undefined) updateData.customerTicketId = sanitizeString(validated.customerTicketId);
    if (validated.responseDeadline !== undefined) updateData.responseDeadline = validated.responseDeadline ?? null;
    if (validated.customerSatisfaction !== undefined) updateData.customerSatisfaction = validated.customerSatisfaction ?? null;
    if (validated.projectId !== undefined) updateData.projectId = validated.projectId ?? null;
    if (validated.assignmentId !== undefined) updateData.assignmentId = validated.assignmentId ?? null;
    if (validated.projectReference !== undefined) {
      updateData.projectReference = normalizeProjectReference(validated.projectReference);
    }
    if (validated.subcategoryKeys !== undefined) {
      updateData.subcategoryKeys = validated.subcategoryKeys.length
        ? JSON.stringify(validated.subcategoryKeys)
        : null;
    }
    if (validated.treatmentOtherText !== undefined) {
      updateData.treatmentOtherText = sanitizeString(validated.treatmentOtherText);
    }
    if (validated.patientReference !== undefined) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { industry: true, naceCode: true },
      });
      if (!isHealthcareTenant(tenant ?? {})) {
        return { success: false, error: "Pasient-ID brukes bare for helsevirksomheter" };
      }
      const patientReference = normalizePatientReference(validated.patientReference);
      if (patientReference.ok === false) {
        return { success: false, error: patientReference.error };
      }
      updateData.patientReference = patientReference.value;
    }
    if (validated.involvedPersons !== undefined) updateData.involvedPersons = sanitizeString(validated.involvedPersons);
    if (validated.injuryDescription !== undefined) updateData.injuryDescription = sanitizeString(validated.injuryDescription);
    if (validated.suggestedActions !== undefined) updateData.suggestedActions = sanitizeString(validated.suggestedActions);
    if (validated.isFatal !== undefined) updateData.isFatal = validated.isFatal;
    if (validated.isLostTimeIncident !== undefined) updateData.isLostTimeIncident = validated.isLostTimeIncident;
    if (validated.lostWorkdays !== undefined) updateData.lostWorkdays = validated.lostWorkdays;
    if (validated.isRestrictedWork !== undefined) updateData.isRestrictedWork = validated.isRestrictedWork;
    if (validated.source !== undefined) updateData.source = validated.source;
    if (validated.responsibleId !== undefined) updateData.responsibleId = validated.responsibleId ?? null;

    const stageToPersist = resolveIncidentStage(
      existingIncident.stage,
      validated.status,
      validated.stage
    );
    if (stageToPersist !== existingIncident.stage) {
      updateData.stage = stageToPersist;
    }

    if (validated.status) {
      updateData.status = validated.status;
    }

    const incident = await prisma.incident.update({
      where: { id: validated.id, tenantId },
      data: updateData,
    });
    
    const statusChanged = existingIncident.status !== incident.status;
    const becameStopWork = existingIncident.isRestrictedWork !== true && incident.isRestrictedWork === true;

    const substantiveFields = [
      "injuryDescription", "involvedPersons", "rootCause", "contributingFactors",
      "immediateAction", "suggestedActions", "injuryType", "medicalAttentionRequired",
      "isFatal", "isLostTimeIncident", "measureEffectiveness",
    ] as const;
    const substantiveChange = !statusChanged && substantiveFields.some(
      (f) => updateData[f] !== undefined && updateData[f] !== (existingIncident as any)[f],
    );

    void (async () => {
      try {
        await prisma.auditLog.create({
          data: {
            tenantId,
            userId: user.id,
            action: "INCIDENT_UPDATED",
            resource: `Incident:${incident.id}`,
            metadata: JSON.stringify({ title: incident.title }),
          },
        });
        const visConfig = await getTenantModuleVisibility(tenantId);
        if (statusChanged) {
          const notifyRoles = getNotifyRolesForModule(visConfig, "incidents", ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"]);
          await notifyUsersByRoles(tenantId, notifyRoles, {
            type: "INCIDENT_UPDATED",
            title: "Avvik oppdatert",
            message: `${incident.type}: ${incident.title} – Status endret til ${incident.status}`,
            link: `/dashboard/incidents/${incident.id}`,
          });
          await notifyIncidentDepartmentLeaders({
            tenantId,
            departmentId: incident.departmentId,
            notification: {
              type: "INCIDENT_UPDATED",
              title: "Avvik oppdatert",
              message: `${incident.type}: ${incident.title} – Status endret til ${incident.status}`,
              link: `/dashboard/incidents/${incident.id}`,
            },
          });
          await notifyIncidentReporter({
            tenantId,
            incidentId: incident.id,
            reportedBy: incident.reportedBy,
            actorId: user.id,
            title: incident.title,
            typeLabel: incident.type,
            event: "status",
            statusLabel: getIncidentStatusLabel(incident.status),
          });
        }
        if (
          validated.responsibleId !== undefined &&
          (validated.responsibleId ?? null) !== (existingIncident.responsibleId ?? null)
        ) {
          await notifyIncidentReporter({
            tenantId,
            incidentId: incident.id,
            reportedBy: incident.reportedBy,
            actorId: user.id,
            title: incident.title,
            typeLabel: incident.type,
            event: "assigned",
          });
        }
        if (!statusChanged && substantiveChange) {
          const changedLabels: string[] = [];
          if (updateData.injuryDescription !== undefined) changedLabels.push("skadebeskrivelse");
          if (updateData.involvedPersons !== undefined) changedLabels.push("involverte personer");
          if (updateData.rootCause !== undefined) changedLabels.push("årsaksanalyse");
          if (updateData.contributingFactors !== undefined) changedLabels.push("medvirkende faktorer");
          if (updateData.immediateAction !== undefined) changedLabels.push("strakstiltak");
          if (updateData.suggestedActions !== undefined) changedLabels.push("foreslåtte tiltak");
          if (updateData.measureEffectiveness !== undefined) changedLabels.push("tiltakseffektivitet");
          if (updateData.isFatal !== undefined || updateData.isLostTimeIncident !== undefined) changedLabels.push("alvorlighetsgrad");

          const notifyRoles = getNotifyRolesForModule(
            visConfig,
            "incidents",
            copyRolesForNewIncident(incident.type, incident.subcategoryKeys),
          );
          await notifyUsersByRoles(tenantId, notifyRoles, {
            type: "INCIDENT_UPDATED",
            title: "Ny informasjon lagt til i avvik",
            message: `${incident.type}: ${incident.title} – Oppdatert: ${changedLabels.join(", ")}`,
            link: `/dashboard/incidents/${incident.id}`,
          });
        }
        if (becameStopWork || (incident.severity ?? 0) >= 5) {
          const criticalRoles = getNotifyRolesForModule(
            visConfig,
            "incidents",
            copyRolesForNewIncident(incident.type, incident.subcategoryKeys),
          );
          await notifyUsersByRoles(
            tenantId,
            criticalRoles,
            buildCriticalStopWorkNotification(incident),
          );
        }
      } catch (bgError) {
        console.error("Background notification error:", bgError);
      }
    })();

    revalidatePath("/dashboard/incidents");
    revalidatePath(`/dashboard/incidents/${incident.id}`);
    revalidatePath("/ansatt/avvik");
    revalidatePath(`/ansatt/avvik/${incident.id}`);
    triggerRealtimeEvent(tenantId, "incident-updated", { id: incident.id });
    return { success: true, data: incident };
  } catch (error: unknown) {
    console.error("Update incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke oppdatere avvik") };
  }
}

// Utred avvik (ISO 9001: Årsaksanalyse)
export async function investigateIncident(input: any) {
  try {
    const { user, tenantId } = await getSessionContext();
    const validated = investigateIncidentSchema.parse(input);
    
    const incident = await prisma.incident.update({
      where: { id: validated.id, tenantId },
      data: {
        rootCause: validated.rootCause,
        contributingFactors: validated.contributingFactors,
        investigatedBy: user.id,
        investigatedAt: new Date(),
        status: "INVESTIGATING",
        stage: IncidentStage.ROOT_CAUSE,
        relatedRoutineId: validated.relatedRoutineId ?? undefined,
        updatedAt: new Date(),
      },
    });
    
    void (async () => {
      try {
        await prisma.auditLog.create({
          data: {
            tenantId,
            userId: user.id,
            action: "INCIDENT_INVESTIGATED",
            resource: `Incident:${incident.id}`,
            metadata: JSON.stringify({
              title: incident.title,
              rootCause: validated.rootCause,
            }),
          },
        });

        const visConfig = await getTenantModuleVisibility(tenantId);
        const notifyRoles = getNotifyRolesForModule(visConfig, "incidents", ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"]);
        await notifyUsersByRoles(tenantId, notifyRoles, {
          type: "INCIDENT_UPDATED",
          title: "Årsaksanalyse fullført",
          message: `${incident.type}: ${incident.title} – Årsaksanalyse er gjennomført av ${user.name ?? "ukjent"}`,
            link: `/dashboard/incidents/${incident.id}`,
          });
        await notifyIncidentDepartmentLeaders({
          tenantId,
          departmentId: incident.departmentId,
          notification: {
            type: "INCIDENT_UPDATED",
            title: "Årsaksanalyse fullført",
            message: `${incident.type}: ${incident.title} – Årsaksanalyse er gjennomført av ${user.name ?? "ukjent"}`,
            link: `/dashboard/incidents/${incident.id}`,
          },
        });
        await notifyIncidentReporter({
          tenantId,
          incidentId: incident.id,
          reportedBy: incident.reportedBy,
          actorId: user.id,
          title: incident.title,
          typeLabel: incident.type,
          event: "status",
          statusLabel: getIncidentStatusLabel(incident.status),
        });
      } catch (bgError) {
        console.error("Background notification error:", bgError);
      }
    })();

    revalidatePath("/dashboard/incidents");
    revalidatePath(`/dashboard/incidents/${incident.id}`);
    revalidatePath("/ansatt/avvik");
    revalidatePath(`/ansatt/avvik/${incident.id}`);
    triggerRealtimeEvent(tenantId, "incident-updated", { id: incident.id });

    // AI-feedback-logging: sammenlign AI-forslaget (hvis brukt) med det som faktisk ble lagret.
    // Ren bakgrunnslogging - grunnlag for evt. finjustering senere, ingen endring i brukerflyten.
    if (validated.aiSuggestedRootCause) {
      void logAiFeedback({
        tenantId,
        feature: "incident_root_cause",
        aiSuggestion: validated.aiSuggestedRootCause,
        userFinalValue: validated.rootCause,
      });
    }

    // Regelbasert (ikke-AI) håndbok-forslag - IK-HMS § 5: systematisk oppfølging av avvik.
    // Mennesket vurderer alltid forslaget selv; ingen dokument endres automatisk.
    const suggestions = suggestHandbookUpdates({
      type: incident.type,
      title: incident.title,
      rootCause: validated.rootCause,
      description: incident.description,
    });

    let handbookSuggestions: Array<{
      code: string;
      documentKind: string;
      message: string;
      documents: Array<{ id: string; title: string }>;
    }> = [];

    if (suggestions.length > 0) {
      const documentKinds = [...new Set(suggestions.map((s) => s.documentKind))];
      const matchingDocuments = await prisma.document.findMany({
        where: { tenantId, kind: { in: documentKinds }, status: "APPROVED" },
        select: { id: true, title: true, kind: true },
        orderBy: { updatedAt: "desc" },
        take: 20,
      });

      handbookSuggestions = suggestions.map((suggestion) => ({
        ...suggestion,
        documents: matchingDocuments
          .filter((doc) => doc.kind === suggestion.documentKind)
          .slice(0, 3)
          .map((doc) => ({ id: doc.id, title: doc.title })),
      }));
    }

    return { success: true, data: incident, handbookSuggestions };
  } catch (error: unknown) {
    console.error("Investigate incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke utrede avvik") };
  }
}

// Lukk avvik (ISO 9001: Evaluere effektivitet)
export async function closeIncident(input: any) {
  try {
    const { user, tenantId } = await getSessionContext();
    const validated = closeIncidentSchema.parse(input);

    const existing = await prisma.incident.findFirst({
      where: { id: validated.id, tenantId },
      select: { id: true, status: true, rootCause: true },
    });

    if (!existing) {
      return { success: false, error: "Avviket ble ikke funnet" };
    }

    const measures = await prisma.measure.findMany({
      where: { incidentId: validated.id, tenantId },
      select: { status: true },
    });

    const blockers = getIncidentCloseBlockers({
      status: existing.status,
      rootCause: existing.rootCause,
      measures,
    });

    if (blockers.length > 0) {
      return { success: false, error: blockers[0] };
    }
    
    const incident = await prisma.incident.update({
      where: { id: validated.id, tenantId },
      data: {
        status: "CLOSED",
        closedBy: user.id,
        closedAt: new Date(),
        effectivenessReview: validated.effectivenessReview,
        lessonsLearned: validated.lessonsLearned,
        measureEffectiveness: validated.measureEffectiveness,
        relatedRoutineId: validated.relatedRoutineId ?? undefined,
        stage: IncidentStage.VERIFIED,
        updatedAt: new Date(),
      },
    });
    
    void (async () => {
      try {
        await prisma.auditLog.create({
          data: {
            tenantId,
            userId: user.id,
            action: "INCIDENT_CLOSED",
            resource: `Incident:${incident.id}`,
            metadata: JSON.stringify({
              title: incident.title,
              effectivenessReview: validated.effectivenessReview,
            }),
          },
        });
        const visConfig = await getTenantModuleVisibility(tenantId);
        const notifyRoles = getNotifyRolesForModule(visConfig, "incidents", ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"]);
        await notifyUsersByRoles(tenantId, notifyRoles, {
          type: "INCIDENT_CLOSED",
          title: "Avvik lukket",
          message: `${incident.type}: ${incident.title} er nå lukket`,
            link: `/dashboard/incidents/${incident.id}`,
          });
        await notifyIncidentDepartmentLeaders({
          tenantId,
          departmentId: incident.departmentId,
          notification: {
            type: "INCIDENT_CLOSED",
            title: "Avvik lukket",
            message: `${incident.type}: ${incident.title} er nå lukket`,
            link: `/dashboard/incidents/${incident.id}`,
          },
        });
        await notifyIncidentReporter({
          tenantId,
          incidentId: incident.id,
          reportedBy: incident.reportedBy,
          actorId: user.id,
          title: incident.title,
          typeLabel: incident.type,
          event: "closed",
        });
      } catch (bgError) {
        console.error("Background notification error:", bgError);
      }
    })();

    await syncInspectionFindingsForIncident(incident.id, "CLOSED");

    revalidatePath("/dashboard/incidents");
    revalidatePath(`/dashboard/incidents/${incident.id}`);
    revalidatePath("/ansatt/avvik");
    revalidatePath(`/ansatt/avvik/${incident.id}`);

    // HMS Intelligens-motor: oppdater score etter lukking
    onIncidentClosed(tenantId, incident.id).catch(() => {});

    triggerRealtimeEvent(tenantId, "incident-updated", { id: incident.id });

    return { success: true, data: incident };
  } catch (error: unknown) {
    console.error("Close incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke lukke avvik") };
  }
}

export async function reopenIncident(id: string) {
  try {
    const auth = await getAuthContext();
    if (!auth?.permissions.canCloseIncidents) {
      return { success: false, error: "Du kan ikke gjenåpne avvik" };
    }

    const existing = await prisma.incident.findFirst({
      where: { id, tenantId: auth.tenantId },
      select: {
        id: true,
        status: true,
        rootCause: true,
        title: true,
        type: true,
        reportedBy: true,
        effectivenessReview: true,
      },
    });

    if (!existing) {
      return { success: false, error: "Avviket ble ikke funnet" };
    }
    if (existing.status !== "CLOSED") {
      return { success: false, error: "Bare lukkede avvik kan gjenåpnes" };
    }

    const next = reopenedIncidentState(existing.rootCause);
    const incident = await prisma.incident.update({
      where: { id, tenantId: auth.tenantId },
      data: {
        status: next.status,
        stage: next.stage,
        closedBy: null,
        closedAt: null,
        updatedAt: new Date(),
      },
    });

    void (async () => {
      try {
        await prisma.auditLog.create({
          data: {
            tenantId: auth.tenantId,
            userId: auth.userId,
            action: "INCIDENT_REOPENED",
            resource: `Incident:${incident.id}`,
            metadata: JSON.stringify({
              title: incident.title,
              previousEffectivenessReview: existing.effectivenessReview,
            }),
          },
        });
        await notifyIncidentReporter({
          tenantId: auth.tenantId,
          incidentId: incident.id,
          reportedBy: incident.reportedBy,
          actorId: auth.userId,
          title: incident.title,
          typeLabel: incident.type,
          event: "status",
          statusLabel: "under behandling",
        });
      } catch (bgError) {
        console.error("Background notification error:", bgError);
      }
    })();

    await syncInspectionFindingsForIncident(incident.id, "OPEN");

    revalidatePath("/dashboard/incidents");
    revalidatePath(`/dashboard/incidents/${incident.id}`);
    revalidatePath("/ansatt/avvik");
    revalidatePath(`/ansatt/avvik/${incident.id}`);
    triggerRealtimeEvent(auth.tenantId, "incident-updated", { id: incident.id });

    return { success: true, data: incident };
  } catch (error: unknown) {
    console.error("Reopen incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke gjenåpne avvik") };
  }
}

// Opprett avvik via filopplasting (eksternt/internt – minimalt skjema)
export async function createUploadedIncident(formData: FormData) {
  try {
    const { user, tenantId } = await getSessionContext();

    const title = (formData.get("title") as string | null)?.trim() ?? "";
    const source = (formData.get("source") as string | null)?.trim() ?? "EXTERNAL";
    const file = formData.get("file") as File | null;

    if (!title || title.length < 3) {
      return { success: false, error: "Tittel må være minst 3 tegn." };
    }
    if (source !== "INTERNAL" && source !== "EXTERNAL") {
      return { success: false, error: "Ugyldig kilde. Må være INTERNAL eller EXTERNAL." };
    }

    const avviksnummer = await generateSequenceNumber(
      tenantId,
      "AVVIK",
      new Date().getFullYear()
    );

    const departmentId = await resolveIncidentDepartmentId(tenantId, user.id, null);
    const incident = await prisma.incident.create({
      data: {
        tenantId,
        avviksnummer,
        type: "AVVIK",
        title,
        description: source === "EXTERNAL"
          ? "Eksternt avvik – se vedlagt fil for detaljer."
          : "Avvik opprettet via filopplasting.",
        // Ikke vurdert – leder setter alvorlighetsgrad ved behandling
        severity: null,
        occurredAt: new Date(),
        reportedBy: user.id,
        status: "OPEN",
        stage: IncidentStage.REPORTED,
        source,
        departmentId,
      },
    });

    if (file && file.size > 0) {
      const { getStorage, generateFileKey } = await import("@/lib/storage");
      const storage = getStorage();
      const fileKey = generateFileKey(tenantId, "incidents", file.name);
      await storage.upload(fileKey, file);
      await prisma.attachment.create({
        data: {
          tenantId,
          incidentId: incident.id,
          fileKey,
          name: file.name,
          mime: file.type || "application/octet-stream",
          size: file.size,
        },
      });
    }

    void (async () => {
      try {
        await prisma.auditLog.create({
          data: {
            tenantId,
            userId: user.id,
            action: "INCIDENT_CREATED",
            resource: `Incident:${incident.id}`,
            metadata: JSON.stringify({
              title: incident.title,
              source,
              uploadedFile: file?.name ?? null,
            }),
          },
        });
        const visConfig = await getTenantModuleVisibility(tenantId);
        const notifyRoles = getNotifyRolesForModule(visConfig, "incidents", ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"]);
        await notifyUsersByRoles(tenantId, notifyRoles, {
          type: "NEW_INCIDENT",
          title: "Nytt avvik registrert",
          message: `${source === "EXTERNAL" ? "Eksternt" : "Internt"} avvik: ${incident.title}`,
            link: `/dashboard/incidents/${incident.id}`,
          });
        await notifyIncidentDepartmentLeaders({
          tenantId,
          departmentId: incident.departmentId,
          notification: {
            type: "NEW_INCIDENT",
            title: "Nytt avvik registrert",
            message: `${source === "EXTERNAL" ? "Eksternt" : "Internt"} avvik: ${incident.title}`,
            link: `/dashboard/incidents/${incident.id}`,
          },
        });
      } catch (bgError) {
        console.error("Background notification error:", bgError);
      }
    })();

    revalidatePath("/dashboard/incidents");
    triggerRealtimeEvent(tenantId, "incident-updated", { id: incident.id });
    return { success: true, data: incident };
  } catch (error: unknown) {
    console.error("Create uploaded incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke opprette avvik") };
  }
}

// Slett avvik
export async function deleteIncident(id: string) {
  try {
    const { user, tenantId } = await getSessionContext();
    
    const incident = await prisma.incident.findUnique({
      where: { id, tenantId },
    });
    
    if (!incident) {
      return { success: false, error: "Avvik ikke funnet" };
    }
    
    // Slett tilknyttede vedlegg fra storage
    const attachments = await prisma.attachment.findMany({
      where: { incidentId: id, tenantId },
    });
    
    const storage = await import("@/lib/storage").then(m => m.getStorage());
    for (const attachment of attachments) {
      await storage.delete(attachment.fileKey);
    }
    
    await prisma.incident.delete({
      where: { id, tenantId },
    });
    
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId: user.id,
        action: "INCIDENT_DELETED",
        resource: `Incident:${id}`,
        metadata: JSON.stringify({ title: incident.title }),
      },
    });
    
    revalidatePath("/dashboard/incidents");
    triggerRealtimeEvent(tenantId, "incident-updated");
    return { success: true };
  } catch (error: unknown) {
    console.error("Delete incident error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke slette avvik") };
  }
}

// Få statistikk over avvik
export async function getIncidentStats(_tenantId: string) {
  try {
    const { tenantId } = await getSessionContext();
    
    const incidents = await prisma.incident.findMany({
      where: { tenantId },
    });
    
    const stats = {
      total: incidents.length,
      open: incidents.filter(i => i.status === "OPEN").length,
      investigating: incidents.filter(i => i.status === "INVESTIGATING").length,
      actionTaken: incidents.filter(i => i.status === "ACTION_TAKEN").length,
      closed: incidents.filter(i => i.status === "CLOSED").length,
      byType: {
        avvik: incidents.filter(i => i.type === "AVVIK").length,
        nesten: incidents.filter(i => i.type === "NESTEN").length,
        skade: incidents.filter(i => i.type === "SKADE").length,
        miljo: incidents.filter(i => i.type === "MILJO").length,
        kvalitet: incidents.filter(i => i.type === "KVALITET").length,
      },
      bySeverity: {
        critical: incidents.filter(i => (i.severity ?? 0) >= 5).length,
        high: incidents.filter(i => i.severity === 4).length,
        medium: incidents.filter(i => i.severity === 3).length,
        low: incidents.filter(i => i.severity !== null && i.severity <= 2).length,
        notAssessed: incidents.filter(i => i.severity === null).length,
      },
    };
    
    return { success: true, data: stats };
  } catch (error: unknown) {
    console.error("Get incident stats error:", error);
    return { success: false, error: formatActionError(error, "Kunne ikke hente statistikk") };
  }
}

