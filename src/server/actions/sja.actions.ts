"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { generateSequenceNumber } from "@/lib/sequence";
import { getRequiredTenantContext } from "@/lib/tenant-context";
import { getAuthContext } from "@/lib/server-authorization";
import {
  createSjaSchema,
  updateSjaSchema,
  correctSjaSchema,
  createSjaTemplateSchema,
  updateSjaTemplateSchema,
} from "@/features/sja/schemas/sja.schema";
import { Prisma, RoutineStatus, SjaStatus, SjaConclusion, SjaParticipantCompetenceStatus } from "@prisma/client";
import { AuditLog } from "@/lib/audit-log";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import {
  evaluateFseCompetence,
  getRequiredCourseKeys,
} from "@/features/sja/lib/sja-fse";
import { createSjaRiskSnapshot } from "@/features/sja/lib/sja-risk-source";
import { canCorrectSubmittedSja, submittedSjaState } from "@/features/sja/lib/sja-submission";
import {
  allSjaParticipantsSigned,
  formatSjaParticipantNames,
  isPngSignatureDataUrl,
  unsignedSjaParticipantsMessage,
} from "@/features/sja/lib/sja-signatures";
import { createNotification } from "@/server/actions/notification.actions";
import { roleMatchFilter } from "@/lib/extra-roles";
import { getNotifyRolesForModule, parseModuleVisibilityConfig } from "@/lib/module-visibility";
import { ZodError } from "zod";

function formatActionError(error: unknown, fallback: string): string {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => issue.message).join(". ");
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

async function getSessionContext() {
  const context = await getRequiredTenantContext();
  const auth = await getAuthContext();
  if (!auth) throw new Error("Ikke autentisert");

  const user = await prisma.user.findUnique({
    where: { id: context.userId },
    include: { tenants: true },
  });

  if (!user || user.tenants.length === 0) {
    throw new Error("User not associated with a tenant");
  }

  return { user, tenantId: context.tenantId, auth };
}

function parseStringArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

interface LinkedHazardInput {
  linkedRiskId?: string | null;
}

async function validateSjaRiskSources(
  tenantId: string,
  sourceRiskAssessmentId: string | null | undefined,
  hazards: LinkedHazardInput[],
) {
  const linkedRiskIds = Array.from(
    new Set(
      hazards
        .map((hazard) => hazard.linkedRiskId)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  if (sourceRiskAssessmentId) {
    const sourceAssessment = await prisma.riskAssessment.findFirst({
      where: { id: sourceRiskAssessmentId, tenantId },
      select: { id: true },
    });
    if (!sourceAssessment) {
      throw new Error("Valgt risikovurdering finnes ikke i bedriften");
    }
    if (linkedRiskIds.length === 0) {
      throw new Error("Velg minst ett risikopunkt fra risikovurderingen");
    }
  }

  if (linkedRiskIds.length === 0) {
    return new Map<string, Prisma.InputJsonValue>();
  }

  const risks = await prisma.risk.findMany({
    where: { id: { in: linkedRiskIds }, tenantId },
    select: {
      id: true,
      riskAssessmentId: true,
      title: true,
      context: true,
      description: true,
      riskStatement: true,
      likelihood: true,
      consequence: true,
      score: true,
      existingControls: true,
      measures: { select: { title: true, status: true } },
    },
  });
  if (risks.length !== linkedRiskIds.length) {
    throw new Error("Ett eller flere risikopunkter finnes ikke i bedriften");
  }
  if (
    sourceRiskAssessmentId &&
    risks.some((risk) => risk.riskAssessmentId !== sourceRiskAssessmentId)
  ) {
    throw new Error("Alle valgte risikopunkter må tilhøre valgt risikovurdering");
  }

  const capturedAt = new Date();
  return new Map(
    risks.map((risk) => [
      risk.id,
      createSjaRiskSnapshot(risk, capturedAt) as unknown as Prisma.InputJsonValue,
    ]),
  );
}

async function buildParticipantRecords(
  tenantId: string,
  electricalWorkType: Parameters<typeof getRequiredCourseKeys>[0],
  participantRecords: Array<{
    userId?: string | null;
    name: string;
    isExternal: boolean;
    competenceConfirmed: boolean;
    signatureData?: string | null;
  }>,
  templateCourseKeys: string[],
) {
  const requiredCourseKeys = Array.from(
    new Set([...getRequiredCourseKeys(electricalWorkType), ...templateCourseKeys]),
  );
  const internalUserIds = participantRecords
    .filter((participant) => !participant.isExternal && participant.userId)
    .map((participant) => participant.userId as string);

  const [memberships, training] = await Promise.all([
    prisma.userTenant.findMany({
      where: { tenantId, userId: { in: internalUserIds } },
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.training.findMany({
      where: {
        tenantId,
        userId: { in: internalUserIds },
        courseKey: { in: requiredCourseKeys },
      },
      select: { userId: true, courseKey: true, completedAt: true, validUntil: true },
    }),
  ]);
  const membershipByUserId = new Map(memberships.map((membership) => [membership.userId, membership]));

  return participantRecords.map((participant) => {
    if (participant.isExternal) {
      if (requiredCourseKeys.length > 0 && !participant.competenceConfirmed) {
        throw new Error(`Kompetansen til ekstern deltaker ${participant.name} må bekreftes`);
      }
      const signatureData =
        participant.signatureData && isPngSignatureDataUrl(participant.signatureData)
          ? participant.signatureData
          : null;
      return {
        userId: null,
        name: participant.name,
        isExternal: true,
        competenceStatus:
          requiredCourseKeys.length > 0 ? "MANUALLY_CONFIRMED" as const : "NOT_REQUIRED" as const,
        competenceSnapshot: JSON.stringify({ requiredCourseKeys, manuallyConfirmed: true }),
        signatureData,
      };
    }

    if (!participant.userId) {
      throw new Error(`Intern deltaker ${participant.name} mangler bruker`);
    }
    const membership = membershipByUserId.get(participant.userId);
    if (!membership) {
      throw new Error("En valgt deltaker tilhører ikke bedriften");
    }

    const evaluation = evaluateFseCompetence(
      requiredCourseKeys,
      training.filter((record) => record.userId === participant.userId),
    );
    if (evaluation.status === "MISSING" || evaluation.status === "EXPIRED") {
      const problemKeys = [...evaluation.missingCourseKeys, ...evaluation.expiredCourseKeys];
      throw new Error(
        `${membership.displayName || membership.user.name || membership.user.email} mangler gyldig kompetanse: ${problemKeys.join(", ")}`,
      );
    }

    return {
      userId: participant.userId,
      name: membership.displayName || membership.user.name || membership.user.email,
      isExternal: false,
      competenceStatus: evaluation.status,
      competenceSnapshot: JSON.stringify({ requiredCourseKeys, ...evaluation }),
      signatureData: null as string | null,
    };
  });
}

async function resetSjaSignatures(analysisId: string) {
  await prisma.sjaParticipant.updateMany({
    where: { sjaAnalysisId: analysisId },
    data: {
      acknowledgedAt: null,
      acknowledgedVersion: null,
      signatureData: null,
      signedAt: null,
    },
  });
}

async function notifySjaSignatureRequests(input: {
  tenantId: string;
  actorId: string;
  analysisId: string;
  title: string;
  sjaNummer: string | null;
  participantUserIds: string[];
}) {
  const recipients = input.participantUserIds.filter((userId) => userId !== input.actorId);
  if (recipients.length === 0) return;
  const label = input.sjaNummer ? `${input.sjaNummer} ${input.title}` : input.title;
  await Promise.all(
    recipients.map((userId) =>
      createNotification({
        tenantId: input.tenantId,
        userId,
        type: "SJA_SIGNATURE_REQUESTED",
        title: "SJA venter på din godkjenning",
        message: `${label} må godkjennes i profilen din før den kan sendes inn.`,
        link: `/ansatt/profil`,
      }),
    ),
  );
}

async function syncSjaParticipants(input: {
  analysisId: string;
  contentVersion: Date;
  creatorId: string;
  records: Array<{
    userId: string | null;
    name: string;
    isExternal: boolean;
    competenceStatus: SjaParticipantCompetenceStatus;
    competenceSnapshot: string;
    signatureData: string | null;
  }>;
}) {
  const existing = await prisma.sjaParticipant.findMany({
    where: { sjaAnalysisId: input.analysisId },
  });
  const now = new Date();
  const keepIds = new Set<string>();

  for (const record of input.records) {
    const match = existing.find((participant) =>
      record.isExternal
        ? participant.isExternal &&
          participant.name.trim().toLocaleLowerCase("nb-NO") ===
            record.name.trim().toLocaleLowerCase("nb-NO")
        : participant.userId === record.userId,
    );
    const creatorAck = !record.isExternal && record.userId === input.creatorId;
    const preservedInternalAck =
      match &&
      !record.isExternal &&
      match.acknowledgedAt &&
      match.acknowledgedVersion?.getTime() === input.contentVersion.getTime();
    const incomingExternalSignature = record.isExternal ? record.signatureData : null;
    const preservedExternalSignature =
      match &&
      record.isExternal &&
      match.signatureData &&
      match.signedAt &&
      match.acknowledgedVersion?.getTime() === input.contentVersion.getTime()
        ? match.signatureData
        : null;
    const signatureData = incomingExternalSignature || preservedExternalSignature;
    const signedAt = signatureData ? match?.signedAt ?? now : null;
    const acknowledgedAt = record.isExternal
      ? signedAt
      : creatorAck || preservedInternalAck
        ? match?.acknowledgedAt ?? now
        : null;
    const acknowledgedVersion = acknowledgedAt ? input.contentVersion : null;

    if (match) {
      keepIds.add(match.id);
      await prisma.sjaParticipant.update({
        where: { id: match.id },
        data: {
          userId: record.userId,
          name: record.name,
          isExternal: record.isExternal,
          competenceStatus: record.competenceStatus,
          competenceSnapshot: record.competenceSnapshot,
          signatureData,
          signedAt,
          acknowledgedAt,
          acknowledgedVersion,
        },
      });
      continue;
    }

    const created = await prisma.sjaParticipant.create({
      data: {
        sjaAnalysisId: input.analysisId,
        userId: record.userId,
        name: record.name,
        isExternal: record.isExternal,
        competenceStatus: record.competenceStatus,
        competenceSnapshot: record.competenceSnapshot,
        signatureData,
        signedAt,
        acknowledgedAt,
        acknowledgedVersion,
      },
    });
    keepIds.add(created.id);
  }

  const removeIds = existing.filter((participant) => !keepIds.has(participant.id)).map((participant) => participant.id);
  if (removeIds.length > 0) {
    await prisma.sjaParticipant.deleteMany({ where: { id: { in: removeIds } } });
  }
}

export async function getSjaAnalyses(_tenantId: string) {
  try {
    const auth = await getAuthContext();
    if (!auth) throw new Error("Ikke autentisert");

    const canReadAll = auth.permissions.canReadSja;
    const canReadOwn = auth.permissions.canReadOwnSja;

    if (!canReadAll && !canReadOwn) {
      throw new Error("Ikke autorisert til å se SJA-analyser");
    }

    const { tenantId, userId } = auth;
    const ownerFilter = canReadAll
      ? {}
      : {
          OR: [
            { createdById: userId },
            { participantRecords: { some: { userId } } },
          ],
        };

    const analyses = await prisma.sjaAnalysis.findMany({
      where: { tenantId, ...ownerFilter },
      include: {
        hazards: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: [{ plannedDate: "desc" }],
    });

    return { success: true, data: analyses, ownOnly: !canReadAll };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke hente SJA-analyser" };
  }
}

export async function getSjaAnalysis(id: string) {
  try {
    const auth = await getAuthContext();
    if (!auth) throw new Error("Ikke autentisert");

    const canReadAll = auth.permissions.canReadSja;
    const canReadOwn = auth.permissions.canReadOwnSja;

    if (!canReadAll && !canReadOwn) {
      throw new Error("Ikke autorisert til å se SJA-analyser");
    }

    const { tenantId, userId } = auth;
    const ownerFilter = canReadAll
      ? {}
      : {
          OR: [
            { createdById: userId },
            { participantRecords: { some: { userId } } },
          ],
        };

    const analysis = await prisma.sjaAnalysis.findFirst({
      where: { id, tenantId, ...ownerFilter },
      include: {
        hazards: {
          orderBy: { sortOrder: "asc" },
          include: {
            linkedRisk: { select: { id: true, title: true, score: true } },
          },
        },
      },
    });

    if (!analysis) {
      return { success: false, error: "SJA ikke funnet" };
    }

    return { success: true, data: analysis };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke hente SJA" };
  }
}

export async function createSjaAnalysis(input: any) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canCreateSja) {
      throw new Error("Ikke autorisert til å opprette SJA");
    }

    const rawLinkedRoutineIds: unknown[] = Array.isArray(input.linkedRoutineIds)
      ? input.linkedRoutineIds
      : [];
    const linkedRoutineIds = Array.from(
      new Set<string>(
        rawLinkedRoutineIds.filter(
          (id: unknown): id is string => typeof id === "string" && id.trim().length > 5,
        ),
      ),
    ).slice(0, 20);

    let additionalConditions =
      typeof input.additionalConditions === "string" ? input.additionalConditions.trim() : "";

    if (linkedRoutineIds.length > 0) {
      const routines = await prisma.routine.findMany({
        where: {
          tenantId,
          id: { in: linkedRoutineIds },
          status: { in: [RoutineStatus.ACTIVE, RoutineStatus.NEEDS_REVIEW] },
        },
        select: { title: true },
        take: 20,
      });
      if (
        routines.length > 0 &&
        !additionalConditions.includes("Knyttede rutiner (lest før jobb)")
      ) {
        const block = `Knyttede rutiner (lest før jobb):\n${routines
          .map((routine) => `- ${routine.title}`)
          .join("\n")}`;
        additionalConditions = [block, additionalConditions]
          .filter((part) => part.length > 0)
          .join("\n\n");
      }
    }

    const sanitizedHazards = (input.hazards ?? []).map((h: any, i: number) => ({
      activity: String(h.activity ?? "").trim(),
      hazard: String(h.hazard ?? "").trim(),
      consequence: h.consequence ? String(h.consequence).trim() : undefined,
      probability: Number(h.probability) || 1,
      severity: Number(h.severity) || 1,
      measures: String(h.measures ?? "").trim(),
      responsibleName: h.responsibleName ? String(h.responsibleName).trim() : undefined,
      sortOrder: i,
      linkedRiskId: (h.linkedRiskId && typeof h.linkedRiskId === "string" && h.linkedRiskId.length > 5)
        ? h.linkedRiskId
        : undefined,
    }));
    const requestedTemplateId =
      typeof input.templateId === "string" && input.templateId.length > 5
        ? input.templateId
        : undefined;
    const sourceTemplate = requestedTemplateId
      ? await prisma.sjaTemplate.findFirst({
          where: { id: requestedTemplateId, tenantId, isActive: true },
          include: { hazards: { orderBy: { sortOrder: "asc" } } },
        })
      : null;
    if (requestedTemplateId && !sourceTemplate) {
      return { success: false, error: "Valgt SJA-mal finnes ikke lenger" };
    }

    const normalizedInput = {
      ...input,
      tenantId,
      templateId: requestedTemplateId,
      templateName: sourceTemplate?.name ?? input.templateName,
      electricalWorkType:
        sourceTemplate?.electricalWorkType ?? input.electricalWorkType ?? "NOT_APPLICABLE",
      requiresSecondPerson:
        Boolean(sourceTemplate?.requiresSecondPerson) || Boolean(input.requiresSecondPerson),
      plannedDate: new Date(input.plannedDate),
      additionalConditions: additionalConditions.length > 0 ? additionalConditions : undefined,
      hazards: sanitizedHazards,
    };

    const parseResult = createSjaSchema.safeParse(normalizedInput);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      const fieldPath = firstIssue?.path?.join(" → ") || "ukjent felt";
      return {
        success: false,
        error: `Valideringsfeil i "${fieldPath}": ${firstIssue?.message || "Ugyldig verdi"}`,
      };
    }
    const validated = parseResult.data;
    const riskSnapshots = await validateSjaRiskSources(
      tenantId,
      validated.sourceRiskAssessmentId,
      validated.hazards,
    );
    const storedAdditionalConditions = validated.aiGenerated
      ? [
          "AI-generert utkast: Kontrollert og bearbeidet av ansvarlig bruker før innsending. AI har ikke verifisert arbeidssted, barrierer, kompetanse eller gjennomførte tiltak.",
          validated.additionalConditions,
        ]
          .filter(Boolean)
          .join("\n\n")
      : validated.additionalConditions;

    const templateCourseKeys = parseStringArray(sourceTemplate?.requiredCourseKeys);
    const participantRecords = await buildParticipantRecords(
      tenantId,
      validated.electricalWorkType,
      validated.participantRecords,
      templateCourseKeys,
    );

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

    if (validated.assignmentId) {
      const assignment = await prisma.assignment.findFirst({
        where: { id: validated.assignmentId, tenantId },
        select: { id: true },
      });
      if (!assignment) {
        return { success: false, error: "Oppdrag ikke funnet for valgt tenant" };
      }
    }

    const tenantSettings = await prisma.tenant.findUnique({
      where: { id: validated.tenantId },
      select: { sjaApprovalRequired: true, moduleVisibilityConfig: true },
    });
    const approvalRequired = tenantSettings?.sjaApprovalRequired ?? false;
    const participantNames = formatSjaParticipantNames(participantRecords);
    const hazardCreate = validated.hazards.map((h, i) => ({
      sortOrder: i,
      activity: h.activity,
      hazard: h.hazard,
      consequence: h.consequence ?? null,
      probability: h.probability,
      severity: h.severity,
      riskLevel: h.probability * h.severity,
      measures: h.measures,
      responsibleName: h.responsibleName ?? null,
      linkedRiskId: h.linkedRiskId ?? null,
      riskSnapshot: h.linkedRiskId
        ? riskSnapshots.get(h.linkedRiskId) ?? Prisma.JsonNull
        : Prisma.JsonNull,
    }));

    const existingDraft = validated.draftId
      ? await prisma.sjaAnalysis.findFirst({
          where: { id: validated.draftId, tenantId, status: SjaStatus.DRAFT, submittedAt: null },
          include: {
            hazards: { orderBy: { sortOrder: "asc" } },
            participantRecords: true,
          },
        })
      : null;
    if (validated.draftId && !existingDraft) {
      return { success: false, error: "SJA-utkast ikke funnet" };
    }
    if (
      existingDraft &&
      existingDraft.createdById !== user.id &&
      !auth.permissions.canApproveSja
    ) {
      return { success: false, error: "Du kan bare oppdatere egne SJA-utkast" };
    }

    const contentChanged = existingDraft
      ? existingDraft.title !== validated.title ||
        (existingDraft.description ?? null) !== (validated.description ?? null) ||
        existingDraft.workLocation !== validated.workLocation ||
        existingDraft.plannedDate.getTime() !== new Date(validated.plannedDate).getTime() ||
        (existingDraft.additionalConditions ?? null) !== (storedAdditionalConditions ?? null) ||
        (existingDraft.weatherConditions ?? null) !== (validated.weatherConditions ?? null) ||
        existingDraft.hazards.length !== validated.hazards.length ||
        existingDraft.hazards.some((hazard, index) => {
          const next = validated.hazards[index];
          return (
            !next ||
            hazard.activity !== next.activity ||
            hazard.hazard !== next.hazard ||
            hazard.measures !== next.measures
          );
        }) ||
        formatSjaParticipantNames(existingDraft.participantRecords) !== participantNames
      : true;
    const contentVersion = existingDraft && !contentChanged
      ? existingDraft.contentVersion
      : new Date();

    const analysis = existingDraft
      ? await prisma.sjaAnalysis.update({
          where: { id: existingDraft.id, tenantId },
          data: {
            title: validated.title,
            description: validated.description ?? null,
            workLocation: validated.workLocation,
            plannedDate: validated.plannedDate,
            responsibleName: validated.responsibleName,
            participants: participantNames,
            additionalConditions: storedAdditionalConditions ?? null,
            weatherConditions: validated.weatherConditions ?? null,
            templateId: validated.templateId ?? existingDraft.templateId,
            templateName: validated.templateName ?? existingDraft.templateName,
            sourceRiskAssessmentId: validated.sourceRiskAssessmentId ?? null,
            electricalWorkType: validated.electricalWorkType,
            workMethod: validated.workMethod ?? null,
            requiredEquipment: validated.requiredEquipment ?? null,
            requiredPpe: validated.requiredPpe ?? null,
            personnelRequirements: validated.personnelRequirements ?? null,
            safetyConditions: validated.safetyConditions ?? null,
            fseChecklist: JSON.stringify(validated.fseChecklist),
            requiresSecondPerson: validated.requiresSecondPerson,
            secondPersonException: validated.secondPersonException ?? null,
            projectId: validated.projectId ?? null,
            assignmentId: validated.assignmentId ?? existingDraft.assignmentId,
            contentVersion,
          },
        })
      : await prisma.sjaAnalysis.create({
          data: {
            tenantId: validated.tenantId,
            sjaNummer: await generateSequenceNumber(
              validated.tenantId,
              "SJA",
              new Date(validated.plannedDate).getFullYear(),
            ),
            title: validated.title,
            description: validated.description ?? null,
            workLocation: validated.workLocation,
            plannedDate: validated.plannedDate,
            responsibleName: validated.responsibleName,
            participants: participantNames,
            additionalConditions: storedAdditionalConditions ?? null,
            weatherConditions: validated.weatherConditions ?? null,
            createdById: user.id,
            createdByName: user.name || user.email,
            templateId: validated.templateId ?? null,
            templateName: validated.templateName ?? null,
            templateSnapshot: sourceTemplate ? JSON.stringify(sourceTemplate) : null,
            sourceRiskAssessmentId: validated.sourceRiskAssessmentId ?? null,
            electricalWorkType: validated.electricalWorkType,
            workMethod: validated.workMethod ?? null,
            requiredEquipment: validated.requiredEquipment ?? null,
            requiredPpe: validated.requiredPpe ?? null,
            personnelRequirements: validated.personnelRequirements ?? null,
            safetyConditions: validated.safetyConditions ?? null,
            fseChecklist: JSON.stringify(validated.fseChecklist),
            requiresSecondPerson: validated.requiresSecondPerson,
            secondPersonException: validated.secondPersonException ?? null,
            projectId: validated.projectId ?? null,
            assignmentId: validated.assignmentId ?? null,
            status: SjaStatus.DRAFT,
            conclusion: SjaConclusion.NOT_DECIDED,
            contentVersion,
          },
        });

    if (existingDraft) {
      await prisma.sjaHazard.deleteMany({ where: { sjaAnalysisId: analysis.id } });
    }
    await prisma.sjaHazard.createMany({
      data: hazardCreate.map((hazard) => ({ ...hazard, sjaAnalysisId: analysis.id })),
    });

    await syncSjaParticipants({
      analysisId: analysis.id,
      contentVersion,
      creatorId: user.id,
      records: participantRecords,
    });

    const savedParticipants = await prisma.sjaParticipant.findMany({
      where: { sjaAnalysisId: analysis.id },
    });
    const unsignedInternalIds = savedParticipants
      .filter((participant) => !participant.isExternal && participant.userId)
      .filter(
        (participant) =>
          !participant.acknowledgedAt ||
          participant.acknowledgedVersion?.getTime() !== contentVersion.getTime(),
      )
      .map((participant) => participant.userId as string);

    try {
      await notifySjaSignatureRequests({
        tenantId,
        actorId: user.id,
        analysisId: analysis.id,
        title: analysis.title,
        sjaNummer: analysis.sjaNummer,
        participantUserIds: unsignedInternalIds,
      });
    } catch (notifyError) {
      console.error("SJA signature notification error:", notifyError);
    }

    if (!allSjaParticipantsSigned(savedParticipants, contentVersion)) {
      revalidatePath("/dashboard/sja");
      revalidatePath(`/dashboard/sja/${analysis.id}`);
      revalidatePath("/ansatt/sja");
      revalidatePath(`/ansatt/sja/${analysis.id}`);
      revalidatePath("/ansatt/profil");
      triggerRealtimeEvent(tenantId, "sja-updated");
      return {
        success: true,
        data: { ...analysis, participantRecords: savedParticipants },
        pendingSignatures: true,
        approvalRequired,
        error: unsignedSjaParticipantsMessage(savedParticipants, contentVersion),
      };
    }

    const submitted = await finalizeSjaSubmission({
      analysisId: analysis.id,
      tenantId,
      actorId: user.id,
      approvalRequired,
      moduleVisibilityConfig: tenantSettings?.moduleVisibilityConfig,
    });

    AuditLog.log(tenantId, user.id, "SJA_CREATED", "SjaAnalysis", analysis.id, {
      title: analysis.title,
      aiGenerated: validated.aiGenerated,
      approvalRequired,
    }).catch(() => {});

    revalidatePath("/dashboard/sja");
    if (validated.projectId) {
      revalidatePath(`/dashboard/projects/${validated.projectId}`);
    }
    if (validated.assignmentId) {
      revalidatePath(`/dashboard/oppdrag/${validated.assignmentId}`);
      revalidatePath("/dashboard/sja");
    }
    revalidatePath("/ansatt/sja");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true, data: submitted, approvalRequired, pendingSignatures: false };
  } catch (error: unknown) {
    return { success: false, error: formatActionError(error, "Kunne ikke opprette SJA") };
  }
}

async function finalizeSjaSubmission(input: {
  analysisId: string;
  tenantId: string;
  actorId: string;
  approvalRequired: boolean;
  moduleVisibilityConfig: unknown;
}) {
  const analysis = await prisma.sjaAnalysis.findFirst({
    where: { id: input.analysisId, tenantId: input.tenantId },
    include: { participantRecords: true, hazards: true },
  });
  if (!analysis) {
    throw new Error("SJA ikke funnet");
  }
  if (analysis.submittedAt) {
    throw new Error("SJA er allerede sendt inn");
  }
  if (!allSjaParticipantsSigned(analysis.participantRecords, analysis.contentVersion)) {
    throw new Error(unsignedSjaParticipantsMessage(analysis.participantRecords, analysis.contentVersion));
  }

  const submittedState = submittedSjaState(input.approvalRequired);
  const submitted = await prisma.sjaAnalysis.update({
    where: { id: analysis.id, tenantId: input.tenantId },
    data: {
      submittedAt: new Date(),
      signedByNames: formatSjaParticipantNames(analysis.participantRecords),
      participants: formatSjaParticipantNames(analysis.participantRecords),
      status: submittedState.status,
      conclusion: submittedState.conclusion,
    },
    include: { hazards: true, participantRecords: true },
  });

  try {
    await notifySjaSubmitted({
      tenantId: input.tenantId,
      actorId: input.actorId,
      analysisId: submitted.id,
      sjaNummer: submitted.sjaNummer,
      title: submitted.title,
      approvalRequired: input.approvalRequired,
      moduleVisibilityConfig: input.moduleVisibilityConfig,
    });
  } catch (notifyError) {
    console.error("SJA notification error:", notifyError);
  }

  return submitted;
}

async function notifySjaSubmitted(input: {
  tenantId: string;
  actorId: string;
  analysisId: string;
  sjaNummer: string | null;
  title: string;
  approvalRequired: boolean;
  moduleVisibilityConfig: unknown;
}) {
  const roles = getNotifyRolesForModule(
    parseModuleVisibilityConfig(input.moduleVisibilityConfig),
    "sja",
    ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"],
  );
  if (roles.length === 0) return;

  const members = await prisma.userTenant.findMany({
    where: {
      tenantId: input.tenantId,
      userId: { not: input.actorId },
      ...roleMatchFilter(roles),
    },
    select: { userId: true },
    distinct: ["userId"],
  });

  const label = input.sjaNummer ? `${input.sjaNummer} ${input.title}` : input.title;
  const message = input.approvalRequired
    ? `${label} er sendt inn og venter godkjenning.`
    : `${label} er registrert og klar til bruk.`;

  await Promise.all(
    members.map((member) =>
      createNotification({
        tenantId: input.tenantId,
        userId: member.userId,
        type: "SJA_SUBMITTED",
        title: "Ny SJA sendt inn",
        message,
        link: `/dashboard/sja/${input.analysisId}`,
      }),
    ),
  );
}

export async function saveSjaDraft(input: any) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canCreateSja) {
      throw new Error("Ikke autorisert til å opprette SJA");
    }

    const title = String(input.title ?? "").trim() || `Utkast — ${new Date().toLocaleDateString("nb-NO")}`;
    const workLocation = String(input.workLocation ?? "").trim() || "Ikke angitt";
    if (input.assignmentId) {
      const assignment = await prisma.assignment.findFirst({
        where: { id: String(input.assignmentId), tenantId },
        select: { id: true },
      });
      if (!assignment) {
        return { success: false, error: "Oppdrag ikke funnet for valgt tenant" };
      }
    }
    const plannedDate = input.plannedDate ? new Date(input.plannedDate) : new Date();

    const hazards = (input.hazards ?? [])
      .filter((h: any) => h.activity?.trim() || h.hazard?.trim() || h.measures?.trim())
      .map((h: any, i: number) => ({
        sortOrder: i,
        activity: String(h.activity ?? "").trim() || "—",
        hazard: String(h.hazard ?? "").trim() || "—",
        consequence: h.consequence ? String(h.consequence).trim() : null,
        probability: Number(h.probability) || 1,
        severity: Number(h.severity) || 1,
        riskLevel: (Number(h.probability) || 1) * (Number(h.severity) || 1),
        measures: String(h.measures ?? "").trim() || "—",
        responsibleName: h.responsibleName ? String(h.responsibleName).trim() : null,
        linkedRiskId: (h.linkedRiskId && typeof h.linkedRiskId === "string" && h.linkedRiskId.length > 5)
          ? h.linkedRiskId : null,
      }));
    const sourceRiskAssessmentId =
      typeof input.sourceRiskAssessmentId === "string" &&
      input.sourceRiskAssessmentId.length > 5
        ? input.sourceRiskAssessmentId
        : null;
    const riskSnapshots = await validateSjaRiskSources(
      tenantId,
      sourceRiskAssessmentId,
      hazards,
    );

    if (input.id) {
      const existingDraft = await prisma.sjaAnalysis.findFirst({
        where: { id: input.id, tenantId, status: SjaStatus.DRAFT, submittedAt: null },
        select: {
          id: true,
          createdById: true,
          contentVersion: true,
          electricalWorkType: true,
          templateId: true,
          title: true,
          workLocation: true,
          participants: true,
          hazards: { select: { activity: true, hazard: true, measures: true }, orderBy: { sortOrder: "asc" } },
        },
      });
      if (!existingDraft) {
        return { success: false, error: "SJA-utkast ikke funnet" };
      }
      if (
        existingDraft.createdById !== user.id &&
        !auth.permissions.canApproveSja
      ) {
        return { success: false, error: "Du kan bare oppdatere egne SJA-utkast" };
      }
      if (hazards.length > 0) {
        await prisma.sjaHazard.deleteMany({ where: { sjaAnalysisId: input.id } });
        await prisma.sjaHazard.createMany({
          data: hazards.map((h: any) => ({
            ...h,
            sjaAnalysisId: input.id,
            riskSnapshot: h.linkedRiskId
              ? riskSnapshots.get(h.linkedRiskId) ?? Prisma.JsonNull
              : Prisma.JsonNull,
          })),
        });
      }

      const analysis = await prisma.sjaAnalysis.update({
        where: { id: input.id, tenantId },
        data: {
          title,
          description: input.description ? String(input.description).trim() : null,
          workLocation,
          plannedDate,
          responsibleName: input.responsibleName || user.name || user.email,
          participants: input.participants ? String(input.participants).trim() : null,
          additionalConditions: input.additionalConditions ? String(input.additionalConditions).trim() : null,
          weatherConditions: input.weatherConditions ? String(input.weatherConditions).trim() : null,
          electricalWorkType: input.electricalWorkType || "NOT_APPLICABLE",
          workMethod: input.workMethod ? String(input.workMethod).trim() : null,
          requiredEquipment: input.requiredEquipment ? String(input.requiredEquipment).trim() : null,
          requiredPpe: input.requiredPpe ? String(input.requiredPpe).trim() : null,
          personnelRequirements: input.personnelRequirements ? String(input.personnelRequirements).trim() : null,
          safetyConditions: input.safetyConditions ? String(input.safetyConditions).trim() : null,
          fseChecklist: JSON.stringify(input.fseChecklist ?? {}),
          requiresSecondPerson: Boolean(input.requiresSecondPerson),
          secondPersonException: input.secondPersonException
            ? String(input.secondPersonException).trim()
            : null,
          projectId: input.projectId || null,
          ...(typeof input.assignmentId === "string" && input.assignmentId
            ? { assignmentId: input.assignmentId }
            : {}),
          sourceRiskAssessmentId,
          contentVersion:
            existingDraft.title !== title ||
            existingDraft.workLocation !== workLocation ||
            (existingDraft.participants ?? "") !== (input.participants ? String(input.participants).trim() : "") ||
            existingDraft.hazards.length !== hazards.length ||
            existingDraft.hazards.some((hazard, index) => {
              const next = hazards[index];
              return !next || hazard.activity !== next.activity || hazard.hazard !== next.hazard || hazard.measures !== next.measures;
            })
              ? new Date()
              : existingDraft.contentVersion,
          updatedAt: new Date(),
        },
        include: { hazards: true },
      });

      await persistDraftParticipants({
        tenantId,
        analysisId: analysis.id,
        creatorId: user.id,
        contentVersion: analysis.contentVersion,
        electricalWorkType: analysis.electricalWorkType,
        templateId: analysis.templateId,
        participantRecords: input.participantRecords,
      });

      revalidatePath("/dashboard/sja");
      revalidatePath(`/dashboard/sja/${analysis.id}`);
      revalidatePath("/ansatt/sja");
      triggerRealtimeEvent(tenantId, "sja-updated");
      return { success: true, data: analysis };
    }

    const sjaNummer = await generateSequenceNumber(tenantId, "SJA", plannedDate.getFullYear());
    const sourceTemplate = input.templateId
      ? await prisma.sjaTemplate.findFirst({
          where: { id: input.templateId, tenantId, isActive: true },
          include: { hazards: { orderBy: { sortOrder: "asc" } } },
        })
      : null;

    const analysis = await prisma.sjaAnalysis.create({
      data: {
        tenantId,
        sjaNummer,
        title,
        description: input.description ? String(input.description).trim() : null,
        workLocation,
        plannedDate,
        responsibleName: input.responsibleName || user.name || user.email,
        participants: input.participants ? String(input.participants).trim() : null,
        additionalConditions: input.additionalConditions ? String(input.additionalConditions).trim() : null,
        weatherConditions: input.weatherConditions ? String(input.weatherConditions).trim() : null,
        createdById: user.id,
        createdByName: user.name || user.email,
        templateId: input.templateId ?? null,
        templateName: input.templateName ?? null,
        templateSnapshot: sourceTemplate ? JSON.stringify(sourceTemplate) : null,
        sourceRiskAssessmentId,
        electricalWorkType: input.electricalWorkType || "NOT_APPLICABLE",
        workMethod: input.workMethod ? String(input.workMethod).trim() : null,
        requiredEquipment: input.requiredEquipment ? String(input.requiredEquipment).trim() : null,
        requiredPpe: input.requiredPpe ? String(input.requiredPpe).trim() : null,
        personnelRequirements: input.personnelRequirements ? String(input.personnelRequirements).trim() : null,
        safetyConditions: input.safetyConditions ? String(input.safetyConditions).trim() : null,
        fseChecklist: JSON.stringify(input.fseChecklist ?? {}),
        requiresSecondPerson: Boolean(input.requiresSecondPerson),
        secondPersonException: input.secondPersonException
          ? String(input.secondPersonException).trim()
          : null,
        projectId: input.projectId || null,
        assignmentId: input.assignmentId || null,
        status: SjaStatus.DRAFT,
        conclusion: SjaConclusion.NOT_DECIDED,
        hazards:
          hazards.length > 0
            ? {
                create: hazards.map((hazard: any) => ({
                  ...hazard,
                  riskSnapshot: hazard.linkedRiskId
                    ? riskSnapshots.get(hazard.linkedRiskId) ?? Prisma.JsonNull
                    : Prisma.JsonNull,
                })),
              }
            : undefined,
      },
      include: { hazards: true },
    });

    await persistDraftParticipants({
      tenantId,
      analysisId: analysis.id,
      creatorId: user.id,
      contentVersion: analysis.contentVersion,
      electricalWorkType: analysis.electricalWorkType,
      templateId: analysis.templateId,
      participantRecords: input.participantRecords,
    });

    revalidatePath("/dashboard/sja");
    revalidatePath("/ansatt/sja");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true, data: analysis };
  } catch (error: unknown) {
    return { success: false, error: formatActionError(error, "Kunne ikke lagre utkast") };
  }
}

async function persistDraftParticipants(input: {
  tenantId: string;
  analysisId: string;
  creatorId: string;
  contentVersion: Date;
  electricalWorkType: Parameters<typeof getRequiredCourseKeys>[0];
  templateId: string | null;
  participantRecords: unknown;
}) {
  if (!Array.isArray(input.participantRecords) || input.participantRecords.length === 0) {
    return;
  }
  const sourceTemplate = input.templateId
    ? await prisma.sjaTemplate.findFirst({
        where: { id: input.templateId, tenantId: input.tenantId },
        select: { requiredCourseKeys: true },
      })
    : null;
  const records = await buildParticipantRecords(
    input.tenantId,
    input.electricalWorkType,
    input.participantRecords as Array<{
      userId?: string | null;
      name: string;
      isExternal: boolean;
      competenceConfirmed: boolean;
      signatureData?: string | null;
    }>,
    parseStringArray(sourceTemplate?.requiredCourseKeys),
  );
  await syncSjaParticipants({
    analysisId: input.analysisId,
    contentVersion: input.contentVersion,
    creatorId: input.creatorId,
    records,
  });
  const saved = await prisma.sjaParticipant.findMany({
    where: { sjaAnalysisId: input.analysisId },
  });
  await prisma.sjaAnalysis.update({
    where: { id: input.analysisId },
    data: { participants: formatSjaParticipantNames(saved) },
  });
  const unsignedInternalIds = saved
    .filter((participant) => !participant.isExternal && participant.userId)
    .filter(
      (participant) =>
        !participant.acknowledgedAt ||
        participant.acknowledgedVersion?.getTime() !== input.contentVersion.getTime(),
    )
    .map((participant) => participant.userId as string);
  const analysis = await prisma.sjaAnalysis.findUnique({
    where: { id: input.analysisId },
    select: { title: true, sjaNummer: true },
  });
  if (!analysis) return;
  await notifySjaSignatureRequests({
    tenantId: input.tenantId,
    actorId: input.creatorId,
    analysisId: input.analysisId,
    title: analysis.title,
    sjaNummer: analysis.sjaNummer,
    participantUserIds: unsignedInternalIds,
  });
}

export async function updateSjaAnalysis(input: any) {
  try {
    const { user, tenantId, auth } = await getSessionContext();

    let sanitizedHazards = input.hazards;
    if (Array.isArray(input.hazards)) {
      sanitizedHazards = input.hazards.map((h: any, i: number) => ({
        activity: String(h.activity ?? "").trim(),
        hazard: String(h.hazard ?? "").trim(),
        consequence: h.consequence ? String(h.consequence).trim() : undefined,
        probability: Number(h.probability) || 1,
        severity: Number(h.severity) || 1,
        measures: String(h.measures ?? "").trim(),
        responsibleName: h.responsibleName ? String(h.responsibleName).trim() : undefined,
        sortOrder: i,
        linkedRiskId: (h.linkedRiskId && typeof h.linkedRiskId === "string" && h.linkedRiskId.length > 5)
          ? h.linkedRiskId
          : undefined,
      }));
    }

    const normalizedInput = {
      ...input,
      plannedDate: input.plannedDate ? new Date(input.plannedDate) : undefined,
      hazards: sanitizedHazards,
    };

    const parseResult = updateSjaSchema.safeParse(normalizedInput);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      const fieldPath = firstIssue?.path?.join(" → ") || "ukjent felt";
      return {
        success: false,
        error: `Valideringsfeil i "${fieldPath}": ${firstIssue?.message || "Ugyldig verdi"}`,
      };
    }
    const validated = parseResult.data;

    const existing = await prisma.sjaAnalysis.findUnique({
      where: { id: validated.id, tenantId },
    });

    if (!existing) {
      return { success: false, error: "SJA ikke funnet" };
    }
    const riskSnapshots = validated.hazards
      ? await validateSjaRiskSources(
          tenantId,
          existing.sourceRiskAssessmentId,
          validated.hazards,
        )
      : new Map<string, Prisma.InputJsonValue>();
    const isApprovalChange =
      input.conclusion !== undefined ||
      input.status === SjaStatus.ACTIVE ||
      input.status === SjaStatus.CANCELLED;
    if (isApprovalChange && !auth.permissions.canApproveSja) {
      return { success: false, error: "Ikke autorisert til å godkjenne eller avvise SJA" };
    }
    const activatesWork =
      input.status === SjaStatus.ACTIVE ||
      input.conclusion === SjaConclusion.APPROVED ||
      input.conclusion === SjaConclusion.CONDITIONAL;
    if (activatesWork) {
      const participants = await prisma.sjaParticipant.findMany({
        where: { sjaAnalysisId: existing.id },
      });
      if (
        participants.length > 0 &&
        !allSjaParticipantsSigned(participants, existing.contentVersion)
      ) {
        return {
          success: false,
          error: unsignedSjaParticipantsMessage(participants, existing.contentVersion),
        };
      }
    }
    if (
      !auth.permissions.canApproveSja &&
      existing.createdById !== user.id
    ) {
      return { success: false, error: "Du kan bare oppdatere egne SJA-er" };
    }

    const hasContentChange =
      input.title !== undefined ||
      input.description !== undefined ||
      input.workLocation !== undefined ||
      input.plannedDate !== undefined ||
      input.responsibleName !== undefined ||
      input.participants !== undefined ||
      input.hazards !== undefined;
    const updateData: Record<string, any> = {
      updatedAt: new Date(),
      ...(hasContentChange ? { contentVersion: new Date() } : {}),
    };

    if (validated.title) updateData.title = validated.title;
    if (validated.description !== undefined) updateData.description = validated.description || null;
    if (validated.workLocation) updateData.workLocation = validated.workLocation;
    if (validated.plannedDate) updateData.plannedDate = validated.plannedDate;
    if (validated.responsibleName) updateData.responsibleName = validated.responsibleName;
    if (validated.participants !== undefined) updateData.participants = validated.participants || null;

    if (validated.status) {
      updateData.status = validated.status;
    }

    if (validated.conclusion) {
      updateData.conclusion = validated.conclusion;
      updateData.conclusionComment = validated.conclusionComment || null;
      if (validated.conclusion === SjaConclusion.APPROVED || validated.conclusion === SjaConclusion.CONDITIONAL) {
        updateData.approvedById = user.id;
        updateData.approvedByName = user.name || user.email;
        updateData.approvedAt = new Date();
        if (existing.status === SjaStatus.DRAFT) {
          updateData.status = SjaStatus.ACTIVE;
        }
      }
    }

    if (validated.hazards) {
      await prisma.sjaHazard.deleteMany({ where: { sjaAnalysisId: validated.id } });
      await prisma.sjaHazard.createMany({
        data: validated.hazards.map((h, i) => ({
          sjaAnalysisId: validated.id,
          sortOrder: i,
          activity: h.activity,
          hazard: h.hazard,
          consequence: h.consequence ?? null,
          probability: h.probability,
          severity: h.severity,
          riskLevel: h.probability * h.severity,
          measures: h.measures,
          responsibleName: h.responsibleName ?? null,
          linkedRiskId: h.linkedRiskId ?? null,
          riskSnapshot: h.linkedRiskId
            ? riskSnapshots.get(h.linkedRiskId) ?? Prisma.JsonNull
            : Prisma.JsonNull,
        })),
      });
    }

    const analysis = await prisma.sjaAnalysis.update({
      where: { id: validated.id, tenantId },
      data: updateData,
      include: { hazards: { orderBy: { sortOrder: "asc" } } },
    });
    if (hasContentChange) {
      await resetSjaSignatures(analysis.id);
    }

    AuditLog.log(tenantId, user.id, "SJA_UPDATED", "SjaAnalysis", analysis.id, { title: analysis.title, status: analysis.status }).catch(() => {});

    if (validated.conclusion === SjaConclusion.APPROVED || validated.conclusion === SjaConclusion.CONDITIONAL) {
      AuditLog.log(tenantId, user.id, "SJA_APPROVED", "SjaAnalysis", analysis.id, {
        title: analysis.title,
        conclusion: validated.conclusion,
        conclusionComment: validated.conclusionComment ?? null,
      }).catch(() => {});
      const { ensureMeasuresForApprovedSja } = await import("@/lib/hms-closed-loop");
      await ensureMeasuresForApprovedSja(analysis.id, tenantId);
    }

    revalidatePath("/dashboard/sja");
    revalidatePath(`/dashboard/sja/${analysis.id}`);
    revalidatePath("/ansatt/sja");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true, data: analysis };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke oppdatere SJA" };
  }
}

export async function correctSjaContent(input: {
  id: string;
  title: string;
  description?: string;
  workLocation: string;
  plannedDate: string | Date;
  responsibleName: string;
  participants: string;
  additionalConditions?: string;
  weatherConditions?: string;
  workMethod?: string;
  requiredEquipment?: string;
  requiredPpe?: string;
  personnelRequirements?: string;
  safetyConditions?: string;
  hazards: Array<{
    activity: string;
    hazard: string;
    consequence?: string | null;
    probability: number;
    severity: number;
    measures: string;
    responsibleName?: string | null;
    linkedRiskId?: string | null;
  }>;
}) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canApproveSja) {
      return { success: false, error: "Bare leder, HMS-ansvarlig eller administrator kan rette en innsendt SJA" };
    }

    const validated = correctSjaSchema.parse({
      ...input,
      plannedDate: input.plannedDate ? new Date(input.plannedDate) : undefined,
      description: input.description?.trim() || undefined,
      additionalConditions: input.additionalConditions?.trim() || undefined,
      weatherConditions: input.weatherConditions?.trim() || undefined,
      workMethod: input.workMethod?.trim() || undefined,
      requiredEquipment: input.requiredEquipment?.trim() || undefined,
      requiredPpe: input.requiredPpe?.trim() || undefined,
      personnelRequirements: input.personnelRequirements?.trim() || undefined,
      safetyConditions: input.safetyConditions?.trim() || undefined,
    });

    const existing = await prisma.sjaAnalysis.findUnique({
      where: { id: validated.id, tenantId },
    });
    if (!existing) return { success: false, error: "SJA ikke funnet" };
    if (!canCorrectSubmittedSja(existing.status)) {
      return { success: false, error: "Fullført eller kansellert SJA kan ikke endres" };
    }

    const riskSnapshots = await validateSjaRiskSources(
      tenantId,
      existing.sourceRiskAssessmentId,
      validated.hazards,
    );
    const contentVersion = new Date();

    await prisma.sjaHazard.deleteMany({ where: { sjaAnalysisId: validated.id } });
    await prisma.sjaHazard.createMany({
      data: validated.hazards.map((hazard, index) => ({
        sjaAnalysisId: validated.id,
        sortOrder: index,
        activity: hazard.activity,
        hazard: hazard.hazard,
        consequence: hazard.consequence ?? null,
        probability: hazard.probability,
        severity: hazard.severity,
        riskLevel: hazard.probability * hazard.severity,
        measures: hazard.measures,
        responsibleName: hazard.responsibleName ?? null,
        linkedRiskId: hazard.linkedRiskId ?? null,
        riskSnapshot: hazard.linkedRiskId
          ? riskSnapshots.get(hazard.linkedRiskId) ?? Prisma.JsonNull
          : Prisma.JsonNull,
      })),
    });

    const analysis = await prisma.sjaAnalysis.update({
      where: { id: validated.id, tenantId },
      data: {
        title: validated.title,
        description: validated.description ?? null,
        workLocation: validated.workLocation,
        plannedDate: validated.plannedDate,
        responsibleName: validated.responsibleName,
        participants: validated.participants,
        additionalConditions: validated.additionalConditions ?? null,
        weatherConditions: validated.weatherConditions ?? null,
        workMethod: validated.workMethod ?? null,
        requiredEquipment: validated.requiredEquipment ?? null,
        requiredPpe: validated.requiredPpe ?? null,
        personnelRequirements: validated.personnelRequirements ?? null,
        safetyConditions: validated.safetyConditions ?? null,
        contentVersion,
      },
    });

    await resetSjaSignatures(analysis.id);

    AuditLog.log(tenantId, user.id, "SJA_CORRECTED", "SjaAnalysis", analysis.id, {
      title: analysis.title,
      status: analysis.status,
    }).catch(() => {});

    revalidatePath("/dashboard/sja");
    revalidatePath(`/dashboard/sja/${analysis.id}`);
    revalidatePath("/ansatt/sja");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true, data: { id: analysis.id } };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke rette SJA";
    return { success: false, error: message };
  }
}

export async function deleteSjaAnalysis(id: string) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canApproveSja) {
      throw new Error("Ikke autorisert til å slette SJA");
    }

    const analysis = await prisma.sjaAnalysis.findUnique({
      where: { id, tenantId },
    });

    if (!analysis) {
      return { success: false, error: "SJA ikke funnet" };
    }

    await prisma.sjaAnalysis.delete({ where: { id, tenantId } });

    AuditLog.log(tenantId, user.id, "SJA_DELETED", "SjaAnalysis", id, { title: analysis.title }).catch(() => {});

    revalidatePath("/dashboard/sja");
    revalidatePath("/ansatt/sja");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke slette SJA" };
  }
}

export async function acknowledgeSjaParticipation(analysisId: string) {
  try {
    const { user, tenantId } = await getSessionContext();
    const analysis = await prisma.sjaAnalysis.findFirst({
      where: { id: analysisId, tenantId },
      select: { id: true, contentVersion: true },
    });
    if (!analysis) return { success: false, error: "SJA ikke funnet" };

    const participant = await prisma.sjaParticipant.findFirst({
      where: { sjaAnalysisId: analysisId, userId: user.id },
    });
    if (!participant) {
      return { success: false, error: "Du er ikke registrert som deltaker i denne SJA-en" };
    }

    await prisma.sjaParticipant.update({
      where: { id: participant.id },
      data: {
        acknowledgedAt: new Date(),
        acknowledgedVersion: analysis.contentVersion,
      },
    });
    AuditLog.log(tenantId, user.id, "SJA_ACKNOWLEDGED", "SjaAnalysis", analysisId, {
      version: analysis.contentVersion.toISOString(),
    }).catch(() => {});
    revalidatePath(`/ansatt/sja/${analysisId}`);
    revalidatePath(`/dashboard/sja/${analysisId}`);
    revalidatePath("/ansatt/profil");
    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: formatActionError(error, "Kunne ikke bekrefte SJA") };
  }
}

export async function signExternalSjaParticipant(input: {
  analysisId: string;
  participantId: string;
  signatureData: string;
}) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canCreateSja && !auth.permissions.canApproveSja) {
      return { success: false, error: "Ikke autorisert til å registrere signatur" };
    }
    if (!isPngSignatureDataUrl(input.signatureData)) {
      return { success: false, error: "Ugyldig signatur" };
    }

    const analysis = await prisma.sjaAnalysis.findFirst({
      where: { id: input.analysisId, tenantId },
      select: { id: true, createdById: true, contentVersion: true, status: true, submittedAt: true },
    });
    if (!analysis) return { success: false, error: "SJA ikke funnet" };
    if (analysis.status === SjaStatus.COMPLETED || analysis.status === SjaStatus.CANCELLED) {
      return { success: false, error: "SJA kan ikke signeres i denne statusen" };
    }
    if (analysis.createdById !== user.id && !auth.permissions.canApproveSja) {
      return { success: false, error: "Bare den som fyller ut SJA-en kan registrere ekstern signatur" };
    }

    const participant = await prisma.sjaParticipant.findFirst({
      where: { id: input.participantId, sjaAnalysisId: analysis.id, isExternal: true },
    });
    if (!participant) {
      return { success: false, error: "Ekstern deltaker ikke funnet" };
    }

    const signedAt = new Date();
    await prisma.sjaParticipant.update({
      where: { id: participant.id },
      data: {
        signatureData: input.signatureData,
        signedAt,
        acknowledgedAt: signedAt,
        acknowledgedVersion: analysis.contentVersion,
      },
    });
    AuditLog.log(tenantId, user.id, "SJA_EXTERNAL_SIGNED", "SjaAnalysis", analysis.id, {
      participantName: participant.name,
    }).catch(() => {});
    revalidatePath(`/ansatt/sja/${analysis.id}`);
    revalidatePath(`/dashboard/sja/${analysis.id}`);
    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: formatActionError(error, "Kunne ikke lagre signatur") };
  }
}

export async function submitSjaAnalysis(analysisId: string) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canCreateSja) {
      return { success: false, error: "Ikke autorisert til å sende inn SJA" };
    }
    const existing = await prisma.sjaAnalysis.findFirst({
      where: { id: analysisId, tenantId },
      select: { id: true, createdById: true, submittedAt: true },
    });
    if (!existing) return { success: false, error: "SJA ikke funnet" };
    if (existing.createdById !== user.id && !auth.permissions.canApproveSja) {
      return { success: false, error: "Du kan bare sende inn egne SJA-utkast" };
    }
    if (existing.submittedAt) {
      return { success: false, error: "SJA er allerede sendt inn" };
    }

    const tenantSettings = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { sjaApprovalRequired: true, moduleVisibilityConfig: true },
    });
    const submitted = await finalizeSjaSubmission({
      analysisId,
      tenantId,
      actorId: user.id,
      approvalRequired: tenantSettings?.sjaApprovalRequired ?? false,
      moduleVisibilityConfig: tenantSettings?.moduleVisibilityConfig,
    });
    revalidatePath("/dashboard/sja");
    revalidatePath(`/dashboard/sja/${analysisId}`);
    revalidatePath("/ansatt/sja");
    revalidatePath(`/ansatt/sja/${analysisId}`);
    triggerRealtimeEvent(tenantId, "sja-updated");
    return {
      success: true,
      data: submitted,
      approvalRequired: tenantSettings?.sjaApprovalRequired ?? false,
    };
  } catch (error: unknown) {
    return { success: false, error: formatActionError(error, "Kunne ikke sende inn SJA") };
  }
}

// ============================================
// SJA Maler (Templates)
// ============================================

export async function getSjaTemplates(_tenantId: string) {
  try {
    const context = await getSessionContext();
    if (
      !context.auth.permissions.canReadSja &&
      !context.auth.permissions.canReadOwnSja &&
      !context.auth.permissions.canCreateSja
    ) {
      throw new Error("Ikke autorisert til å se SJA-maler");
    }

    const templates = await prisma.sjaTemplate.findMany({
      where: { tenantId: context.tenantId, isActive: true },
      include: {
        hazards: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { name: "asc" },
    });

    return { success: true, data: templates };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke hente SJA-maler" };
  }
}

export async function createSjaTemplate(input: any) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canApproveSja) {
      throw new Error("Kun leder, HMS eller administrator kan administrere SJA-maler");
    }
    const normalizedInput = { ...input, tenantId };
    const validated = createSjaTemplateSchema.parse(normalizedInput);

    const template = await prisma.sjaTemplate.create({
      data: {
        tenantId: validated.tenantId,
        name: validated.name,
        description: validated.description ?? null,
        workLocation: validated.workLocation ?? null,
        electricalWorkType: validated.electricalWorkType,
        workMethod: validated.workMethod ?? null,
        requiredEquipment: validated.requiredEquipment ?? null,
        requiredPpe: validated.requiredPpe ?? null,
        personnelRequirements: validated.personnelRequirements ?? null,
        safetyConditions: validated.safetyConditions ?? null,
        requiresSecondPerson: validated.requiresSecondPerson,
        requiredCourseKeys: JSON.stringify(validated.requiredCourseKeys),
        createdById: user.id,
        createdByName: user.name || user.email,
        hazards: {
          create: validated.hazards.map((h, i) => ({
            sortOrder: i,
            activity: h.activity,
            hazard: h.hazard,
            consequence: h.consequence ?? null,
            probability: h.probability,
            severity: h.severity,
            measures: h.measures,
            responsibleName: h.responsibleName ?? null,
          })),
        },
      },
      include: { hazards: true },
    });

    AuditLog.log(tenantId, user.id, "SJA_TEMPLATE_CREATED", "SjaTemplate", template.id, { name: template.name }).catch(() => {});

    revalidatePath("/dashboard/sja");
    revalidatePath("/dashboard/sja/maler");
    revalidatePath("/ansatt/sja");
    revalidatePath("/ansatt/sja/maler");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true, data: template };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke opprette SJA-mal" };
  }
}

export async function updateSjaTemplate(input: any) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canApproveSja) {
      throw new Error("Kun leder, HMS eller administrator kan administrere SJA-maler");
    }
    const validated = updateSjaTemplateSchema.parse({ ...input, tenantId });
    const existing = await prisma.sjaTemplate.findFirst({
      where: { id: validated.id, tenantId, isActive: true },
    });
    if (!existing) return { success: false, error: "SJA-mal ikke funnet" };
    if (existing.isLockedByGroup) {
      return { success: false, error: "Konsernstyrte maler kan ikke redigeres lokalt" };
    }

    const template = await prisma.$transaction(async (tx) => {
      await tx.sjaTemplateHazard.deleteMany({ where: { templateId: validated.id } });
      return tx.sjaTemplate.update({
        where: { id: validated.id },
        data: {
          name: validated.name,
          description: validated.description ?? null,
          workLocation: validated.workLocation ?? null,
          electricalWorkType: validated.electricalWorkType,
          workMethod: validated.workMethod ?? null,
          requiredEquipment: validated.requiredEquipment ?? null,
          requiredPpe: validated.requiredPpe ?? null,
          personnelRequirements: validated.personnelRequirements ?? null,
          safetyConditions: validated.safetyConditions ?? null,
          requiresSecondPerson: validated.requiresSecondPerson,
          requiredCourseKeys: JSON.stringify(validated.requiredCourseKeys),
          hazards: {
            create: validated.hazards.map((hazard, index) => ({
              sortOrder: index,
              activity: hazard.activity,
              hazard: hazard.hazard,
              consequence: hazard.consequence ?? null,
              probability: hazard.probability,
              severity: hazard.severity,
              measures: hazard.measures,
              responsibleName: hazard.responsibleName ?? null,
            })),
          },
        },
        include: { hazards: { orderBy: { sortOrder: "asc" } } },
      });
    });

    AuditLog.log(tenantId, user.id, "SJA_TEMPLATE_UPDATED", "SjaTemplate", template.id, {
      name: template.name,
    }).catch(() => {});
    revalidatePath("/dashboard/sja");
    revalidatePath("/dashboard/sja/maler");
    revalidatePath(`/dashboard/sja/maler/${template.id}/rediger`);
    revalidatePath("/ansatt/sja/maler");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true, data: template };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke oppdatere SJA-mal" };
  }
}

export async function duplicateSjaTemplate(id: string) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canApproveSja) {
      throw new Error("Kun leder, HMS eller administrator kan administrere SJA-maler");
    }
    const source = await prisma.sjaTemplate.findFirst({
      where: { id, tenantId, isActive: true },
      include: { hazards: { orderBy: { sortOrder: "asc" } } },
    });
    if (!source) return { success: false, error: "SJA-mal ikke funnet" };

    const copy = await prisma.sjaTemplate.create({
      data: {
        tenantId,
        name: `${source.name} – kopi`,
        description: source.description,
        workLocation: source.workLocation,
        electricalWorkType: source.electricalWorkType,
        workMethod: source.workMethod,
        requiredEquipment: source.requiredEquipment,
        requiredPpe: source.requiredPpe,
        personnelRequirements: source.personnelRequirements,
        safetyConditions: source.safetyConditions,
        requiresSecondPerson: source.requiresSecondPerson,
        requiredCourseKeys: source.requiredCourseKeys,
        createdById: user.id,
        createdByName: user.name || user.email,
        hazards: {
          create: source.hazards.map((hazard) => ({
            sortOrder: hazard.sortOrder,
            activity: hazard.activity,
            hazard: hazard.hazard,
            consequence: hazard.consequence,
            probability: hazard.probability,
            severity: hazard.severity,
            measures: hazard.measures,
            responsibleName: hazard.responsibleName,
          })),
        },
      },
      include: { hazards: true },
    });

    AuditLog.log(tenantId, user.id, "SJA_TEMPLATE_DUPLICATED", "SjaTemplate", copy.id, {
      sourceTemplateId: source.id,
      name: copy.name,
    }).catch(() => {});
    revalidatePath("/dashboard/sja");
    revalidatePath("/dashboard/sja/maler");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true, data: copy };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke kopiere SJA-mal" };
  }
}

export async function deleteSjaTemplate(id: string) {
  try {
    const { user, tenantId, auth } = await getSessionContext();
    if (!auth.permissions.canApproveSja) {
      throw new Error("Kun leder, HMS eller administrator kan administrere SJA-maler");
    }

    const template = await prisma.sjaTemplate.findUnique({
      where: { id, tenantId },
    });

    if (!template) {
      return { success: false, error: "SJA-mal ikke funnet" };
    }
    if (template.isLockedByGroup) {
      return { success: false, error: "Konsernstyrte maler kan ikke arkiveres lokalt" };
    }

    await prisma.sjaTemplate.update({
      where: { id, tenantId },
      data: { isActive: false },
    });

    AuditLog.log(tenantId, user.id, "SJA_TEMPLATE_DELETED", "SjaTemplate", id, { name: template.name }).catch(() => {});

    revalidatePath("/dashboard/sja");
    revalidatePath("/dashboard/sja/maler");
    revalidatePath("/ansatt/sja");
    revalidatePath("/ansatt/sja/maler");
    triggerRealtimeEvent(tenantId, "sja-updated");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke slette SJA-mal" };
  }
}

export async function getTenantRisksForLinking(_tenantId: string) {
  try {
    const context = await getSessionContext();

    const risks = await prisma.risk.findMany({
      where: { tenantId: context.tenantId },
      select: { id: true, title: true, score: true },
      orderBy: { title: "asc" },
    });

    return { success: true, data: risks };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke hente risikoer" };
  }
}

export async function getSjaStats(_tenantId: string) {
  try {
    const context = await getSessionContext();

    const analyses = await prisma.sjaAnalysis.findMany({
      where: { tenantId: context.tenantId },
    });

    const stats = {
      total: analyses.length,
      draft: analyses.filter((a) => a.status === "DRAFT").length,
      active: analyses.filter((a) => a.status === "ACTIVE").length,
      completed: analyses.filter((a) => a.status === "COMPLETED").length,
      cancelled: analyses.filter((a) => a.status === "CANCELLED").length,
      approved: analyses.filter((a) => a.conclusion === "APPROVED").length,
      rejected: analyses.filter((a) => a.conclusion === "REJECTED").length,
    };

    return { success: true, data: stats };
  } catch (error: any) {
    return { success: false, error: error.message || "Kunne ikke hente SJA-statistikk" };
  }
}
