"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { requireCorporateGroupContext, requireTenantInGroup, hasGroupPermission } from "@/lib/corporate-group-context";
import { prisma } from "@/lib/db";
import { getPermissions } from "@/lib/permissions";
import { giveEcoFormsToTenant } from "@/server/eco-lighthouse-forms";

type ActionResult = { success: true; created: number } | { success: false; error: string };

export async function giveEcoFormsToOwnTenant(): Promise<ActionResult> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !session.user.tenantId) {
      return { success: false, error: "Ikke autentisert" };
    }
    const membership = await prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId: session.user.id, tenantId: session.user.tenantId } },
      select: { role: true, extraRoles: true },
    });
    if (!membership) return { success: false, error: "Ingen tilgang" };
    const permissions = getPermissions(membership.role, membership.extraRoles);
    if (!permissions.canUpdateEnvironment) {
      return { success: false, error: "Du kan ikke legge inn miljøskjemaene" };
    }

    const created = await giveEcoFormsToTenant(session.user.tenantId, session.user.id);
    revalidatePath("/dashboard/environment/miljofyrtarn");
    revalidatePath("/dashboard/forms");
    return { success: true, created };
  } catch {
    return { success: false, error: "Skjemaene ble ikke lagt inn" };
  }
}

export async function giveEcoFormsToClient(tenantId: string): Promise<ActionResult> {
  try {
    const context = await requireCorporateGroupContext();
    if (!hasGroupPermission(context.groupRole, "canDistributeContent")) {
      return { success: false, error: "Du kan ikke gi skjemaer til bedriften" };
    }
    await requireTenantInGroup(context.groupId, tenantId);
    const created = await giveEcoFormsToTenant(tenantId, context.userId);
    revalidatePath(`/konsern/bedrifter/${tenantId}/miljofyrtarn`);
    revalidatePath("/konsern");
    return { success: true, created };
  } catch {
    return { success: false, error: "Skjemaene ble ikke gitt til bedriften" };
  }
}
