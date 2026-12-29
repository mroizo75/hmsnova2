"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { CorporateGroupRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { Resend } from "resend";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createTenantAdminAndSendEmail } from "@/lib/konsern-tenant-email";
import { isKonsernCreatedSlug } from "@/lib/orphan-konsern-tenants";
import {
  deleteOrphanUsersInTransaction,
  deleteTenantsInTransaction,
  purgeTenants,
} from "@/lib/purge-tenants";
import { deleteTenantFiles } from "@/lib/storage";
import { isMocDefaultIndustry } from "@/lib/moc-industry";
import { standardSoftwareSubscription } from "@/lib/subscription";
import { ensureTenantHandbook } from "@/server/actions/hms-handbok.actions";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL ?? "HMS Nova <noreply@hmsnova.no>";
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

function generatePassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%&*";
  const all = upper + lower + digits + special;
  let pw = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    special[Math.floor(Math.random() * special.length)],
  ];
  for (let i = pw.length; i < 12; i++) {
    pw.push(all[Math.floor(Math.random() * all.length)]);
  }
  return pw.sort(() => Math.random() - 0.5).join("");
}

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Ikke autentisert");
  if (!session.user.isSuperAdmin && !session.user.isSupport) {
    throw new Error("Krever superadmin-tilgang");
  }
  return session.user;
}

export async function updateConsultantSettings(input: {
  groupId: string;
  kind: "STANDARD" | "CONSULTANT";
  commissionKr: number;
  consultantApproved: boolean;
}) {
  const user = await requireSuperAdmin();
  if (!user.isSuperAdmin) throw new Error("Bare superadmin kan endre provisjon");
  if (!Number.isFinite(input.commissionKr) || input.commissionKr < 0 || input.commissionKr > 300) {
    throw new Error("Provisjonen må være mellom 0 og 300 kr");
  }
  const kind = input.kind === "CONSULTANT" ? "CONSULTANT" : "STANDARD";
  await prisma.corporateGroup.update({
    where: { id: input.groupId },
    data: {
      kind,
      commissionOrePerTenantMonth: Math.round(input.commissionKr * 100),
      consultantApproved: input.consultantApproved,
    },
  });
  revalidatePath("/admin/konsern");
  revalidatePath(`/admin/konsern/${input.groupId}`);
  revalidatePath("/admin/konsulenter");
  revalidatePath("/konsern");
}

export async function listAllCorporateGroups() {
  await requireSuperAdmin();

  return prisma.corporateGroup.findMany({
    include: {
      _count: {
        select: { tenants: true, users: true, content: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getCorporateGroupAdmin(groupId: string) {
  await requireSuperAdmin();

  return prisma.corporateGroup.findUnique({
    where: { id: groupId },
    include: {
      tenants: {
        include: {
          tenant: {
            select: { id: true, name: true, slug: true, orgNumber: true, status: true, city: true },
          },
        },
      },
      users: {
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      },
      _count: {
        select: { content: true, distributions: true },
      },
    },
  });
}

export async function createCorporateGroup(data: {
  name: string;
  slug: string;
  orgNumber?: string;
  contactEmail?: string;
  contactPhone?: string;
}) {
  await requireSuperAdmin();

  const existing = await prisma.corporateGroup.findUnique({
    where: { slug: data.slug },
  });

  if (existing) {
    throw new Error("Slug er allerede i bruk");
  }

  const group = await prisma.corporateGroup.create({
    data: {
      name: data.name,
      slug: data.slug,
      orgNumber: data.orgNumber,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
    },
  });

  // Auto-opprett morselskap-tenant med samme navn
  const tenantSlug = `konsern-${data.slug}`;
  let parentTenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });

  if (!parentTenant) {
    parentTenant = await prisma.tenant.create({
      data: {
        name: data.name,
        slug: tenantSlug,
        orgNumber: data.orgNumber,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        status: "ACTIVE",
        onboardingStatus: "COMPLETED",
      },
    });

    await prisma.subscription.create({
      data: {
        tenantId: parentTenant.id,
        plan: "ENTERPRISE",
        price: 0,
        billingInterval: "YEARLY",
        status: "ACTIVE",
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.corporateGroupTenant.create({
      data: { groupId: group.id, tenantId: parentTenant.id },
    });

    try {
      await ensureTenantHandbook(parentTenant.id);
    } catch (error) {
      console.error("Failed to seed handbook:", error);
    }
  }

  // Opprett admin-bruker og send velkomst-e-post hvis kontakt-e-post er oppgitt
  if (data.contactEmail) {
    const password = generatePassword();
    const hashedPassword = await bcrypt.hash(password, 10);

    let user = await prisma.user.findUnique({
      where: { email: data.contactEmail },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: data.contactEmail,
          name: data.name,
          password: hashedPassword,
        },
      });
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });
    }

    // Knytt bruker til konsernet som GROUP_ADMIN
    const existingGroupUser = await prisma.corporateGroupUser.findUnique({
      where: { groupId_userId: { groupId: group.id, userId: user.id } },
    });

    if (!existingGroupUser) {
      await prisma.corporateGroupUser.create({
        data: { groupId: group.id, userId: user.id, role: "GROUP_ADMIN" },
      });
    }

    // Knytt bruker til morselskap-tenant som ADMIN (gir tilgang til bedrift-dashboard)
    const existingUserTenant = await prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId: user.id, tenantId: parentTenant.id } },
    });

    if (!existingUserTenant) {
      await prisma.userTenant.create({
        data: { userId: user.id, tenantId: parentTenant.id, role: "ADMIN" },
      });
    }

    if (process.env.RESEND_API_KEY) {
      try {
        await resend.emails.send({
          from: FROM_EMAIL,
          to: data.contactEmail,
          subject: `Du er konsern-administrator for ${data.name} – HMS Nova`,
          html: `<!DOCTYPE html>
<html lang="no">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background:#f5f5f5;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 20px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
  <tr><td style="background:linear-gradient(135deg,#0d9488,#0f766e);padding:32px 40px;text-align:center;">
    <img src="${BASE_URL}/logo-nova.png" alt="HMS Nova" style="width:120px;height:auto;margin-bottom:12px;">
    <h1 style="color:#fff;font-size:22px;margin:0;">Konsern-administrator</h1>
  </td></tr>
  <tr><td style="padding:32px 40px;">
    <p style="font-size:16px;color:#333;">Hei,</p>
    <p style="color:#555;line-height:1.6;">
      Du er nå opprettet som <strong>konsern-administrator</strong> for <strong>${data.name}</strong> i HMS Nova.
      Som konsern-admin kan du administrere alle bedrifter i konsernet, distribuere HMS-innhold
      og følge opp HMS-status på tvers av organisasjonen.
    </p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:8px;margin:24px 0;">
    <tr><td style="padding:20px 24px;">
      <p style="margin:0 0 8px;font-size:13px;color:#666;text-transform:uppercase;letter-spacing:0.5px;">Dine innloggingsdetaljer</p>
      <table cellpadding="0" cellspacing="0">
        <tr><td style="padding:4px 0;color:#888;font-size:14px;width:80px;">E-post:</td><td style="padding:4px 0;font-size:14px;font-weight:600;color:#333;">${data.contactEmail}</td></tr>
        <tr><td style="padding:4px 0;color:#888;font-size:14px;">Passord:</td><td style="padding:4px 0;font-size:14px;font-weight:600;color:#333;font-family:monospace;letter-spacing:1px;">${password}</td></tr>
      </table>
    </td></tr>
    </table>
    <div style="text-align:center;margin:28px 0;">
      <a href="${BASE_URL}/login" style="background:#0d9488;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;display:inline-block;font-weight:600;font-size:15px;">Logg inn nå</a>
    </div>
    <p style="color:#ef4444;font-size:13px;line-height:1.5;">
      Vi anbefaler at du endrer passordet ditt etter første innlogging.
    </p>
  </td></tr>
  <tr><td style="padding:20px 40px;background:#f9fafb;border-top:1px solid #e5e7eb;text-align:center;">
    <p style="margin:0;color:#9ca3af;font-size:12px;">HMS Nova · Ditt digitale HMS-system · <a href="mailto:post@hmsnova.no" style="color:#0d9488;">post@hmsnova.no</a></p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`,
        });
      } catch {
        // E-postfeil skal ikke stoppe opprettelsen
      }
    }
  }

  revalidatePath("/admin/konsern");
  return group;
}

export async function adminCreateTenantForGroup(groupId: string, data: {
  name: string;
  orgNumber?: string;
  contactPerson?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  industry?: string;
}) {
  await requireSuperAdmin();

  if (!data.name.trim()) throw new Error("Bedriftsnavn er påkrevd");

  const group = await prisma.corporateGroup.findUnique({
    where: { id: groupId },
    select: { name: true },
  });
  if (!group) throw new Error("Konsernet finnes ikke");

  const slug = data.name
    .toLowerCase()
    .replace(/[^a-z0-9æøå]+/g, "-")
    .replace(/(^-|-$)/g, "")
    + `-${Date.now().toString(36)}`;

  const tenant = await prisma.tenant.create({
    data: {
      name: data.name.trim(),
      slug,
      orgNumber: data.orgNumber || undefined,
      contactPerson: data.contactPerson || undefined,
      contactEmail: data.contactEmail || undefined,
      contactPhone: data.contactPhone || undefined,
      address: data.address || undefined,
      city: data.city || undefined,
      postalCode: data.postalCode || undefined,
      industry: data.industry || undefined,
      status: "ACTIVE",
      onboardingStatus: "NOT_STARTED",
      mocModuleEnabled: isMocDefaultIndustry(data.industry),
      subscription: {
        create: standardSoftwareSubscription("ACTIVE"),
      },
    },
  });

  await prisma.corporateGroupTenant.create({
    data: { groupId, tenantId: tenant.id },
  });

  try {
    await ensureTenantHandbook(tenant.id);
  } catch (error) {
    console.error("Failed to seed handbook:", error);
  }

  let emailSent = false;
  if (data.contactEmail) {
    const result = await createTenantAdminAndSendEmail({
      tenantId: tenant.id,
      tenantName: data.name.trim(),
      contactEmail: data.contactEmail,
      contactPerson: data.contactPerson,
      groupName: group.name,
    });
    emailSent = result.emailSent;
  }

  revalidatePath("/admin/konsern");
  return { tenant, emailSent };
}

export async function adminAddTenantToGroup(groupId: string, tenantId: string) {
  const actor = await requireSuperAdmin();

  const group = await prisma.corporateGroup.findUnique({
    where: { id: groupId },
    select: { kind: true },
  });
  if (group?.kind === "CONSULTANT") {
    const { attachCustomerToConsultantFirm } = await import("@/lib/consultant-tenant-access");
    const attached = await attachCustomerToConsultantFirm({
      groupId,
      tenantId,
      grantedByUserId: actor.id,
    });
    if (attached.success === false) {
      throw new Error(attached.error);
    }
    revalidatePath("/admin/konsern");
    revalidatePath("/admin/konsulenter");
    return;
  }

  const existing = await prisma.corporateGroupTenant.findUnique({
    where: { groupId_tenantId: { groupId, tenantId } },
  });

  if (existing) {
    if (existing.status === "REMOVED") {
      await prisma.corporateGroupTenant.update({
        where: { id: existing.id },
        data: { status: "ACTIVE", joinedAt: new Date() },
      });
    } else {
      throw new Error("Bedriften er allerede tilknyttet konsernet");
    }
  } else {
    await prisma.corporateGroupTenant.create({
      data: { groupId, tenantId },
    });
  }

  // Sørg for at tenant har subscription
  const existingSub = await prisma.subscription.findUnique({
    where: { tenantId },
  });
  if (!existingSub) {
    await prisma.subscription.create({
      data: {
        tenantId,
        plan: "ENTERPRISE",
        price: 0,
        billingInterval: "YEARLY",
        status: "ACTIVE",
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
  }

  revalidatePath("/admin/konsern");
}

export async function adminRemoveTenantFromGroup(groupId: string, tenantId: string) {
  await requireSuperAdmin();

  await prisma.corporateGroupTenant.update({
    where: { groupId_tenantId: { groupId, tenantId } },
    data: { status: "REMOVED" },
  });

  const session = await getServerSession(authOptions);
  const actor = session?.user?.email
    ? await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
      })
    : null;
  if (actor) {
    const { revokeConsultantAccessForGroupTenant } = await import("@/lib/consultant-tenant-access");
    await revokeConsultantAccessForGroupTenant({
      groupId,
      tenantId,
      revokedByUserId: actor.id,
    });
  }

  revalidatePath("/admin/konsern");
}

export async function adminAddUserToGroup(
  groupId: string,
  userId: string,
  role: CorporateGroupRole
) {
  await requireSuperAdmin();

  await prisma.corporateGroupUser.create({
    data: { groupId, userId, role },
  });

  const group = await prisma.corporateGroup.findUnique({
    where: { id: groupId },
    select: { kind: true },
  });
  if (group?.kind === "CONSULTANT") {
    const { syncConsultantFirmCustomerAccess } = await import("@/lib/consultant-tenant-access");
    await syncConsultantFirmCustomerAccess(userId);
  }

  revalidatePath("/admin/konsern");
  revalidatePath("/admin/konsulenter");
}

export async function adminRemoveUserFromGroup(groupId: string, userId: string) {
  const actor = await requireSuperAdmin();

  await prisma.corporateGroupUser.delete({
    where: { groupId_userId: { groupId, userId } },
  });

  const { revokeConsultantFirmAccess } = await import("@/lib/consultant-tenant-access");
  await revokeConsultantFirmAccess({
    userId,
    groupId,
    revokedByUserId: actor.id,
  });

  revalidatePath("/admin/konsern");
  revalidatePath("/admin/konsulenter");
}

export async function getAvailableUsersForGroup() {
  await requireSuperAdmin();

  return prisma.user.findMany({
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
    take: 500,
  });
}

export async function getAvailableTenantsForGroup() {
  await requireSuperAdmin();

  return prisma.tenant.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });
}

export async function listOrphanKonsernTenants() {
  await requireSuperAdmin();

  const tenants = await prisma.tenant.findMany({
    where: { corporateGroupMemberships: { none: {} } },
    select: {
      id: true,
      name: true,
      slug: true,
      orgNumber: true,
      status: true,
    },
    orderBy: { name: "asc" },
  });

  return tenants.filter((tenant) => isKonsernCreatedSlug(tenant.slug));
}

export async function deleteOrphanKonsernTenants(confirmation: string) {
  await requireSuperAdmin();

  if (confirmation !== "SLETT") {
    throw new Error("Skriv SLETT for å bekrefte");
  }

  const orphans = await listOrphanKonsernTenants();
  if (orphans.length === 0) {
    throw new Error("Ingen bedrifter står igjen etter et slettet konsern");
  }

  await purgeTenants(orphans.map((tenant) => tenant.id));

  revalidatePath("/admin/konsern");
  revalidatePath("/admin/tenants");

  return { deleted: orphans.length };
}

export async function deleteCorporateGroup(groupId: string) {
  await requireSuperAdmin();

  const group = await prisma.corporateGroup.findUnique({
    where: { id: groupId },
    include: {
      tenants: { select: { tenantId: true, status: true } },
    },
  });

  if (!group) throw new Error("Konsernet finnes ikke");

  // Morselskap opprettes med slug `konsern-{slug}` og er vanligvis også koblet som medlem.
  const parentTenant = await prisma.tenant.findUnique({
    where: { slug: `konsern-${group.slug}` },
    select: { id: true },
  });

  // REMOVED er bevisst frakoblet og skal bestå som egen bedrift.
  const tenantIds = [
    ...new Set([
      ...group.tenants.filter((link) => link.status !== "REMOVED").map((link) => link.tenantId),
      ...(parentTenant ? [parentTenant.id] : []),
    ]),
  ];

  const tenantUserLinks =
    tenantIds.length === 0
      ? []
      : await prisma.userTenant.findMany({
          where: { tenantId: { in: tenantIds } },
          select: { userId: true },
        });
  const candidateUserIds = [...new Set(tenantUserLinks.map((link) => link.userId))];

  for (const tenantId of tenantIds) {
    await deleteTenantFiles(tenantId);
  }

  await prisma.$transaction(
    async (tx) => {
      await deleteTenantsInTransaction(tx, tenantIds);
      await tx.corporateGroup.delete({ where: { id: groupId } });
      await deleteOrphanUsersInTransaction(tx, candidateUserIds);
    },
    { maxWait: 15_000, timeout: 180_000 },
  );

  revalidatePath("/admin/konsern");
  revalidatePath("/admin/tenants");
}
