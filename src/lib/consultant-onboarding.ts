import { randomBytes } from "crypto";

import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db";
import { listCustomerTenantLocks } from "@/lib/tenant-membership";
import { ensureConsultantInviteCode } from "@/server/consultant-invite";

export type RegisterConsultantResult =
  | { success: true; userId: string; groupId: string; createdUser: boolean }
  | { success: false; error: string };

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return slug || "konsulent";
}

function generateTempPassword(): string {
  return randomBytes(9).toString("base64url");
}

async function uniqueGroupSlug(base: string): Promise<string> {
  const root = slugify(base);
  let slug = root;
  let suffix = 2;
  while (await prisma.corporateGroup.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${root}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

async function uniqueTenantSlug(base: string): Promise<string> {
  const root = `konsulent-${slugify(base)}`;
  let slug = root;
  let suffix = 2;
  while (await prisma.tenant.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${root}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

async function ensureConsultantShellTenant(input: {
  groupId: string;
  companyName: string;
  orgNumber?: string | null;
  email: string;
}): Promise<string> {
  const existing = await prisma.corporateGroupTenant.findFirst({
    where: { groupId: input.groupId, status: "ACTIVE" },
    select: { tenantId: true },
    orderBy: { joinedAt: "asc" },
  });
  if (existing) return existing.tenantId;

  const tenant = await prisma.tenant.create({
    data: {
      name: input.companyName,
      slug: await uniqueTenantSlug(input.companyName),
      orgNumber: input.orgNumber || undefined,
      contactEmail: input.email,
      status: "ACTIVE",
      onboardingStatus: "COMPLETED",
    },
  });

  await prisma.subscription.create({
    data: {
      tenantId: tenant.id,
      plan: "ENTERPRISE",
      price: 0,
      billingInterval: "YEARLY",
      status: "ACTIVE",
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.corporateGroupTenant.create({
    data: { groupId: input.groupId, tenantId: tenant.id, status: "ACTIVE" },
  });

  return tenant.id;
}

export async function registerConsultant(input: {
  name: string;
  email: string;
  companyName: string;
  orgNumber?: string | null;
}): Promise<RegisterConsultantResult> {
  const name = input.name.trim();
  const email = input.email.toLowerCase().trim();
  const companyName = input.companyName.trim();
  const orgNumber = input.orgNumber?.trim() || null;

  if (!name || !email || !companyName) {
    return { success: false, error: "Navn, e-post og konsulentfirma er påkrevd." };
  }
  if (!email.includes("@")) {
    return { success: false, error: "Ugyldig e-postadresse." };
  }

  const existingGroup = await prisma.corporateGroup.findFirst({
    where: {
      kind: "CONSULTANT",
      OR: [{ name: companyName }, ...(orgNumber ? [{ orgNumber }] : [])],
    },
    select: { id: true, name: true },
  });

  const group =
    existingGroup ??
    (await prisma.corporateGroup.create({
      data: {
        name: companyName,
        slug: await uniqueGroupSlug(companyName),
        orgNumber: orgNumber || undefined,
        contactEmail: email,
        kind: "CONSULTANT",
        consultantApproved: true,
      },
      select: { id: true, name: true },
    }));

  if (existingGroup) {
    await prisma.corporateGroup.update({
      where: { id: existingGroup.id },
      data: { kind: "CONSULTANT", consultantApproved: true },
    });
  }

  await ensureConsultantInviteCode(group.id);

  let user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, password: true, name: true },
  });
  if (user) {
    const locks = await listCustomerTenantLocks(user.id);
    if (locks.length > 0) {
      const names = locks.map((lock) => lock.tenantName).join(", ");
      return {
        success: false,
        error: `Brukeren er fortsatt vanlig medlem i ${names}. Fjern brukeren fra bedriften først, deretter kan vedkommende registreres som konsulent.`,
      };
    }
  }
  const createdUser = !user;
  let tempPassword: string | undefined;

  if (!user) {
    tempPassword = generateTempPassword();
    user = await prisma.user.create({
      data: {
        email,
        name,
        password: await bcrypt.hash(tempPassword, 10),
      },
      select: { id: true, password: true, name: true },
    });
  } else if (!user.password) {
    tempPassword = generateTempPassword();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        name: user.name || name,
        password: await bcrypt.hash(tempPassword, 10),
      },
    });
  } else if (!user.name) {
    await prisma.user.update({
      where: { id: user.id },
      data: { name },
    });
  }

  const existingMembership = await prisma.corporateGroupUser.findUnique({
    where: { groupId_userId: { groupId: group.id, userId: user.id } },
    select: { id: true },
  });
  if (!existingMembership) {
    const memberCount = await prisma.corporateGroupUser.count({ where: { groupId: group.id } });
    await prisma.corporateGroupUser.create({
      data: {
        groupId: group.id,
        userId: user.id,
        role: memberCount === 0 ? "GROUP_ADMIN" : "GROUP_HMS",
      },
    });
  }

  const shellTenantId = await ensureConsultantShellTenant({
    groupId: group.id,
    companyName: group.name,
    orgNumber,
    email,
  });

  const shellMembership = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId: user.id, tenantId: shellTenantId } },
    select: { id: true },
  });
  if (!shellMembership) {
    await prisma.userTenant.create({
      data: {
        userId: user.id,
        tenantId: shellTenantId,
        role: "ADMIN",
      },
    });
  }

  try {
    const { sendUserInvitationEmail } = await import("@/lib/email-service");
    await sendUserInvitationEmail({
      to: email,
      userName: name,
      userEmail: email,
      tempPassword,
      companyName: group.name,
      invitedByName: "HMS Nova",
    });
  } catch {
    // Konsulenten er opprettet. Manglende e-post skal ikke rulle tilbake registreringen.
  }

  return { success: true, userId: user.id, groupId: group.id, createdUser };
}

export async function listRegisteredConsultants() {
  return prisma.corporateGroupUser.findMany({
    where: { group: { kind: "CONSULTANT" } },
    select: {
      role: true,
      user: { select: { id: true, name: true, email: true } },
      group: { select: { id: true, name: true, consultantApproved: true } },
    },
    orderBy: [{ group: { name: "asc" } }, { user: { name: "asc" } }],
  });
}
