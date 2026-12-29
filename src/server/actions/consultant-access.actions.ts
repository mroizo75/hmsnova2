"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { authOptions } from "@/lib/auth";
import { isConsultantDashboardRole } from "@/lib/consultant-access-policy";
import {
  listConsultantFirms,
  listRegisteredConsultants,
  registerConsultant,
} from "@/lib/consultant-onboarding";
import {
  attachCustomerToConsultantFirm,
  detachCustomerFromConsultantFirm,
  ensureLinkedConsultantCustomerAccess,
  grantConsultantAccessForGroup,
  grantConsultantTenantAccess,
  userIsApprovedConsultant,
} from "@/lib/consultant-tenant-access";
import { prisma } from "@/lib/db";
import { getRequiredTenantContext } from "@/lib/tenant-context";

const grantStaffSchema = z.object({
  tenantId: z.string().min(1),
  consultantUserId: z.string().min(1),
  role: z.enum(["HMS", "HMS_KOORDINATOR"]),
});

const registerConsultantSchema = z.object({
  name: z.string().min(1, "Navn er påkrevd"),
  email: z.string().email("Ugyldig e-postadresse"),
  companyName: z.string().min(1, "Konsulentfirma er påkrevd"),
  orgNumber: z.string().optional(),
});

const addConsultantToFirmSchema = z.object({
  groupId: z.string().min(1),
  name: z.string().min(1, "Navn er påkrevd"),
  email: z.string().email("Ugyldig e-postadresse"),
});

const attachCustomerSchema = z.object({
  groupId: z.string().min(1),
  tenantId: z.string().min(1),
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

export async function listRegisteredConsultantsForStaff() {
  const actor = await requireSuperAdminActor();
  if (!actor) return [];
  const rows = await listRegisteredConsultants();
  return rows.map((row) => ({
    userId: row.user.id,
    name: row.user.name,
    email: row.user.email,
    groupId: row.group.id,
    groupName: row.group.name,
    approved: row.group.consultantApproved,
    groupRole: row.role,
  }));
}

export async function listConsultantFirmsForStaff() {
  const actor = await requireSuperAdminActor();
  if (!actor) return [];

  const firms = await listConsultantFirms();
  for (const firm of firms) {
    if (!firm.approved) continue;
    await ensureLinkedConsultantCustomerAccess({
      groupId: firm.id,
      grantedByUserId: actor.id,
    });
  }
  const consultantIds = firms.flatMap((firm) => firm.consultantIds);
  const customerIds = firms.flatMap((firm) => firm.customers.map((customer) => customer.id));

  const accessRows =
    consultantIds.length === 0 || customerIds.length === 0
      ? []
      : await prisma.userTenant.findMany({
          where: {
            userId: { in: consultantIds },
            tenantId: { in: customerIds },
            isExternalConsultant: true,
          },
          select: { userId: true, tenantId: true },
        });

  const accessByUser = new Map<string, Set<string>>();
  for (const row of accessRows) {
    const current = accessByUser.get(row.userId) ?? new Set<string>();
    current.add(row.tenantId);
    accessByUser.set(row.userId, current);
  }

  const homeTenantIds = firms
    .map((firm) => firm.homeTenantId)
    .filter((tenantId): tenantId is string => Boolean(tenantId));
  const excludedTenantIds = [...new Set([...homeTenantIds, ...customerIds])];
  const attachableTenants = await prisma.tenant.findMany({
    where: {
      status: { in: ["ACTIVE", "TRIAL"] },
      ...(excludedTenantIds.length > 0 ? { id: { notIn: excludedTenantIds } } : {}),
    },
    select: { id: true, name: true, orgNumber: true },
    orderBy: { name: "asc" },
  });

  return firms.map((firm) => ({
    id: firm.id,
    name: firm.name,
    orgNumber: firm.orgNumber,
    approved: firm.approved,
    customers: firm.customers,
    attachableTenants,
    consultants: firm.consultants.map((consultant) => ({
      ...consultant,
      customerNames: firm.customers
        .filter((customer) => accessByUser.get(consultant.userId)?.has(customer.id))
        .map((customer) => customer.name),
    })),
  }));
}

export async function attachCustomerToConsultantFirmAsStaff(input: {
  groupId: string;
  tenantId: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await requireSuperAdminActor();
    if (!actor) {
      return { success: false, error: "Ingen tilgang" };
    }

    const data = attachCustomerSchema.parse(input);
    const attached = await attachCustomerToConsultantFirm({
      groupId: data.groupId,
      tenantId: data.tenantId,
      grantedByUserId: actor.id,
    });
    if (!attached.success) return attached;

    revalidatePath("/admin/konsulenter");
    revalidatePath(`/admin/tenants/${data.tenantId}`);
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke knytte bedriften til konsulentfirmaet" };
  }
}

export async function detachCustomerFromConsultantFirmAsStaff(input: {
  groupId: string;
  tenantId: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await requireSuperAdminActor();
    if (!actor) {
      return { success: false, error: "Ingen tilgang" };
    }

    const data = attachCustomerSchema.parse(input);
    const detached = await detachCustomerFromConsultantFirm({
      groupId: data.groupId,
      tenantId: data.tenantId,
      revokedByUserId: actor.id,
    });
    if (!detached.success) return detached;

    revalidatePath("/admin/konsulenter");
    revalidatePath(`/admin/tenants/${data.tenantId}`);
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke fjerne bedriften fra konsulentfirmaet" };
  }
}

export async function addConsultantToFirmAsStaff(input: {
  groupId: string;
  name: string;
  email: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await requireSuperAdminActor();
    if (!actor) {
      return { success: false, error: "Ingen tilgang" };
    }

    const data = addConsultantToFirmSchema.parse(input);
    const group = await prisma.corporateGroup.findFirst({
      where: { id: data.groupId, kind: "CONSULTANT" },
      select: { name: true, orgNumber: true },
    });
    if (!group) {
      return { success: false, error: "Fant ikke konsulentfirmaet." };
    }

    const result = await registerConsultant({
      name: data.name,
      email: data.email,
      companyName: group.name,
      orgNumber: group.orgNumber,
    });
    if (!result.success) return result;

    revalidatePath("/admin/konsulenter");
    revalidatePath("/admin/konsern");
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke legge til konsulenten i firmaet" };
  }
}

export async function registerConsultantAsStaff(input: {
  name: string;
  email: string;
  companyName: string;
  orgNumber?: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await requireSuperAdminActor();
    if (!actor) {
      return { success: false, error: "Ingen tilgang" };
    }
    const data = registerConsultantSchema.parse(input);
    const result = await registerConsultant(data);
    if (!result.success) return result;
    revalidatePath("/admin/konsulenter");
    revalidatePath("/admin/konsern");
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke registrere konsulent" };
  }
}

export async function listApprovedConsultantsForStaff() {
  const actor = await requireSuperAdminActor();
  if (!actor) return [];

  const rows = await prisma.corporateGroupUser.findMany({
    where: {
      group: { kind: "CONSULTANT", consultantApproved: true },
    },
    select: {
      role: true,
      user: { select: { id: true, name: true, email: true } },
      group: { select: { id: true, name: true } },
    },
    orderBy: { user: { name: "asc" } },
  });

  return rows.map((row) => ({
    userId: row.user.id,
    name: row.user.name,
    email: row.user.email,
    groupName: row.group.name,
    groupRole: row.role,
  }));
}

export async function grantConsultantAccessAsStaff(input: {
  tenantId: string;
  consultantUserId: string;
  role: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await requireSuperAdminActor();
    if (!actor) {
      return { success: false, error: "Ingen tilgang" };
    }

    const data = grantStaffSchema.parse(input);
    const result = await grantConsultantTenantAccess({
      tenantId: data.tenantId,
      consultantUserId: data.consultantUserId,
      role: data.role,
      grantedByUserId: actor.id,
      source: "SUPERADMIN",
      notifyCustomerAdmins: true,
    });

    if (!result.success) return result;

    revalidatePath(`/admin/tenants/${data.tenantId}`);
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke gi konsulenttilgang" };
  }
}

export async function getPendingConsultantAccessRequest() {
  const context = await getRequiredTenantContext();
  const membership = await prisma.userTenant.findUnique({
    where: {
      userId_tenantId: { userId: context.userId, tenantId: context.tenantId },
    },
    select: { role: true },
  });
  if (membership?.role !== "ADMIN") return null;

  return prisma.consultantAccessRequest.findFirst({
    where: { tenantId: context.tenantId, status: "PENDING" },
    select: {
      id: true,
      group: { select: { name: true } },
    },
  });
}

export async function decideConsultantAccessRequest(input: {
  requestId: string;
  approve: boolean;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const context = await getRequiredTenantContext();
    const membership = await prisma.userTenant.findUnique({
      where: {
        userId_tenantId: { userId: context.userId, tenantId: context.tenantId },
      },
      select: { role: true },
    });
    if (membership?.role !== "ADMIN") {
      return { success: false, error: "Kun administrator kan bekrefte konsulenttilgang." };
    }

    const request = await prisma.consultantAccessRequest.findFirst({
      where: {
        id: input.requestId,
        tenantId: context.tenantId,
        status: "PENDING",
      },
    });
    if (!request) {
      return { success: false, error: "Fant ingen ventende forespørsel." };
    }

    if (input.approve) {
      const granted = await grantConsultantAccessForGroup({
        tenantId: context.tenantId,
        groupId: request.groupId,
        grantedByUserId: context.userId,
        source: "CUSTOMER_REGISTRATION",
      });
      if (!granted.success) return granted;
    }

    await prisma.consultantAccessRequest.update({
      where: { id: request.id },
      data: {
        status: input.approve ? "APPROVED" : "REJECTED",
        decidedAt: new Date(),
        decidedByUserId: context.userId,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/brukere");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke behandle forespørselen." };
  }
}

export async function inviteConsultantIntoCurrentTenant(input: {
  email: string;
  name: string;
  role: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  const context = await getRequiredTenantContext();
  const actorMembership = await prisma.userTenant.findUnique({
    where: {
      userId_tenantId: { userId: context.userId, tenantId: context.tenantId },
    },
    select: { role: true },
  });
  if (actorMembership?.role !== "ADMIN") {
    return { success: false, error: "Kun administrator kan invitere HMS-konsulent." };
  }
  if (!isConsultantDashboardRole(input.role)) {
    return { success: false, error: "Konsulenttilgang kan bare gis som HMS-ansvarlig eller HMS-koordinator." };
  }

  const email = input.email.toLowerCase().trim();
  const consultantUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!consultantUser || !(await userIsApprovedConsultant(consultantUser.id))) {
    return { success: false, error: "Fant ingen godkjent HMS-konsulent med denne e-posten." };
  }

  const result = await grantConsultantTenantAccess({
    tenantId: context.tenantId,
    consultantUserId: consultantUser.id,
    role: input.role,
    grantedByUserId: context.userId,
    source: "CUSTOMER_ADMIN",
    notifyCustomerAdmins: false,
  });
  if (!result.success) return result;

  try {
    const consultant = await prisma.user.findUnique({
      where: { id: consultantUser.id },
      select: { name: true, email: true },
    });
    const tenant = await prisma.tenant.findUnique({
      where: { id: context.tenantId },
      select: { name: true },
    });
    const { sendUserInvitationEmail } = await import("@/lib/email-service");
    await sendUserInvitationEmail({
      to: email,
      userName: consultant?.name || input.name,
      userEmail: email,
      companyName: tenant?.name || "Bedrift",
      invitedByName: "Administrator",
    });
  } catch {
    // Tilgangen er lagret. Manglende e-post skal ikke rulle tilbake invitasjonen.
  }

  revalidatePath("/dashboard/brukere");
  return { success: true };
}
