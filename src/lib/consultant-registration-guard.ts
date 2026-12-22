import { prisma } from "@/lib/db";

export async function canHaveMultipleTenantsForRegistration(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isSuperAdmin: true, isSupport: true },
  });
  if (user?.isSuperAdmin || user?.isSupport) return true;

  const groupMembership = await prisma.corporateGroupUser.findFirst({
    where: {
      userId,
      group: { kind: "CONSULTANT", consultantApproved: true },
    },
    select: { id: true },
  });
  return Boolean(groupMembership);
}
