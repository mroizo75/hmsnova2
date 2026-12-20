import { prisma } from "@/lib/db";
import { pathForMember } from "@/lib/employee-portal-path";

export async function notificationPathForUser(
  tenantId: string,
  userId: string,
  dashboardPath: string,
  employeePath: string,
): Promise<string> {
  const membership = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId, tenantId } },
    select: { role: true, extraRoles: true },
  });
  if (!membership) return employeePath;
  return pathForMember(membership, dashboardPath, employeePath);
}
