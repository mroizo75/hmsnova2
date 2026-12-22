import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { deleteTenantFiles } from "@/lib/storage";

type Tx = Prisma.TransactionClient;

async function deleteRestrictingTenantRows(tx: Tx, tenantIds: string[]) {
  if (tenantIds.length === 0) return;

  const tenantIn = { in: tenantIds };

  // WellbeingRound.formTemplate er Restrict, så runden må bort før tenant-cascade treffer skjemaet.
  await tx.wellbeingRound.deleteMany({ where: { tenantId: tenantIn } });
  await tx.checklistRun.deleteMany({ where: { tenantId: tenantIn } });
  await tx.checklist.deleteMany({ where: { tenantId: tenantIn } });
  await tx.projectDrawing.deleteMany({ where: { tenantId: tenantIn } });
  await tx.assignment.deleteMany({ where: { tenantId: tenantIn } });
  await tx.projectInvoice.deleteMany({ where: { tenantId: tenantIn } });
  await tx.constructionRosterDailyCheck.deleteMany({ where: { tenantId: tenantIn } });
  await tx.equipmentPreUseCheck.deleteMany({ where: { tenantId: tenantIn } });
  await tx.supportTicket.deleteMany({ where: { tenantId: tenantIn } });
  await tx.satisfactionSurvey.deleteMany({ where: { tenantId: tenantIn } });
  await tx.supplierEvaluation.deleteMany({ where: { tenantId: tenantIn } });
  await tx.supplierAssessment.deleteMany({ where: { tenantId: tenantIn } });
  await tx.supplierDocument.deleteMany({ where: { tenantId: tenantIn } });
  await tx.supplierFormTemplate.deleteMany({ where: { tenantId: tenantIn } });
  await tx.qmsProcess.deleteMany({ where: { tenantId: tenantIn } });
  await tx.project.deleteMany({ where: { tenantId: tenantIn } });
  await tx.incidentComment.deleteMany({ where: { incident: { tenantId: tenantIn } } });
  await tx.risk.deleteMany({ where: { tenantId: tenantIn } });
  await tx.employeeReview.deleteMany({ where: { tenantId: tenantIn } });
  await tx.handbookSignature.deleteMany({ where: { handbook: { tenantId: tenantIn } } });
  await tx.routineVersion.deleteMany({ where: { routine: { tenantId: tenantIn } } });
  await tx.personnelDocument.deleteMany({ where: { tenantId: tenantIn } });
  await tx.hazardousWasteDelivery.deleteMany({ where: { tenantId: tenantIn } });
  await tx.managementOfChange.deleteMany({ where: { tenantId: tenantIn } });
}

async function findFallbackUserId(tx: Tx, excludeIds: string[]) {
  const fallback = await tx.user.findFirst({
    where: {
      isSuperAdmin: true,
      ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  return fallback?.id ?? null;
}

async function detachUsersFromRestrictingRecords(tx: Tx, userIds: string[], fallbackUserId: string) {
  if (userIds.length === 0) return;

  const userIn = { in: userIds };
  const reassign = { createdById: fallbackUserId };

  await tx.assignment.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.checklist.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.productUpdate.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.project.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.projectDrawing.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.projectInvoice.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.qmsProcess.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.satisfactionSurvey.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.supplierAssessment.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.supplierDocument.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.supportTicket.updateMany({ where: { createdById: userIn }, data: reassign });
  await tx.wellbeingRound.updateMany({ where: { createdById: userIn }, data: reassign });

  await tx.checklistRun.updateMany({
    where: { submittedById: userIn },
    data: { submittedById: fallbackUserId },
  });
  await tx.projectDrawingRevision.updateMany({
    where: { uploadedById: userIn },
    data: { uploadedById: fallbackUserId },
  });
  await tx.constructionRosterDailyCheck.updateMany({
    where: { checkedById: userIn },
    data: { checkedById: fallbackUserId },
  });
  await tx.equipmentPreUseCheck.updateMany({
    where: { performedById: userIn },
    data: { performedById: fallbackUserId },
  });
  await tx.supplierEvaluation.updateMany({
    where: { evaluatedById: userIn },
    data: { evaluatedById: fallbackUserId },
  });
  await tx.supplierFormTemplate.updateMany({
    where: { updatedById: userIn },
    data: { updatedById: fallbackUserId },
  });
  await tx.supportMessage.updateMany({
    where: { senderUserId: userIn },
    data: { senderUserId: fallbackUserId },
  });
  await tx.incidentComment.updateMany({
    where: { authorId: userIn },
    data: { authorId: fallbackUserId },
  });
  await tx.risk.updateMany({
    where: { ownerId: userIn },
    data: { ownerId: fallbackUserId },
  });
  await tx.employeeReview.updateMany({
    where: { reviewerId: userIn },
    data: { reviewerId: fallbackUserId },
  });
  await tx.personnelDocument.updateMany({
    where: { uploadedById: userIn },
    data: { uploadedById: fallbackUserId },
  });
  await tx.hazardousWasteDelivery.updateMany({
    where: { declaredById: userIn },
    data: { declaredById: fallbackUserId },
  });
  await tx.managementOfChange.updateMany({
    where: { proposedById: userIn },
    data: { proposedById: fallbackUserId },
  });
  await tx.routineVersion.updateMany({
    where: { changedById: userIn },
    data: { changedById: fallbackUserId },
  });
  await tx.blogPost.updateMany({
    where: { authorId: userIn },
    data: { authorId: fallbackUserId },
  });
  await tx.invoiceExport.updateMany({
    where: { exportedById: userIn },
    data: { exportedById: fallbackUserId },
  });
  await tx.corporateGroupMessage.updateMany({
    where: { authorId: userIn },
    data: { authorId: fallbackUserId },
  });

  await tx.handbookSignature.deleteMany({ where: { userId: userIn } });
  await tx.corporateGroupMessageReceipt.deleteMany({ where: { userId: userIn } });
}

async function userIdsBlockedByIdentityRecords(tx: Tx, userIds: string[]) {
  if (userIds.length === 0) return [];

  const userIn = { in: userIds };
  const [assignments, reviews] = await Promise.all([
    tx.assignment.findMany({
      where: { userId: userIn },
      select: { userId: true },
    }),
    tx.employeeReview.findMany({
      where: { employeeId: userIn },
      select: { employeeId: true },
    }),
  ]);

  return [...new Set([...assignments.map((row) => row.userId), ...reviews.map((row) => row.employeeId)])];
}

async function deleteOrphanUsers(tx: Tx, candidateUserIds: string[]) {
  if (candidateUserIds.length === 0) return 0;

  const orphans = await tx.user.findMany({
    where: {
      id: { in: candidateUserIds },
      isSuperAdmin: false,
      isSupport: false,
      tenants: { none: {} },
      corporateGroupMemberships: { none: {} },
    },
    select: { id: true },
  });
  const orphanIds = orphans.map((user) => user.id);
  if (orphanIds.length === 0) return 0;

  const fallbackUserId = await findFallbackUserId(tx, orphanIds);
  if (!fallbackUserId) return 0;

  await detachUsersFromRestrictingRecords(tx, orphanIds, fallbackUserId);

  const blockedIds = await userIdsBlockedByIdentityRecords(tx, orphanIds);
  const deletableIds = orphanIds.filter((id) => !blockedIds.includes(id));
  if (deletableIds.length === 0) return 0;

  const deletedUsers = await tx.user.deleteMany({
    where: {
      id: { in: deletableIds },
      isSuperAdmin: false,
      isSupport: false,
      tenants: { none: {} },
      corporateGroupMemberships: { none: {} },
    },
  });

  return deletedUsers.count;
}

async function deleteTenantRecords(tx: Tx, tenantIds: string[]) {
  await deleteRestrictingTenantRows(tx, tenantIds);

  for (const tenantId of tenantIds) {
    await tx.tenant.delete({ where: { id: tenantId } });
  }
}

/** Sletter bedrifter, filene deres og brukerkontoer som ikke lenger hører til en bedrift. */
export async function purgeTenants(tenantIds: string[]) {
  const uniqueIds = [...new Set(tenantIds)];
  if (uniqueIds.length === 0) return;

  const links = await prisma.userTenant.findMany({
    where: { tenantId: { in: uniqueIds } },
    select: { userId: true },
  });
  const candidateUserIds = [...new Set(links.map((link) => link.userId))];

  for (const tenantId of uniqueIds) {
    await deleteTenantFiles(tenantId);
  }

  await prisma.$transaction(
    async (tx) => {
      await deleteTenantRecords(tx, uniqueIds);
      await deleteOrphanUsers(tx, candidateUserIds);
    },
    { maxWait: 15_000, timeout: 300_000 },
  );
}

export async function deleteTenantsInTransaction(tx: Prisma.TransactionClient, tenantIds: string[]) {
  await deleteTenantRecords(tx, [...new Set(tenantIds)]);
}

export async function deleteOrphanUsersInTransaction(
  tx: Prisma.TransactionClient,
  candidateUserIds: string[],
) {
  return deleteOrphanUsers(tx, [...new Set(candidateUserIds)]);
}

export async function purgeTenantsInTransaction(
  tx: Prisma.TransactionClient,
  tenantIds: string[],
  candidateUserIds: string[],
) {
  await deleteTenantsInTransaction(tx, tenantIds);
  return deleteOrphanUsersInTransaction(tx, candidateUserIds);
}
