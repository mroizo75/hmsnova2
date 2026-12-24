/**
 * Når en lovendring publiseres, skal berørte rutiner merkes for revisjon,
 * få historikk og de rutinene gjelder for skal varsles.
 *
 * Hjemmel:
 *   IK-HMS § 5 nr. 1: oversikt over gjeldende krav
 *   IK-HMS § 5 nr. 2: arbeidstakere skal medvirke og informeres
 *   IK-HMS § 5 nr. 7: internkontrollen skal dokumenteres
 */

import { NotificationType, Role, RoutineStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AuditLog } from "@/lib/audit-log";
import { generateChangeNumber } from "@/lib/change-number";
import { getPermissions } from "@/lib/permissions";
import { routineAppliesToMember } from "@/lib/routine-department-scope";
import { routineIsAffectedByLawChange } from "@/lib/law-change-routine";
import { tenantIsAffected } from "@/lib/law-change-match";
import { createNotification, notifyUsersByRoles } from "@/server/actions/notification.actions";

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

async function notifyRoutineNeedsLawReview(input: {
  tenantId: string;
  routineId: string;
  title: string;
  summary: string;
  actorUserId: string;
}) {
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

  await Promise.all(
    recipients.map((member) =>
      createNotification({
        tenantId: input.tenantId,
        userId: member.userId,
        type: NotificationType.ROUTINE_CHANGED,
        title: "Rutine må gjennomgås etter regelverksendring",
        message: `«${input.title}» må vurderes. ${input.summary}`,
        link:
          member.role === Role.ANSATT
            ? `/ansatt/rutiner/${input.routineId}`
            : `/dashboard/rutiner/${input.routineId}`,
      }),
    ),
  );
}

export async function applyPublishedLawChange(input: {
  changeId: string;
  title: string;
  sourceUrl: string;
  summary: string;
  affectedIndustries: string[];
  matchedKeywords: unknown;
  legalReferenceIds: unknown;
  requirementIds: unknown;
  actorUserId: string;
}): Promise<{ notified: number; routinesFlagged: number }> {
  const industries = input.affectedIndustries.length > 0 ? input.affectedIndustries : ["all"];
  const legalReferenceIds = asStringArray(input.legalReferenceIds);
  const requirementIds = asStringArray(input.requirementIds);
  const keywords = asStringArray(input.matchedKeywords);

  const [tenants, references, requirements] = await Promise.all([
    prisma.tenant.findMany({
      where: { status: { in: ["ACTIVE", "TRIAL"] } },
      select: { id: true, industry: true },
    }),
    legalReferenceIds.length > 0
      ? prisma.legalReference.findMany({
          where: { id: { in: legalReferenceIds } },
          select: { id: true, title: true, paragraphRef: true },
        })
      : Promise.resolve([]),
    requirementIds.length > 0
      ? prisma.regulatoryRequirement.findMany({
          where: { id: { in: requirementIds } },
          select: { id: true, title: true, legalBasis: true, routineCategory: true },
        })
      : Promise.resolve([]),
  ]);

  if (legalReferenceIds.length > 0) {
    await prisma.legalReference.updateMany({
      where: { id: { in: legalReferenceIds } },
      data: { lastVerifiedAt: new Date() },
    });
  }

  const affected = tenants.filter((tenant) => tenantIsAffected(tenant.industry, industries));
  const routineContext = { keywords, references, requirements };
  let routinesFlagged = 0;

  for (const tenant of affected) {
    await notifyUsersByRoles(
      tenant.id,
      [Role.ADMIN, Role.HMS, Role.HMS_KOORDINATOR, Role.LEDER],
      {
        type: "LAW_CHANGE_ALERT",
        title: "Regelverksendring som kan gjelde dere",
        message: `${input.title}. ${input.summary}`,
        link: "/dashboard/juridisk-register",
      },
    );

    const routines = await prisma.routine.findMany({
      where: {
        tenantId: tenant.id,
        status: { in: [RoutineStatus.ACTIVE, RoutineStatus.NEEDS_REVIEW] },
      },
      select: {
        id: true,
        title: true,
        legalReference: true,
        category: true,
        content: true,
        status: true,
      },
    });

    const matchedRoutines = routines.filter((routine) =>
      routineIsAffectedByLawChange(routine, routineContext),
    );

    for (const routine of matchedRoutines) {
      const alreadyLogged = await prisma.routineVersion.findFirst({
        where: {
          routineId: routine.id,
          changeReason: { contains: input.changeId },
        },
        select: { id: true },
      });
      if (alreadyLogged) continue;

      const [latestVersion, changeNumber] = await Promise.all([
        prisma.routineVersion.findFirst({
          where: { routineId: routine.id },
          orderBy: { versionNumber: "desc" },
          select: { versionNumber: true },
        }),
        generateChangeNumber(tenant.id),
      ]);

      await prisma.$transaction([
        prisma.routine.update({
          where: { id: routine.id },
          data: {
            status: RoutineStatus.NEEDS_REVIEW,
            nextReviewAt: new Date(),
            updatedBy: input.actorUserId,
          },
        }),
        prisma.routineVersion.create({
          data: {
            routineId: routine.id,
            versionNumber: (latestVersion?.versionNumber ?? 0) + 1,
            changeNumber,
            changeSummary: `Regelverksendring: ${input.title}. ${input.summary}`,
            changeReason: `IK-HMS § 5 nr. 1 og nr. 7: rutinen må vurderes mot oppdatert regelverk. Kilde: ${input.sourceUrl}. Sak: ${input.changeId}`,
            content: (routine.content ?? {}) as object,
            legalReference: routine.legalReference,
            changedById: input.actorUserId,
          },
        }),
      ]);

      AuditLog.log(tenant.id, input.actorUserId, "ROUTINE_UPDATED", "Routine", routine.id, {
        lawChangeId: input.changeId,
        title: routine.title,
        status: "NEEDS_REVIEW",
      }).catch(() => undefined);

      await notifyRoutineNeedsLawReview({
        tenantId: tenant.id,
        routineId: routine.id,
        title: routine.title,
        summary: input.summary,
        actorUserId: input.actorUserId,
      });

      routinesFlagged += 1;
    }
  }

  return { notified: affected.length, routinesFlagged };
}
