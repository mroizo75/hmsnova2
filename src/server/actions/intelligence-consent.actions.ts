"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getRequiredTenantContext } from "@/lib/tenant-context";

export async function getIntelligenceConsent() {
  const { tenantId } = await getRequiredTenantContext();

  const consent = await prisma.intelligenceConsent.findUnique({
    where: { tenantId },
  });

  // Default: opted-in for grov statistikk (ingen rad = deltar). Mønsterlæring er opt-in.
  return consent ?? {
    optedIn: true,
    optedInAt: null,
    optedOutAt: null,
    patternLearningOptedIn: false,
    patternLearningOptedInAt: null,
    patternLearningOptedOutAt: null,
  };
}

export async function updateIntelligenceConsent(optIn: boolean): Promise<{ success: boolean; error?: string }> {
  const { tenantId, userId } = await getRequiredTenantContext();

  const userTenant = await prisma.userTenant.findFirst({
    where: { tenantId, userId },
  });

  if (!userTenant || userTenant.role !== "ADMIN") {
    return { success: false, error: "Kun administrator kan endre dette" };
  }

  const now = new Date();

  await prisma.intelligenceConsent.upsert({
    where: { tenantId },
    create: {
      tenantId,
      optedIn: optIn,
      optedInAt: optIn ? now : null,
      optedOutAt: optIn ? null : now,
    },
    update: {
      optedIn: optIn,
      optedInAt: optIn ? now : undefined,
      optedOutAt: optIn ? undefined : now,
      ...(optIn
        ? {}
        : {
            patternLearningOptedIn: false,
            patternLearningOptedOutAt: now,
          }),
    },
  });

  revalidatePath("/dashboard/settings");
  return { success: true };
}

export async function updatePatternLearningConsent(
  optIn: boolean,
): Promise<{ success: boolean; error?: string }> {
  const { tenantId, userId } = await getRequiredTenantContext();

  const userTenant = await prisma.userTenant.findFirst({
    where: { tenantId, userId },
  });

  if (!userTenant || userTenant.role !== "ADMIN") {
    return { success: false, error: "Kun administrator kan endre dette" };
  }

  const existing = await prisma.intelligenceConsent.findUnique({ where: { tenantId } });
  if (optIn && existing?.optedIn === false) {
    return { success: false, error: "Mønsterlæring krever at bransjestatistikk er slått på" };
  }

  const now = new Date();
  await prisma.intelligenceConsent.upsert({
    where: { tenantId },
    create: {
      tenantId,
      optedIn: true,
      optedInAt: now,
      patternLearningOptedIn: optIn,
      patternLearningOptedInAt: optIn ? now : null,
      patternLearningOptedOutAt: optIn ? null : now,
    },
    update: {
      patternLearningOptedIn: optIn,
      patternLearningOptedInAt: optIn ? now : undefined,
      patternLearningOptedOutAt: optIn ? undefined : now,
    },
  });

  revalidatePath("/dashboard/settings");
  return { success: true };
}
