import { prisma } from "@/lib/db";
import {
  COMPETENCE_DIRECTORY_EMAIL_DOMAIN,
  normalizePersonName,
} from "@/lib/competence-directory";

type DirectoryUser = {
  id: string;
  name: string | null;
  email: string;
  password: string | null;
  emailVerified: Date | null;
};

export async function findCompetenceDirectoryUser(
  tenantId: string,
  name: string,
): Promise<{ status: "none" } | { status: "many" } | { status: "one"; user: DirectoryUser }> {
  const normalized = normalizePersonName(name);
  if (!normalized) return { status: "none" };

  const members = await prisma.userTenant.findMany({
    where: {
      tenantId,
      user: { email: { endsWith: `@${COMPETENCE_DIRECTORY_EMAIL_DOMAIN}` } },
    },
    select: {
      displayName: true,
      user: {
        select: { id: true, name: true, email: true, password: true, emailVerified: true },
      },
    },
  });

  const matches = members.filter((member) => {
    return (
      normalizePersonName(member.displayName) === normalized ||
      normalizePersonName(member.user.name) === normalized
    );
  });
  if (matches.length === 0) return { status: "none" };
  if (matches.length > 1) return { status: "many" };
  return { status: "one", user: matches[0].user };
}

/** Flytter importert kompetanse til innloggingen og fjerner registerpersonen. */
export async function moveDirectoryCompetence(
  tenantId: string,
  fromUserId: string,
  toUserId: string,
): Promise<void> {
  await prisma.training.updateMany({
    where: { tenantId, userId: fromUserId },
    data: { userId: toUserId },
  });

  const otherTenants = await prisma.userTenant.count({
    where: { userId: fromUserId, NOT: { tenantId } },
  });
  if (otherTenants === 0) {
    await prisma.user.delete({ where: { id: fromUserId } });
    return;
  }

  await prisma.userTenant.delete({
    where: { userId_tenantId: { userId: fromUserId, tenantId } },
  });
}
