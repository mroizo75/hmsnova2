"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { removeUserMembershipFromTenant } from "@/lib/tenant-membership";

const removeSchema = z.object({
  tenantId: z.string().min(1),
  userId: z.string().min(1),
});

async function requireSuperAdminActor() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, isSuperAdmin: true },
  });

  if (!user?.isSuperAdmin) return null;
  return user;
}

export async function removeUserFromTenantAsStaff(input: {
  tenantId: string;
  userId: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await requireSuperAdminActor();
    if (!actor) {
      return { success: false, error: "Ingen tilgang" };
    }

    const data = removeSchema.parse(input);
    const result = await removeUserMembershipFromTenant({
      tenantId: data.tenantId,
      userId: data.userId,
      actorUserId: actor.id,
    });
    if (!result.success) return result;

    revalidatePath(`/admin/tenants/${data.tenantId}`);
    revalidatePath("/admin/users");
    revalidatePath("/admin/konsulenter");
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke fjerne brukeren fra bedriften" };
  }
}
