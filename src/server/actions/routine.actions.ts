"use server";

import { revalidatePath } from "next/cache";
import { NotificationType, Role, RoutineDocumentKind, RoutineStatus } from "@prisma/client";
import { getRoutineCategoryLabel } from "@/lib/routine-categories";
import { getPermissions } from "@/lib/permissions";
import { routineAppliesToMember } from "@/lib/routine-department-scope";
import { prisma } from "@/lib/db";
import { generateChangeNumber } from "@/lib/change-number";
import { matchesIndustryScope, toIndustryScopeJson } from "@/lib/industry-scope";
import { requirePermission } from "@/lib/server-authorization";
import { createNotification } from "@/server/actions/notification.actions";
import { ensureGlobalRoutineTemplateLibrarySeeded } from "@/server/actions/routine-library.actions";
import { AuditLog } from "@/lib/audit-log";
import { onRoutineUpdated } from "@/features/hms-ai/lib/event-handler";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import {
  approvedMocCoversRoutineChange,
  parseRoutineChangeScope,
  routineChangeRequiresApprovedMoc,
} from "@/lib/routine-change-scope";
import {
  loadMemberRoutineAccess,
  memberCanReadRoutine,
} from "@/server/routine-department-scope";
import {
  emptyRoutineContent,
  mergeMissingRoutineFigures,
} from "@/lib/routine-content-model";

type RoutineTemplateListInput = {
  query?: string;
  category?: string;
  includeInactive?: boolean;
};

type RoutineUpdateInput = {
  id: string;
  title?: string;
  description?: string | null;
  category?: string | null;
  folderId?: string | null;
  documentKind?: RoutineDocumentKind;
  content?: unknown;
  legalReference?: string | null;
  status?: RoutineStatus;
  reviewIntervalMonths?: number;
  nextReviewAt?: Date | null;
  lastReviewedAt?: Date | null;
  changeSummary?: string;
  changeReason?: string;
  changeScope?: string;
  mocId?: string | null;
  /** Tom liste = hele virksomheten. Udefinert = ikke endre koblingen. */
  departmentIds?: string[];
};

async function getTenantIndustry(tenantId: string): Promise<string | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { industry: true },
  });

  return tenant?.industry?.trim().toLowerCase() ?? null;
}

function normalizeQuery(query?: string): string | undefined {
  const value = query?.trim();
  return value && value.length > 0 ? value : undefined;
}

async function ensureFolderForCategory(tenantId: string, category: string | null | undefined) {
  const name = getRoutineCategoryLabel(category);
  if (!category?.trim() || name === "Uten kategori") return null;
  const existing = await prisma.routineFolder.findFirst({
    where: { tenantId, name },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await prisma.routineFolder.create({
    data: { tenantId, name },
    select: { id: true },
  });
  return created.id;
}

export async function listRoutineFolders() {
  try {
    const context = await requirePermission("canReadDocuments");
    const folders = await prisma.routineFolder.findMany({
      where: { tenantId: context.tenantId },
      orderBy: { name: "asc" },
      include: { _count: { select: { routines: true } } },
    });
    return { success: true as const, data: folders };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke hente mapper";
    return { success: false as const, error: message };
  }
}

export async function createRoutineFolder(name: string) {
  try {
    const context = await requirePermission("canCreateDocuments");
    const trimmed = name.trim();
    if (!trimmed) return { success: false as const, error: "Mappenavn kan ikke være tomt" };
    const folder = await prisma.routineFolder.create({
      data: { tenantId: context.tenantId, name: trimmed },
    });
    revalidatePath("/dashboard/rutiner");
    revalidatePath("/ansatt/rutiner");
    return { success: true as const, data: folder };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke opprette mappe";
    if (message.includes("Unique constraint")) {
      return { success: false as const, error: "En mappe med dette navnet finnes allerede" };
    }
    return { success: false as const, error: message };
  }
}

export async function renameRoutineFolder(id: string, name: string) {
  try {
    const context = await requirePermission("canCreateDocuments");
    const trimmed = name.trim();
    if (!trimmed) return { success: false as const, error: "Mappenavn kan ikke være tomt" };
    const existing = await prisma.routineFolder.findFirst({
      where: { id, tenantId: context.tenantId },
      select: { id: true },
    });
    if (!existing) return { success: false as const, error: "Mappe ikke funnet" };
    const folder = await prisma.routineFolder.update({
      where: { id },
      data: { name: trimmed },
    });
    revalidatePath("/dashboard/rutiner");
    revalidatePath("/ansatt/rutiner");
    return { success: true as const, data: folder };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke gi mappen nytt navn";
    if (message.includes("Unique constraint")) {
      return { success: false as const, error: "En mappe med dette navnet finnes allerede" };
    }
    return { success: false as const, error: message };
  }
}

export async function deleteRoutineFolder(id: string) {
  try {
    const context = await requirePermission("canCreateDocuments");
    const existing = await prisma.routineFolder.findFirst({
      where: { id, tenantId: context.tenantId },
      include: { _count: { select: { routines: true } } },
    });
    if (!existing) return { success: false as const, error: "Mappe ikke funnet" };
    if (existing._count.routines > 0) {
      return { success: false as const, error: "Mappen må være tom før den kan slettes" };
    }
    await prisma.routineFolder.delete({ where: { id } });
    revalidatePath("/dashboard/rutiner");
    revalidatePath("/ansatt/rutiner");
    return { success: true as const };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke slette mappe";
    return { success: false as const, error: message };
  }
}

/** IK-HMS § 5 nr. 2: de rutinene gjelder for, skal få vite om endringen. */
export async function notifyCompanyRoutineChanged(input: {
  tenantId: string;
  routineId: string;
  title: string;
  summary?: string | null;
  actorUserId: string;
  status: RoutineStatus;
}) {
  if (input.status !== RoutineStatus.ACTIVE && input.status !== RoutineStatus.ARCHIVED) return;

  const [links, departments, members] = await Promise.all([
    prisma.routineDepartment.findMany({
      where: { routineId: input.routineId },
      select: { departmentId: true },
    }),
    prisma.department.findMany({
      where: { tenantId: input.tenantId },
      select: { id: true, parentId: true, leaderId: true, safetyRepresentativeId: true },
    }),
    prisma.userTenant.findMany({
      where: {
        tenantId: input.tenantId,
        userId: { not: input.actorUserId },
      },
      select: {
        userId: true,
        role: true,
        extraRoles: true,
        departmentId: true,
        isChiefSafetyRep: true,
      },
    }),
  ]);

  const linkedDepartmentIds = links.map((link) => link.departmentId);
  const recipients = members.filter((member) =>
    routineAppliesToMember({
      linkedDepartmentIds,
      departments,
      userId: member.userId,
      ownDepartmentId: member.departmentId,
      seesAll:
        getPermissions(member.role, member.extraRoles).canManageRoutines || member.isChiefSafetyRep,
    }),
  );

  const archived = input.status === RoutineStatus.ARCHIVED;
  const summary = input.summary?.trim();
  const message = archived
    ? `«${input.title}» er arkivert og gjelder ikke lenger.`
    : `«${input.title}» er endret.${summary ? ` ${summary}` : " Les den oppdaterte rutinen."}`;

  await Promise.all(
    recipients.map((member) =>
      createNotification({
        tenantId: input.tenantId,
        userId: member.userId,
        type: NotificationType.ROUTINE_CHANGED,
        title: archived ? "Rutine arkivert" : "Rutine er endret",
        message,
        link:
          member.role === Role.ANSATT
            ? `/ansatt/rutiner/${input.routineId}`
            : `/dashboard/rutiner/${input.routineId}`,
      }),
    ),
  );
}

async function notifyLeadersAndHms(
  tenantId: string,
  title: string,
  message: string,
  link: string
) {
  const recipients = await prisma.userTenant.findMany({
    where: {
      tenantId,
      role: {
        in: [Role.ADMIN, Role.HMS, Role.HMS_KOORDINATOR, Role.LEDER],
      },
    },
    select: { userId: true },
    distinct: ["userId"],
  });

  await Promise.all(
    recipients.map((recipient) =>
      createNotification({
        tenantId,
        userId: recipient.userId,
        type: NotificationType.ROUTINE_REVIEW_DUE,
        title,
        message,
        link,
      })
    )
  );
}

export async function listRecommendedRoutineTemplates(input: RoutineTemplateListInput = {}) {
  try {
    await ensureGlobalRoutineTemplateLibrarySeeded();
    const context = await requirePermission("canReadDocuments");
    const query = normalizeQuery(input.query);
    const tenantIndustry = await getTenantIndustry(context.tenantId);

    const templates = await prisma.routineTemplate.findMany({
      where: {
        OR: [{ tenantId: context.tenantId }, { isGlobal: true }],
        isActive: input.includeInactive ? undefined : true,
        category: input.category || undefined,
        title: query ? { contains: query } : undefined,
      },
      orderBy: [{ isGlobal: "desc" }, { createdAt: "desc" }],
    });

    const filteredTemplates = templates.filter((template) =>
      matchesIndustryScope(template.industryScope, tenantIndustry)
    );

    return { success: true, data: filteredTemplates };
  } catch (error: any) {
    console.error("listRecommendedRoutineTemplates error:", error);
    return { success: false, error: error.message || "Kunne ikke hente anbefalte rutinemaler" };
  }
}

export async function listAllRoutineTemplates(input: RoutineTemplateListInput = {}) {
  try {
    await ensureGlobalRoutineTemplateLibrarySeeded();
    const context = await requirePermission("canReadDocuments");
    const query = normalizeQuery(input.query);

    const templates = await prisma.routineTemplate.findMany({
      where: {
        OR: [{ tenantId: context.tenantId }, { isGlobal: true }],
        isActive: input.includeInactive ? undefined : true,
        category: input.category || undefined,
        title: query ? { contains: query } : undefined,
      },
      orderBy: [{ isGlobal: "desc" }, { createdAt: "desc" }],
    });

    return { success: true, data: templates };
  } catch (error: any) {
    console.error("listAllRoutineTemplates error:", error);
    return { success: false, error: error.message || "Kunne ikke hente rutinemaler" };
  }
}

const employeeVisibleRoutineStatuses: RoutineStatus[] = [RoutineStatus.ACTIVE, RoutineStatus.NEEDS_REVIEW];

export async function listTenantRoutines(
  query?: string,
  options?: { forEmployee?: boolean }
) {
  try {
    const context = await requirePermission("canReadDocuments");
    const normalizedQuery = normalizeQuery(query);

    const routines = await prisma.routine.findMany({
      where: {
        tenantId: context.tenantId,
        ...(options?.forEmployee
          ? { status: { in: employeeVisibleRoutineStatuses } }
          : {}),
        title: normalizedQuery ? { contains: normalizedQuery } : undefined,
      },
      include: {
        responsibleUser: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        template: {
          select: {
            id: true,
            title: true,
            isGlobal: true,
            industryScope: true,
          },
        },
        folder: {
          select: { id: true, name: true },
        },
        departmentLinks: {
          select: {
            departmentId: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    });

    if (!options?.forEmployee) {
      return { success: true, data: routines };
    }

    const access = await loadMemberRoutineAccess(
      context.tenantId,
      context.userId,
      context.permissions.canManageRoutines,
    );
    const visible = access.seesAll
      ? routines
      : routines.filter((routine) =>
          memberCanReadRoutine(
            access,
            routine.departmentLinks.map((link) => link.departmentId),
          ),
        );

    return { success: true, data: visible };
  } catch (error: any) {
    console.error("listTenantRoutines error:", error);
    return { success: false, error: error.message || "Kunne ikke hente rutiner" };
  }
}

export async function getRoutineById(
  routineId: string,
  options?: { forEmployee?: boolean }
) {
  try {
    const context = await requirePermission("canReadDocuments");

    const routine = await prisma.routine.findFirst({
      where: {
        id: routineId,
        tenantId: context.tenantId,
        ...(options?.forEmployee
          ? { status: { in: employeeVisibleRoutineStatuses } }
          : {}),
      },
      include: {
        responsibleUser: {
          select: { id: true, name: true, email: true },
        },
        template: true,
        departmentLinks: {
          select: {
            departmentId: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!routine) {
      return { success: false, error: "Rutine ikke funnet" };
    }

    if (options?.forEmployee) {
      const access = await loadMemberRoutineAccess(
        context.tenantId,
        context.userId,
        context.permissions.canManageRoutines,
      );
      const visible = memberCanReadRoutine(
        access,
        routine.departmentLinks.map((link) => link.departmentId),
      );
      if (!visible) {
        return { success: false, error: "Rutine ikke funnet" };
      }
    }

    return {
      success: true,
      data: {
        ...routine,
        content: mergeMissingRoutineFigures(routine.content, routine.template?.content),
      },
    };
  } catch (error: any) {
    console.error("getRoutineById error:", error);
    return { success: false, error: error.message || "Kunne ikke hente rutine" };
  }
}

export async function createRoutineFromTemplate(templateId: string) {
  try {
    const context = await requirePermission("canCreateDocuments");

    const template = await prisma.routineTemplate.findFirst({
      where: {
        id: templateId,
        OR: [{ tenantId: context.tenantId }, { isGlobal: true }],
        isActive: true,
      },
    });

    if (!template) {
      return { success: false, error: "Rutinemal ikke funnet" };
    }

    const existingCount = await prisma.routine.count({
      where: {
        tenantId: context.tenantId,
        title: {
          contains: template.title,
        },
      },
    });

    const title = existingCount === 0 ? template.title : `${template.title} (${existingCount + 1})`;
    const folderId = await ensureFolderForCategory(context.tenantId, template.category);

    const routine = await prisma.routine.create({
      data: {
        tenantId: context.tenantId,
        templateId: template.id,
        title,
        description: template.description,
        category: template.category,
        folderId,
        content: template.content,
        legalReference: template.legalReference,
        createdBy: context.userId,
      },
    });

    const changeNumber = await generateChangeNumber(context.tenantId);
    await prisma.routineVersion.create({
      data: {
        routineId: routine.id,
        versionNumber: 1,
        changeNumber,
        changeSummary: `Rutine opprettet fra mal: ${template.title}`,
        content: template.content ?? {},
        legalReference: template.legalReference,
        changedById: context.userId,
      },
    });

    AuditLog.log(context.tenantId, context.userId, "ROUTINE_CREATED", "Routine", routine.id, { title: routine.title, templateId: template.id }).catch(() => {});

    revalidatePath("/dashboard/rutiner");
    revalidatePath("/dashboard/rutiner/maler");
    triggerRealtimeEvent(context.tenantId, "routine-updated");
    return { success: true, data: routine };
  } catch (error: any) {
    console.error("createRoutineFromTemplate error:", error);
    return { success: false, error: error.message || "Kunne ikke opprette rutine fra mal" };
  }
}

export async function createBlankRoutine(input?: {
  title?: string;
  description?: string | null;
  documentKind?: RoutineDocumentKind;
}) {
  try {
    const context = await requirePermission("canCreateDocuments");
    const title = (input?.title ?? "Ny rutine").trim() || "Ny rutine";
    const description = input?.description?.trim() || null;
    const documentKind =
      input?.documentKind === RoutineDocumentKind.PROSEDYRE
        ? RoutineDocumentKind.PROSEDYRE
        : RoutineDocumentKind.RUTINE;
    const content = emptyRoutineContent();

    const routine = await prisma.routine.create({
      data: {
        tenantId: context.tenantId,
        title,
        description,
        documentKind,
        content,
        status: RoutineStatus.DRAFT,
        createdBy: context.userId,
      },
    });

    const changeNumber = await generateChangeNumber(context.tenantId);
    await prisma.routineVersion.create({
      data: {
        routineId: routine.id,
        versionNumber: 1,
        changeNumber,
        changeSummary: "Rutine opprettet",
        content,
        changedById: context.userId,
      },
    });

    AuditLog.log(context.tenantId, context.userId, "ROUTINE_CREATED", "Routine", routine.id, {
      title: routine.title,
    }).catch(() => {});

    revalidatePath("/dashboard/rutiner");
    triggerRealtimeEvent(context.tenantId, "routine-updated");
    return { success: true as const, data: routine };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke opprette rutine";
    return { success: false as const, error: message };
  }
}

export async function updateRoutine(input: RoutineUpdateInput) {
  try {
    const context = await requirePermission("canCreateDocuments");


    const existing = await prisma.routine.findFirst({
      where: {
        id: input.id,
        tenantId: context.tenantId,
      },
      select: {
        id: true,
        isLockedByGroup: true,
        content: true,
        legalReference: true,
        tenantId: true,
      },
    });

    if (!existing) {
      return { success: false, error: "Rutine ikke funnet" };
    }

    if (existing.isLockedByGroup) {
      return { success: false, error: "Denne rutinen er styrt av konsernet og kan ikke redigeres lokalt" };
    }

    const changeScope = parseRoutineChangeScope(input.changeScope);
    let mocId: string | null = null;
    if (routineChangeRequiresApprovedMoc(changeScope)) {
      const candidateId = input.mocId?.trim() ?? "";
      if (!candidateId) {
        return {
          success: false,
          error: "Vesentlig endring krever en godkjent endringssak før rutinen får ny versjon.",
        };
      }
      const moc = await prisma.managementOfChange.findFirst({
        where: { id: candidateId, tenantId: context.tenantId },
        select: { id: true, status: true },
      });
      if (!moc || !approvedMocCoversRoutineChange(moc.status)) {
        return {
          success: false,
          error: "Endringssaken må være godkjent før den vesentlige rutineendringen publiseres.",
        };
      }
      mocId = moc.id;
    }

    const departmentIds = input.departmentIds
      ? [...new Set(input.departmentIds.map((id) => id.trim()).filter((id) => id.length > 0))]
      : undefined;
    if (departmentIds) {
      const found = await prisma.department.findMany({
        where: { tenantId: context.tenantId, id: { in: departmentIds } },
        select: { id: true },
      });
      if (found.length !== departmentIds.length) {
        return { success: false, error: "En eller flere avdelinger finnes ikke i virksomheten" };
      }
    }

    const [latestVersion, changeNumber] = await Promise.all([
      prisma.routineVersion.findFirst({
        where: { routineId: input.id },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      }),
      generateChangeNumber(existing.tenantId),
    ]);

    const nextVersionNumber = (latestVersion?.versionNumber ?? 0) + 1;

    const [routine] = await prisma.$transaction([
      prisma.routine.update({
        where: { id: input.id },
        data: {
          title: input.title,
          description: input.description,
          category: input.category,
          ...(input.folderId !== undefined ? { folderId: input.folderId } : {}),
          ...(input.documentKind !== undefined ? { documentKind: input.documentKind } : {}),
          content: input.content as any,
          legalReference: input.legalReference,
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.reviewIntervalMonths !== undefined
            ? { reviewIntervalMonths: input.reviewIntervalMonths }
            : {}),
          ...(input.nextReviewAt !== undefined ? { nextReviewAt: input.nextReviewAt } : {}),
          ...(input.lastReviewedAt !== undefined ? { lastReviewedAt: input.lastReviewedAt } : {}),
          updatedBy: context.userId,
        },
      }),
      prisma.routineVersion.create({
        data: {
          routineId: input.id,
          versionNumber: nextVersionNumber,
          changeNumber,
          changeSummary: input.changeSummary?.trim() || "Rutine oppdatert",
          changeReason: input.changeReason?.trim() || null,
          changeScope,
          mocId,
          content: (input.content ?? existing.content ?? {}) as object,
          legalReference: input.legalReference ?? existing.legalReference,
          changedById: context.userId,
        },
      }),
      ...(departmentIds
        ? [
            prisma.routineDepartment.deleteMany({ where: { routineId: input.id } }),
            ...(departmentIds.length > 0
              ? [
                  prisma.routineDepartment.createMany({
                    data: departmentIds.map((departmentId) => ({
                      routineId: input.id,
                      departmentId,
                    })),
                  }),
                ]
              : []),
          ]
        : []),
    ]);

    if (mocId) {
      await prisma.mocRoutineLink.upsert({
        where: { mocId_routineId: { mocId, routineId: input.id } },
        create: { mocId, routineId: input.id },
        update: {},
      });
    }

    AuditLog.log(context.tenantId, context.userId, "ROUTINE_UPDATED", "Routine", input.id, { changeSummary: input.changeSummary, changeNumber, versionNumber: nextVersionNumber, changeScope, mocId }).catch(() => {});

    revalidatePath("/dashboard/rutiner");
    revalidatePath(`/dashboard/rutiner/${routine.id}`);
    triggerRealtimeEvent(context.tenantId, "routine-updated");

    onRoutineUpdated(context.tenantId, routine.id).catch(() => {});
    notifyCompanyRoutineChanged({
      tenantId: context.tenantId,
      routineId: routine.id,
      title: routine.title,
      summary: input.changeSummary,
      actorUserId: context.userId,
      status: routine.status,
    }).catch((error) => console.error("Routine change notification error:", error));

    return { success: true, data: routine };
  } catch (error: any) {
    console.error("updateRoutine error:", error);
    return { success: false, error: error.message || "Kunne ikke oppdatere rutine" };
  }
}

export async function assignRoutineResponsible(routineId: string, responsibleUserId: string) {
  try {
    const context = await requirePermission("canCreateDocuments");

    const [routine, member] = await Promise.all([
      prisma.routine.findFirst({
        where: {
          id: routineId,
          tenantId: context.tenantId,
        },
      }),
      prisma.userTenant.findUnique({
        where: {
          userId_tenantId: {
            userId: responsibleUserId,
            tenantId: context.tenantId,
          },
        },
      }),
    ]);

    if (!routine) {
      return { success: false, error: "Rutine ikke funnet" };
    }
    if (!member) {
      return { success: false, error: "Ansvarlig bruker er ikke medlem i virksomheten" };
    }

    const updated = await prisma.routine.update({
      where: { id: routineId },
      data: {
        responsibleId: responsibleUserId,
        updatedBy: context.userId,
      },
    });

    await createNotification({
      tenantId: context.tenantId,
      userId: responsibleUserId,
      type: NotificationType.ROUTINE_ASSIGNED,
      title: "Ny rutine tildelt",
      message: `Du er satt som ansvarlig for rutinen "${updated.title}".`,
      link: `/dashboard/rutiner/${updated.id}`,
    });

    revalidatePath(`/dashboard/rutiner/${updated.id}`);
    triggerRealtimeEvent(context.tenantId, "routine-updated");
    return { success: true, data: updated };
  } catch (error: any) {
    console.error("assignRoutineResponsible error:", error);
    return { success: false, error: error.message || "Kunne ikke tildele ansvarlig" };
  }
}

export async function scheduleRoutineFollowUp(
  routineId: string,
  nextReviewAt: Date,
  reviewIntervalMonths?: number
) {
  try {
    const context = await requirePermission("canCreateDocuments");

    const routine = await prisma.routine.findFirst({
      where: {
        id: routineId,
        tenantId: context.tenantId,
      },
    });

    if (!routine) {
      return { success: false, error: "Rutine ikke funnet" };
    }

    const updated = await prisma.routine.update({
      where: { id: routineId },
      data: {
        nextReviewAt,
        reviewIntervalMonths: reviewIntervalMonths ?? routine.reviewIntervalMonths,
        status: RoutineStatus.ACTIVE,
        updatedBy: context.userId,
      },
    });

    await notifyLeadersAndHms(
      context.tenantId,
      "Revisjonsfrist oppdatert",
      `Rutinen "${updated.title}" har fått ny dato for neste revisjon.`,
      `/dashboard/rutiner/${updated.id}`
    );

    revalidatePath("/dashboard/rutiner");
    revalidatePath(`/dashboard/rutiner/${updated.id}`);
    triggerRealtimeEvent(context.tenantId, "routine-updated");
    return { success: true, data: updated };
  } catch (error: any) {
    console.error("scheduleRoutineFollowUp error:", error);
    return { success: false, error: error.message || "Kunne ikke planlegge oppfolging" };
  }
}

export async function createRoutineTemplate(input: {
  title: string;
  description?: string;
  category?: string;
  content?: unknown;
  legalReference?: string;
  isGlobal?: boolean;
  industryScope?: string[];
}) {
  try {
    const context = await requirePermission("canCreateDocuments");

    const template = await prisma.routineTemplate.create({
      data: {
        tenantId: input.isGlobal ? null : context.tenantId,
        title: input.title,
        description: input.description,
        category: input.category,
        content: input.content as any,
        legalReference: input.legalReference,
        isGlobal: !!input.isGlobal,
        industryScope: toIndustryScopeJson(input.industryScope),
        createdBy: context.userId,
      },
    });

    revalidatePath("/dashboard/rutiner/maler");
    triggerRealtimeEvent(context.tenantId, "routine-updated");
    return { success: true, data: template };
  } catch (error: any) {
    console.error("createRoutineTemplate error:", error);
    return { success: false, error: error.message || "Kunne ikke opprette rutinemal" };
  }
}

export async function getRoutineVersions(routineId: string) {
  try {
    const context = await requirePermission("canReadDocuments");

    const routine = await prisma.routine.findFirst({
      where: { id: routineId, tenantId: context.tenantId },
      select: { id: true },
    });

    if (!routine) {
      return { success: false, error: "Rutine ikke funnet" };
    }

    const versions = await prisma.routineVersion.findMany({
      where: { routineId },
      orderBy: { versionNumber: "desc" },
      select: {
        id: true,
        versionNumber: true,
        changeNumber: true,
        changeSummary: true,
        changeReason: true,
        legalReference: true,
        createdAt: true,
        changedBy: {
          select: { id: true, name: true },
        },
      },
    });

    return { success: true, data: versions };
  } catch (error: any) {
    console.error("getRoutineVersions error:", error);
    return { success: false, error: error.message || "Kunne ikke hente versjonshistorikk" };
  }
}

export async function getRoutineVersion(versionId: string) {
  try {
    const context = await requirePermission("canReadDocuments");

    const version = await prisma.routineVersion.findFirst({
      where: {
        id: versionId,
        routine: { tenantId: context.tenantId },
      },
      include: {
        changedBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!version) {
      return { success: false, error: "Versjon ikke funnet" };
    }

    return { success: true, data: version };
  } catch (error: any) {
    console.error("getRoutineVersion error:", error);
    return { success: false, error: error.message || "Kunne ikke hente versjon" };
  }
}

export async function deleteRoutine(routineId: string) {
  const context = await requirePermission("canCreateDocuments");
  const { tenantId } = context;

  const routine = await prisma.routine.findFirst({
    where: { id: routineId, tenantId },
    include: {
      relatedIncidents: { select: { id: true }, take: 1 },
    },
  });

  if (!routine) {
    return { success: false, error: "Rutine ikke funnet" };
  }

  if (routine.relatedIncidents.length > 0) {
    return {
      success: false,
      error: "Kan ikke slette rutine som er koblet til avvik. Arkiver den i stedet.",
    };
  }

  await prisma.$transaction([
    prisma.routineVersion.deleteMany({ where: { routineId } }),
    prisma.riskRoutineLink.deleteMany({ where: { routineId } }),
    prisma.routine.delete({ where: { id: routineId } }),
  ]);

  AuditLog.log(tenantId, context.userId, "ROUTINE_DELETED", "Routine", routineId, { title: routine.title }).catch(() => {});

  revalidatePath("/dashboard/rutiner");
  triggerRealtimeEvent(tenantId, "routine-updated");
  return { success: true };
}
