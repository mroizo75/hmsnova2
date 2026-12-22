import { AuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";

export type TenantMembershipResult =
  | { success: true }
  | { success: false; error: string };

export async function listCustomerTenantLocks(userId: string): Promise<Array<{ tenantId: string; tenantName: string }>> {
  const [memberships, consultantGroups] = await Promise.all([
    prisma.userTenant.findMany({
      where: {
        userId,
        isExternalConsultant: false,
      },
      select: {
        tenantId: true,
        tenant: { select: { name: true } },
      },
    }),
    prisma.corporateGroupUser.findMany({
      where: {
        userId,
        group: { kind: "CONSULTANT" },
      },
      select: { groupId: true },
    }),
  ]);

  const homeTenantIds = new Set<string>();
  for (const group of consultantGroups) {
    const home = await prisma.corporateGroupTenant.findFirst({
      where: { groupId: group.groupId, status: "ACTIVE" },
      orderBy: { joinedAt: "asc" },
      select: { tenantId: true },
    });
    if (home) homeTenantIds.add(home.tenantId);
  }

  return memberships
    .filter((membership) => !homeTenantIds.has(membership.tenantId))
    .map((membership) => ({
      tenantId: membership.tenantId,
      tenantName: membership.tenant.name,
    }));
}

export async function removeUserMembershipFromTenant(input: {
  tenantId: string;
  userId: string;
  actorUserId: string;
}): Promise<TenantMembershipResult> {
  const membership = await prisma.userTenant.findUnique({
    where: {
      userId_tenantId: {
        userId: input.userId,
        tenantId: input.tenantId,
      },
    },
    select: {
      id: true,
      role: true,
      isExternalConsultant: true,
      user: { select: { email: true, isSuperAdmin: true } },
    },
  });

  if (!membership) {
    return { success: false, error: "Brukeren er ikke medlem i denne bedriften." };
  }
  if (membership.user.isSuperAdmin) {
    return { success: false, error: "Superadmin kan ikke fjernes fra en bedrift her." };
  }

  // GDPR art. 5 nr. 1 f og art. 32: bedriften må fortsatt ha en administrator som kan styre tilgang.
  if (membership.role === "ADMIN") {
    const otherAdmins = await prisma.userTenant.count({
      where: {
        tenantId: input.tenantId,
        role: "ADMIN",
        userId: { not: input.userId },
      },
    });
    if (otherAdmins === 0) {
      return {
        success: false,
        error: "Bedriften må ha minst én administrator. Inviter eller sett en annen administrator først.",
      };
    }
  }

  await prisma.userTenant.delete({ where: { id: membership.id } });

  await prisma.user.updateMany({
    where: { id: input.userId, lastTenantId: input.tenantId },
    data: { lastTenantId: null, consultantTenantSelectedAt: null },
  });

  await AuditLog.log(
    input.tenantId,
    input.actorUserId,
    membership.isExternalConsultant ? "CONSULTANT_ACCESS_REVOKED" : "USER_REMOVED",
    "User",
    input.userId,
    { email: membership.user.email, role: membership.role },
  );

  return { success: true };
}
