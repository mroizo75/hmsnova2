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

function isUniqueConstraintError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002",
  );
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
  const grantData = {
    role,
    isExternalConsultant: true,
    consultantAccessGrantedAt: grantedAt,
    consultantAccessGrantedByUserId: input.grantedByUserId,
    consultantAccessSource: input.source,
    invitationSentAt: grantedAt,
  };

  if (existing) {
    await prisma.userTenant.update({
      where: { id: existing.id },
      data: grantData,
    });
  } else {
    try {
      await prisma.userTenant.create({
        data: {
          userId: input.consultantUserId,
          tenantId: input.tenantId,
          ...grantData,
          notificationsMuted: false,
        },
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      const raced = await prisma.userTenant.findUnique({
        where: {
          userId_tenantId: {
            userId: input.consultantUserId,
            tenantId: input.tenantId,
          },
        },
        select: { id: true, isExternalConsultant: true },
      });
      if (!raced) throw error;
      if (!raced.isExternalConsultant) {
        return fail(
          "Brukeren er allerede vanlig medlem i bedriften. Superadmin må fjerne den tilknytningen før konsulenttilgang kan gis.",
        );
      }
      await prisma.userTenant.update({
        where: { id: raced.id },
        data: grantData,
      });
    }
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

export type ConsultantFirmLinkResult =
  | { success: true }
  | { success: false; error: string };

export async function attachCustomerToConsultantFirm(input: {
  groupId: string;
  tenantId: string;
  grantedByUserId: string;
}): Promise<ConsultantFirmLinkResult> {
  const group = await prisma.corporateGroup.findFirst({
    where: { id: input.groupId, kind: "CONSULTANT", consultantApproved: true },
    select: { id: true },
  });
  if (!group) {
    return { success: false, error: "Fant ikke et godkjent konsulentfirma." };
  }

  const homeTenantId = await findConsultantHomeTenantId(group.id);
  if (homeTenantId === input.tenantId) {
    return { success: false, error: "Konsulentfirmaets egen bedrift kan ikke knyttes som kunde." };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: input.tenantId },
    select: { id: true, status: true },
  });
  if (!tenant || (tenant.status !== "ACTIVE" && tenant.status !== "TRIAL")) {
    return { success: false, error: "Bedriften er ikke aktiv." };
  }

  const otherConsultantLink = await prisma.corporateGroupTenant.findFirst({
    where: {
      tenantId: input.tenantId,
      status: "ACTIVE",
      groupId: { not: group.id },
      group: { kind: "CONSULTANT" },
    },
    select: { id: true },
  });
  if (otherConsultantLink) {
    return { success: false, error: "Bedriften er allerede knyttet til et annet konsulentfirma." };
  }

  await prisma.corporateGroupTenant.upsert({
    where: { groupId_tenantId: { groupId: group.id, tenantId: input.tenantId } },
    update: { status: "ACTIVE", joinedAt: new Date() },
    create: { groupId: group.id, tenantId: input.tenantId, status: "ACTIVE" },
  });

  const granted = await grantConsultantAccessForGroup({
    tenantId: input.tenantId,
    groupId: group.id,
    grantedByUserId: input.grantedByUserId,
    source: "SUPERADMIN",
  });
  if (!granted.success) {
    await prisma.corporateGroupTenant.updateMany({
      where: { groupId: group.id, tenantId: input.tenantId },
      data: { status: "REMOVED" },
    });
    return granted;
  }

  return { success: true };
}

export async function detachCustomerFromConsultantFirm(input: {
  groupId: string;
  tenantId: string;
  revokedByUserId: string;
}): Promise<ConsultantFirmLinkResult> {
  const group = await prisma.corporateGroup.findFirst({
    where: { id: input.groupId, kind: "CONSULTANT" },
    select: { id: true },
  });
  if (!group) {
    return { success: false, error: "Fant ikke konsulentfirmaet." };
  }

  const homeTenantId = await findConsultantHomeTenantId(group.id);
  if (homeTenantId === input.tenantId) {
    return { success: false, error: "Konsulentfirmaets egen bedrift kan ikke fjernes her." };
  }

  await prisma.corporateGroupTenant.updateMany({
    where: { groupId: group.id, tenantId: input.tenantId },
    data: { status: "REMOVED" },
  });
  await revokeConsultantAccessForGroupTenant({
    groupId: group.id,
    tenantId: input.tenantId,
    revokedByUserId: input.revokedByUserId,
  });

  return { success: true };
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

export async function findConsultantHomeTenantId(groupId: string): Promise<string | null> {
  const group = await prisma.corporateGroup.findUnique({
    where: { id: groupId },
    select: { name: true, orgNumber: true },
  });
  if (!group) return null;

  const links = await prisma.corporateGroupTenant.findMany({
    where: { groupId, status: "ACTIVE" },
    orderBy: { joinedAt: "asc" },
    select: {
      tenantId: true,
      tenant: { select: { slug: true, orgNumber: true, name: true } },
    },
  });

  if (group.orgNumber) {
    const orgHome = links.find((link) => link.tenant.orgNumber === group.orgNumber);
    if (orgHome) return orgHome.tenantId;
  }

  const slugHome = links.find((link) => link.tenant.slug.startsWith("konsulent-"));
  if (slugHome) return slugHome.tenantId;

  const groupName = group.name.trim().toLowerCase();
  const nameHome = links.find((link) => link.tenant.name.trim().toLowerCase() === groupName);
  if (nameHome) return nameHome.tenantId;

  const memberIds = (
    await prisma.corporateGroupUser.findMany({
      where: { groupId },
      select: { userId: true },
    })
  ).map((row) => row.userId);
  if (memberIds.length === 0) return null;

  const unlinkedHome = await prisma.userTenant.findFirst({
    where: {
      userId: { in: memberIds },
      isExternalConsultant: false,
      tenant: {
        ...(group.orgNumber
          ? { OR: [{ orgNumber: group.orgNumber }, { slug: { startsWith: "konsulent-" } }] }
          : { slug: { startsWith: "konsulent-" } }),
      },
    },
    select: { tenantId: true },
  });
  return unlinkedHome?.tenantId ?? null;
}

export async function ensureLinkedConsultantCustomerAccess(input: {
  groupId: string;
  grantedByUserId: string;
}): Promise<void> {
  const group = await prisma.corporateGroup.findFirst({
    where: { id: input.groupId, kind: "CONSULTANT", consultantApproved: true },
    select: { id: true },
  });
  if (!group) return;

  const homeTenantId = await findConsultantHomeTenantId(group.id);
  const links = await prisma.corporateGroupTenant.findMany({
    where: {
      groupId: group.id,
      status: "ACTIVE",
      ...(homeTenantId ? { tenantId: { not: homeTenantId } } : {}),
    },
    select: { tenantId: true },
  });
  if (links.length === 0) return;

  const consultantIds = (
    await prisma.corporateGroupUser.findMany({
      where: { groupId: group.id, role: { in: ["GROUP_ADMIN", "GROUP_HMS"] } },
      select: { userId: true },
    })
  ).map((row) => row.userId);
  if (consultantIds.length === 0) return;

  for (const link of links) {
    const accessCount = await prisma.userTenant.count({
      where: {
        tenantId: link.tenantId,
        userId: { in: consultantIds },
        isExternalConsultant: true,
      },
    });
    if (accessCount > 0) continue;

    await grantConsultantAccessForGroup({
      tenantId: link.tenantId,
      groupId: group.id,
      grantedByUserId: input.grantedByUserId,
      source: "SUPERADMIN",
    });
  }
}

async function consultantAccessWasRevoked(userId: string, tenantId: string): Promise<boolean> {
  const [revoked, granted] = await Promise.all([
    prisma.auditLog.findFirst({
      where: {
        tenantId,
        action: "CONSULTANT_ACCESS_REVOKED",
        resource: `User:${userId}`,
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.auditLog.findFirst({
      where: {
        tenantId,
        action: "CONSULTANT_ACCESS_GRANTED",
        resource: `User:${userId}`,
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  if (!revoked) return false;
  if (!granted) return true;
  return revoked.createdAt > granted.createdAt;
}

async function resolveConsultantGrantActor(input: {
  consultantUserId: string;
  colleagueGrantedByUserId: string | null;
}): Promise<string | null> {
  if (
    input.colleagueGrantedByUserId &&
    input.colleagueGrantedByUserId !== input.consultantUserId
  ) {
    return input.colleagueGrantedByUserId;
  }

  const superadmin = await prisma.user.findFirst({
    where: { isSuperAdmin: true, id: { not: input.consultantUserId } },
    select: { id: true },
  });
  return superadmin?.id ?? null;
}

async function ensureConsultantHomeMembership(userId: string, groupId: string): Promise<void> {
  const homeTenantId = await findConsultantHomeTenantId(groupId);
  if (!homeTenantId) return;

  const existing = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId, tenantId: homeTenantId } },
    select: { id: true },
  });
  if (existing) return;

  try {
    await prisma.userTenant.create({
      data: {
        userId,
        tenantId: homeTenantId,
        role: "ADMIN",
      },
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
  }
}

export async function syncConsultantFirmCustomerAccess(userId: string): Promise<void> {
  const membership = await findApprovedConsultantMembership(userId);
  if (!membership) return;

  await ensureConsultantHomeMembership(userId, membership.groupId);

  if (membership.role !== "GROUP_ADMIN" && membership.role !== "GROUP_HMS") {
    return;
  }

  const homeTenantId = await findConsultantHomeTenantId(membership.groupId);
  const firmTenantIds = (
    await prisma.corporateGroupTenant.findMany({
      where: {
        groupId: membership.groupId,
        status: "ACTIVE",
        ...(homeTenantId ? { tenantId: { not: homeTenantId } } : {}),
      },
      select: { tenantId: true },
    })
  ).map((row) => row.tenantId);
  if (firmTenantIds.length === 0) return;

  const colleagues = await prisma.corporateGroupUser.findMany({
    where: {
      groupId: membership.groupId,
      userId: { not: userId },
      role: { in: ["GROUP_ADMIN", "GROUP_HMS"] },
    },
    select: { userId: true },
  });
  const colleagueIds = colleagues.map((row) => row.userId);
  if (colleagueIds.length === 0) return;

  const colleagueAccess = await prisma.userTenant.findMany({
    where: {
      userId: { in: colleagueIds },
      isExternalConsultant: true,
      tenantId: { in: firmTenantIds },
    },
    select: {
      tenantId: true,
      role: true,
      consultantAccessGrantedByUserId: true,
      consultantAccessSource: true,
    },
  });

  const accessByTenant = new Map<
    string,
    {
      role: string;
      grantedByUserId: string | null;
      source: ConsultantAccessSource | null;
    }
  >();
  for (const row of colleagueAccess) {
    if (accessByTenant.has(row.tenantId)) continue;
    accessByTenant.set(row.tenantId, {
      role: isConsultantDashboardRole(row.role) ? row.role : "HMS",
      grantedByUserId: row.consultantAccessGrantedByUserId,
      source: row.consultantAccessSource,
    });
  }

  for (const [tenantId, access] of accessByTenant) {
    const existing = await prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      select: { isExternalConsultant: true },
    });
    if (existing?.isExternalConsultant) continue;
    if (await consultantAccessWasRevoked(userId, tenantId)) continue;

    const grantedByUserId = await resolveConsultantGrantActor({
      consultantUserId: userId,
      colleagueGrantedByUserId: access.grantedByUserId,
    });
    if (!grantedByUserId) continue;

    await grantConsultantTenantAccess({
      tenantId,
      consultantUserId: userId,
      role: access.role,
      grantedByUserId,
      source: access.source ?? "SUPERADMIN",
      notifyCustomerAdmins: false,
    });
  }
}

export async function revokeConsultantFirmAccess(input: {
  userId: string;
  groupId: string;
  revokedByUserId: string;
}): Promise<void> {
  const group = await prisma.corporateGroup.findUnique({
    where: { id: input.groupId },
    select: { kind: true },
  });
  if (group?.kind !== "CONSULTANT") return;

  const links = await prisma.corporateGroupTenant.findMany({
    where: { groupId: input.groupId },
    select: { tenantId: true },
  });
  const tenantIds = links.map((row) => row.tenantId);
  if (tenantIds.length === 0) return;

  const memberships = await prisma.userTenant.findMany({
    where: {
      userId: input.userId,
      tenantId: { in: tenantIds },
    },
    select: { tenantId: true, isExternalConsultant: true },
  });

  const homeTenantId = await findConsultantHomeTenantId(input.groupId);

  for (const membership of memberships) {
    if (membership.isExternalConsultant) {
      await revokeConsultantTenantAccess({
        tenantId: membership.tenantId,
        consultantUserId: input.userId,
        revokedByUserId: input.revokedByUserId,
      });
      continue;
    }

    if (membership.tenantId === homeTenantId) {
      await prisma.userTenant.deleteMany({
        where: { userId: input.userId, tenantId: membership.tenantId },
      });
      await prisma.user.updateMany({
        where: { id: input.userId, lastTenantId: membership.tenantId },
        data: { lastTenantId: null, consultantTenantSelectedAt: null },
      });
    }
  }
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
