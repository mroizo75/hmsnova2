import type { ConsultantAccessSource, Role } from "@prisma/client";

import { AuditLog } from "@/lib/audit-log";
import {
  isConsultantDashboardRole,
  type ConsultantDashboardRole,
} from "@/lib/consultant-access-policy";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export type ConsultantAccessResult =
  | { success: true; userId: string }
  | { success: false; error: string };

type GrantConsultantAccessInput = {
  tenantId: string;
  consultantUserId: string;
  role: string;
  grantedByUserId: string;
  source: ConsultantAccessSource;
  notifyCustomerAdmins: boolean;
};

function fail(error: string): ConsultantAccessResult {
  return { success: false, error };
}

export async function findApprovedConsultantMembership(userId: string) {
  return prisma.corporateGroupUser.findFirst({
    where: {
      userId,
      group: {
        kind: "CONSULTANT",
        consultantApproved: true,
      },
    },
    select: {
      id: true,
      groupId: true,
      role: true,
      group: { select: { id: true, name: true } },
    },
  });
}

export async function userIsApprovedConsultant(userId: string): Promise<boolean> {
  const membership = await findApprovedConsultantMembership(userId);
  return Boolean(membership);
}

export async function emailBelongsToConsultantGroup(email: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    select: { id: true },
  });
  if (!user) return false;
  return userIsApprovedConsultant(user.id);
}

export async function countExternalConsultantTenants(userId: string): Promise<number> {
  return prisma.userTenant.count({
    where: { userId, isExternalConsultant: true },
  });
}

export async function consultantMustUseTotp(userId: string): Promise<boolean> {
  const count = await countExternalConsultantTenants(userId);
  return count > 1;
}

export async function grantConsultantTenantAccess(
  input: GrantConsultantAccessInput,
): Promise<ConsultantAccessResult> {
  if (!isConsultantDashboardRole(input.role)) {
    return fail("Konsulenttilgang kan bare gis som HMS-ansvarlig eller HMS-koordinator.");
  }

  if (input.grantedByUserId === input.consultantUserId) {
    return fail("Konsulenten kan ikke gi seg selv tilgang til en bedrift.");
  }

  const consultant = await findApprovedConsultantMembership(input.consultantUserId);
  if (!consultant) {
    return fail("Brukeren er ikke en godkjent HMS-konsulent.");
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: input.tenantId },
    select: { id: true, name: true, status: true },
  });
  if (!tenant) {
    return fail("Bedrift ikke funnet.");
  }
  if (tenant.status === "SUSPENDED" || tenant.status === "CANCELLED") {
    return fail("Bedriften er ikke aktiv.");
  }

  const existing = await prisma.userTenant.findUnique({
    where: {
      userId_tenantId: {
        userId: input.consultantUserId,
        tenantId: input.tenantId,
      },
    },
    select: { id: true, isExternalConsultant: true, role: true },
  });

  if (existing && !existing.isExternalConsultant) {
    return fail(
      "Brukeren er allerede vanlig medlem i bedriften. Superadmin må fjerne den tilknytningen før konsulenttilgang kan gis.",
    );
  }

  const grantedAt = new Date();
  const role = input.role as ConsultantDashboardRole;

  if (existing) {
    await prisma.userTenant.update({
      where: { id: existing.id },
      data: {
        role,
        isExternalConsultant: true,
        consultantAccessGrantedAt: grantedAt,
        consultantAccessGrantedByUserId: input.grantedByUserId,
        consultantAccessSource: input.source,
        invitationSentAt: grantedAt,
      },
    });
  } else {
    await prisma.userTenant.create({
      data: {
        userId: input.consultantUserId,
        tenantId: input.tenantId,
        role,
        isExternalConsultant: true,
        consultantAccessGrantedAt: grantedAt,
        consultantAccessGrantedByUserId: input.grantedByUserId,
        consultantAccessSource: input.source,
        invitationSentAt: grantedAt,
        notificationsMuted: false,
      },
    });
  }

  await AuditLog.log(
    input.tenantId,
    input.grantedByUserId,
    "CONSULTANT_ACCESS_GRANTED",
    "User",
    input.consultantUserId,
    {
      role,
      source: input.source,
      groupId: consultant.groupId,
    },
  );

  if (input.notifyCustomerAdmins) {
    await notifyCustomerAdminsOfConsultantAccess({
      tenantId: input.tenantId,
      tenantName: tenant.name,
      consultantUserId: input.consultantUserId,
    });
  }

  return { success: true, userId: input.consultantUserId };
}

export async function revokeConsultantTenantAccess(input: {
  tenantId: string;
  consultantUserId: string;
  revokedByUserId: string;
}): Promise<ConsultantAccessResult> {
  const membership = await prisma.userTenant.findUnique({
    where: {
      userId_tenantId: {
        userId: input.consultantUserId,
        tenantId: input.tenantId,
      },
    },
    select: { id: true, isExternalConsultant: true },
  });

  if (!membership?.isExternalConsultant) {
    return fail("Fant ingen ekstern konsulenttilgang å fjerne.");
  }

  await prisma.userTenant.delete({ where: { id: membership.id } });

  await prisma.user.updateMany({
    where: { id: input.consultantUserId, lastTenantId: input.tenantId },
    data: { lastTenantId: null, consultantTenantSelectedAt: null },
  });

  await AuditLog.log(
    input.tenantId,
    input.revokedByUserId,
    "CONSULTANT_ACCESS_REVOKED",
    "User",
    input.consultantUserId,
    {},
  );

  return { success: true, userId: input.consultantUserId };
}

export async function revokeConsultantAccessForGroupTenant(input: {
  groupId: string;
  tenantId: string;
  revokedByUserId: string;
}): Promise<void> {
  const groupUsers = await prisma.corporateGroupUser.findMany({
    where: { groupId: input.groupId },
    select: { userId: true },
  });
  const userIds = groupUsers.map((row) => row.userId);
  if (userIds.length === 0) return;

  const memberships = await prisma.userTenant.findMany({
    where: {
      tenantId: input.tenantId,
      userId: { in: userIds },
      isExternalConsultant: true,
    },
    select: { userId: true },
  });

  for (const membership of memberships) {
    await revokeConsultantTenantAccess({
      tenantId: input.tenantId,
      consultantUserId: membership.userId,
      revokedByUserId: input.revokedByUserId,
    });
  }
}

export async function createPendingConsultantAccessRequest(input: {
  tenantId: string;
  groupId: string;
}): Promise<void> {
  await prisma.consultantAccessRequest.upsert({
    where: {
      tenantId_groupId: {
        tenantId: input.tenantId,
        groupId: input.groupId,
      },
    },
    update: {
      status: "PENDING",
      decidedAt: null,
      decidedByUserId: null,
    },
    create: {
      tenantId: input.tenantId,
      groupId: input.groupId,
      status: "PENDING",
    },
  });
}

export async function grantConsultantAccessForGroup(input: {
  tenantId: string;
  groupId: string;
  grantedByUserId: string;
  source: ConsultantAccessSource;
  role?: Role;
}): Promise<ConsultantAccessResult> {
  const consultants = await prisma.corporateGroupUser.findMany({
    where: {
      groupId: input.groupId,
      role: { in: ["GROUP_ADMIN", "GROUP_HMS"] },
    },
    select: { userId: true },
  });

  if (consultants.length === 0) {
    return fail("Konsulentgruppen har ingen HMS-brukere som kan få tilgang.");
  }

  const role = input.role && isConsultantDashboardRole(input.role) ? input.role : "HMS";
  let lastError = "Kunne ikke gi konsulenttilgang.";

  for (const consultant of consultants) {
    const result = await grantConsultantTenantAccess({
      tenantId: input.tenantId,
      consultantUserId: consultant.userId,
      role,
      grantedByUserId: input.grantedByUserId,
      source: input.source,
      notifyCustomerAdmins: false,
    });
    if (result.success === false) {
      lastError = result.error;
    }
  }

  const granted = await prisma.userTenant.count({
    where: {
      tenantId: input.tenantId,
      isExternalConsultant: true,
      userId: { in: consultants.map((row) => row.userId) },
    },
  });

  if (granted === 0) {
    return fail(lastError);
  }

  return { success: true, userId: consultants[0].userId };
}

async function notifyCustomerAdminsOfConsultantAccess(input: {
  tenantId: string;
  tenantName: string;
  consultantUserId: string;
}): Promise<void> {
  const [admins, consultant] = await Promise.all([
    prisma.userTenant.findMany({
      where: { tenantId: input.tenantId, role: "ADMIN" },
      select: { user: { select: { email: true, name: true } } },
    }),
    prisma.user.findUnique({
      where: { id: input.consultantUserId },
      select: { name: true, email: true },
    }),
  ]);

  const consultantLabel = consultant?.name || consultant?.email || "HMS-konsulent";

  for (const admin of admins) {
    try {
      await sendEmail({
        to: admin.user.email,
        subject: `HMS-konsulent har fått tilgang til ${input.tenantName}`,
        html: `<p>Hei ${admin.user.name || ""},</p>
<p>${consultantLabel} har fått HMS-tilgang til ${input.tenantName} i HMS Nova.</p>
<p>Tilgangen gjelder systematisk HMS-arbeid. Konsulenten har ikke tilgang til varslingssaker eller HR-notater.</p>
<p>Du kan fjerne tilgangen under Brukere hvis avtalen opphører.</p>`,
      });
    } catch {
      // Innvilgelsen er allerede lagret. Manglende e-post skal ikke rulle tilbake tilgangen.
    }
  }
}
