"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { encryptField } from "@/lib/field-encryption";
import { TripletexApiError, TripletexClient } from "@/lib/accounting/tripletex/client";
import {
  getTripletexApplicationName,
  isTripletexConsumerConfigured,
} from "@/lib/accounting/tripletex/env";
import { hashWebhookSecret } from "@/lib/accounting/security";
import { assertTripletexCompanyAvailable } from "@/lib/accounting/webhook-auth";
import { getAuthContext, requirePermission } from "@/lib/server-authorization";
import { getAccountingProvider, getTripletexAdapterForToken, isAccountingEnabled } from "@/lib/accounting/factory";
import { upsertDepartments } from "@/lib/accounting/cache";
import { isFikenOAuthConfigured } from "@/lib/accounting/fiken/env";
import { enqueueAccountingJob, ensureDefaultKmProducts, ensureDefaultTimesheetActivities, pullAccountingMaster, refreshAccountingCatalogIfStale } from "@/lib/accounting/sync";
import { activityIdForTimeType } from "@/lib/accounting/timesheet";
import { filterProductsByAndQuery } from "@/lib/time/product-search";
import { buildKmRegistration, type CarKind } from "@/lib/time/km-product";
import { jobKindAfterPromote } from "@/lib/accounting/job-kind";
import { planTripletexEmployeeActivation } from "@/lib/accounting/employee-import-plan";
import { inviteUserIntoTenant } from "@/lib/user-import";
import { denyEmployeeTimeRegistration } from "@/server/time/employee-time-gate";

function tripletexPublicErrorMessage(body?: string): string | null {
  if (!body) return null;
  try {
    const parsed = JSON.parse(body) as {
      message?: unknown;
      validationMessages?: Array<{ message?: string }>;
    };
    const message = typeof parsed.message === "string" ? parsed.message.trim() : "";
    const validation = parsed.validationMessages
      ?.map((item) => item.message)
      .filter((item): item is string => Boolean(item))
      .join("; ");
    const combined = [message, validation].filter(Boolean).join(" — ");
    if (combined.length > 0 && combined.length < 300) return combined;
  } catch {
    return null;
  }
  return null;
}

function formatActionError(error: unknown, fallback: string): string {
  if (error instanceof TripletexApiError) {
    if (error.customerMessage) return error.customerMessage;
    const fromBody = tripletexPublicErrorMessage(error.body);
    if (fromBody) return fromBody;
    if (error.message && !error.message.startsWith("Tripletex API-feil")) {
      return error.message;
    }
    if (error.status === 401 || error.status === 403) {
      return "Ugyldig Tripletex-token eller manglende tilgang for denne virksomheten";
    }
    return fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "https://www.hmsnova.no").replace(/\/$/, "");
}

export async function getAccountingSettings() {
  const ctx = await getAuthContext();
  if (!ctx) return { success: false as const, error: "Ikke autentisert" };

  const tenant = await prisma.tenant.findUnique({
    where: { id: ctx.tenantId },
    select: {
      accountingProvider: true,
      tripletexCompanyId: true,
      fikenCompanySlug: true,
      tripletexActivityNormalId: true,
      tripletexActivityOt50Id: true,
      tripletexActivityOt100Id: true,
      tripletexProductKmId: true,
      tripletexProductKmNonTaxableId: true,
      tripletexProductMachineHoursId: true,
      tripletexSalaryNormalId: true,
      tripletexSalaryOt50Id: true,
      tripletexSalaryOt100Id: true,
      tripletexTemplateProjectExternalId: true,
      accountingLastPullAt: true,
      timeRegistrationEnabled: true,
      timeRegistrationVisibleToEmployees: true,
      absenceProjectId: true,
      absencePayrollTypes: true,
    },
  });

  const provider = isAccountingEnabled(tenant?.accountingProvider)
    ? await getAccountingProvider(ctx.tenantId)
    : null;

  if (provider) {
    await refreshAccountingCatalogIfStale(ctx.tenantId, 60_000).catch(() => undefined);
  }

  const [products, activities, salaryTypes, txEmployees, employees, projects] = await Promise.all([
    prisma.accountingProduct.findMany({
      where: { tenantId: ctx.tenantId, isInactive: false },
      orderBy: { name: "asc" },
    }),
    provider ? provider.listActivities().catch(() => []) : Promise.resolve([]),
    prisma.accountingSalaryType.findMany({
      where: { tenantId: ctx.tenantId, isInactive: false },
      orderBy: { name: "asc" },
    }),
    provider ? provider.listEmployees().catch(() => []) : Promise.resolve([]),
    prisma.userTenant.findMany({
      where: { tenantId: ctx.tenantId },
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.project.findMany({
      where: { tenantId: ctx.tenantId },
      select: { id: true, name: true, isAbsenceProject: true, externalProjectId: true },
      orderBy: { name: "asc" },
      take: 200,
    }),
  ]);

  return {
    success: true as const,
    data: {
      ...tenant,
      connected: isAccountingEnabled(tenant?.accountingProvider),
      products,
      activities,
      salaryTypes,
      txEmployees,
      employees: employees.map((e) => ({
        userId: e.userId,
        name: e.user.name,
        email: e.user.email,
        employeeNumber: e.employeeNumber,
        externalEmployeeId: e.externalEmployeeId,
        payCategory: e.payCategory,
        overtimeEligible: e.overtimeEligible,
      })),
      unmatchedCount: employees.filter((e) => !e.externalEmployeeId).length,
      projects,
      consumerConfigured: isTripletexConsumerConfigured(),
      applicationName: getTripletexApplicationName(),
      fikenConfigured: isFikenOAuthConfigured(),
    },
  };
}

export async function connectTripletex(employeeToken: string) {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    if (!isTripletexConsumerConfigured()) {
      return {
        success: false as const,
        error: "HMS Nova sin Tripletex-integrasjon er ikke konfigurert på serveren",
      };
    }
    const token = employeeToken.trim();
    if (token.length < 8) {
      return { success: false as const, error: "Ugyldig employee token" };
    }

    const adapter = await getTripletexAdapterForToken(ctx.tenantId, token);
    const who = await adapter.testConnection();
    if (!who.companyId) {
      return { success: false as const, error: "Fant ikke Tripletex-selskap på tokenet" };
    }
    await assertTripletexCompanyAvailable(who.companyId, ctx.tenantId);

    TripletexClient.clearTenantSessions(ctx.tenantId);

    const webhookPlain = randomBytes(32).toString("hex");
    const webhookSecret = hashWebhookSecret(webhookPlain);
    const encrypted = encryptField(token);

    await prisma.tenant.update({
      where: { id: ctx.tenantId },
      data: {
        accountingProvider: "TRIPLETEX",
        tripletexEmployeeToken: encrypted,
        tripletexCompanyId: who.companyId,
        fikenRefreshToken: null,
        fikenCompanySlug: null,
        accountingWebhookSecret: webhookSecret,
        timeRegistrationEnabled: true,
      },
    });

    const txEmployees = await adapter.listEmployees().catch(() => []);
    await pullAccountingMaster(ctx.tenantId);

    const memberships = await prisma.userTenant.findMany({
      where: { tenantId: ctx.tenantId },
      include: { user: { select: { email: true } } },
    });
    for (const m of memberships) {
      const match = txEmployees.find(
        (e) =>
          (e.email && m.user.email && e.email.toLowerCase() === m.user.email.toLowerCase()) ||
          (e.employeeNumber && m.employeeNumber && e.employeeNumber === m.employeeNumber)
      );
      if (match) {
        await prisma.userTenant.update({
          where: { id: m.id },
          data: { externalEmployeeId: match.externalId },
        });
      }
    }
    if (who.employeeId) {
      await prisma.userTenant.updateMany({
        where: { tenantId: ctx.tenantId, userId: ctx.userId, externalEmployeeId: null },
        data: { externalEmployeeId: who.employeeId },
      });
    }

    await ensureDefaultTimesheetActivities(ctx.tenantId, adapter);
    await ensureDefaultKmProducts(ctx.tenantId);

    const targetUrl = `${appBaseUrl()}/api/webhooks/tripletex`;
    try {
      await adapter.subscribeWebhooks(targetUrl, `Bearer ${webhookPlain}`);
    } catch {
      // Webhooks kan feile i testmiljø — masterdata er allerede hentet
    }

    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    revalidatePath("/ansatt/jobber");
    return { success: true as const, data: { companyName: who.companyName, companyId: who.companyId } };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke koble til Tripletex") };
  }
}

export async function refreshTripletexCatalog() {
  try {
    const ctx = await requirePermission("canAccessTimeRegistration");
    await pullAccountingMaster(ctx.tenantId);
    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke hente fra Tripletex") };
  }
}

export async function disconnectTripletex() {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    TripletexClient.clearTenantSessions(ctx.tenantId);
    await prisma.tenant.update({
      where: { id: ctx.tenantId },
      data: {
        accountingProvider: "NONE",
        tripletexEmployeeToken: null,
        tripletexCompanyId: null,
        fikenRefreshToken: null,
        fikenCompanySlug: null,
        accountingWebhookSecret: null,
      },
    });
    revalidatePath("/dashboard/settings");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke koble fra") };
  }
}

export async function saveTripletexMapping(input: {
  activityNormalId?: string | null;
  activityOt50Id?: string | null;
  activityOt100Id?: string | null;
  productKmId?: string | null;
  productKmNonTaxableId?: string | null;
  productMachineHoursId?: string | null;
  absenceProjectId?: string | null;
  absencePayrollTypes?: string[] | null;
  salaryNormalId?: string | null;
  salaryOt50Id?: string | null;
  salaryOt100Id?: string | null;
  templateProjectExternalId?: string | null;
}) {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    let absenceProjectId = input.absenceProjectId || null;
    if (absenceProjectId) {
      const own = await prisma.project.findFirst({
        where: { id: absenceProjectId, tenantId: ctx.tenantId },
        select: { id: true },
      });
      if (!own) {
        return { success: false as const, error: "Fraværsprosjektet tilhører ikke denne virksomheten" };
      }
    }
    await prisma.tenant.update({
      where: { id: ctx.tenantId },
      data: {
        tripletexActivityNormalId: input.activityNormalId || null,
        tripletexActivityOt50Id: input.activityOt50Id || null,
        tripletexActivityOt100Id: input.activityOt100Id || null,
        tripletexProductKmId: input.productKmId || null,
        tripletexProductKmNonTaxableId: input.productKmNonTaxableId || null,
        tripletexProductMachineHoursId: input.productMachineHoursId || null,
        absenceProjectId,
        absencePayrollTypes: input.absencePayrollTypes ?? undefined,
        tripletexSalaryNormalId: input.salaryNormalId || null,
        tripletexSalaryOt50Id: input.salaryOt50Id || null,
        tripletexSalaryOt100Id: input.salaryOt100Id || null,
        tripletexTemplateProjectExternalId: input.templateProjectExternalId || null,
      },
    });
    if (absenceProjectId) {
      await prisma.project.updateMany({
        where: { tenantId: ctx.tenantId, isAbsenceProject: true },
        data: { isAbsenceProject: false },
      });
      await prisma.project.updateMany({
        where: { id: absenceProjectId, tenantId: ctx.tenantId },
        data: { isAbsenceProject: true },
      });
    }
    revalidatePath("/dashboard/settings");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke lagre mapping") };
  }
}

export async function setTimeRegistrationVisibleToEmployees(visible: boolean) {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    await prisma.tenant.update({
      where: { id: ctx.tenantId },
      data: { timeRegistrationVisibleToEmployees: visible },
    });
    revalidatePath("/dashboard/settings");
    revalidatePath("/ansatt");
    revalidatePath("/ansatt/timeregistrering");
    revalidatePath("/dashboard/time-registration");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke lagre synlighet") };
  }
}

const MAX_EMPLOYEE_INVITES = 100;

export async function activateTripletexEmployees() {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    const provider = await getAccountingProvider(ctx.tenantId);
    if (!provider) {
      return { success: false as const, error: "Regnskapssystemet er ikke koblet til" };
    }

    const [txEmployees, members, actor] = await Promise.all([
      provider.listEmployees(),
      prisma.userTenant.findMany({
        where: { tenantId: ctx.tenantId },
        select: {
          userId: true,
          externalEmployeeId: true,
          employeeNumber: true,
          user: { select: { email: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id: ctx.userId },
        select: { id: true, name: true, email: true },
      }),
    ]);
    if (!actor) {
      return { success: false as const, error: "Ikke autentisert" };
    }

    const plan = planTripletexEmployeeActivation({
      employees: txEmployees,
      members: members.map((member) => ({
        userId: member.userId,
        email: member.user.email.toLowerCase(),
        externalEmployeeId: member.externalEmployeeId,
        employeeNumber: member.employeeNumber,
      })),
    });

    let invited = 0;
    let linked = 0;
    const errors: string[] = [];
    const invites = plan.toInvite.slice(0, MAX_EMPLOYEE_INVITES);

    for (const row of invites) {
      const result = await inviteUserIntoTenant({
        tenantId: ctx.tenantId,
        actor,
        data: {
          email: row.email,
          name: row.name,
          role: "ANSATT",
          employeeNumber: row.employeeNumber,
        },
      });
      if (result.success === false) {
        errors.push(`${row.email}: ${result.error}`);
        continue;
      }
      await prisma.userTenant.updateMany({
        where: { tenantId: ctx.tenantId, user: { email: row.email } },
        data: { externalEmployeeId: row.externalId },
      });
      invited += 1;
    }

    for (const row of plan.toLink) {
      await prisma.userTenant.update({
        where: { userId_tenantId: { userId: row.userId, tenantId: ctx.tenantId } },
        data: {
          externalEmployeeId: row.externalId,
          ...(row.fillEmployeeNumber ? { employeeNumber: row.employeeNumber } : {}),
        },
      });
      linked += 1;
    }

    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard/settings/users");
    return {
      success: true as const,
      data: {
        invited,
        linked,
        skippedNoEmail: plan.skippedNoEmail,
        alreadyActive: plan.alreadyActive,
        remaining: Math.max(0, plan.toInvite.length - invites.length),
        errors,
      },
    };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke aktivere ansatte") };
  }
}

export async function setEmployeeOvertimeEligible(userId: string, overtimeEligible: boolean) {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    await prisma.userTenant.update({
      where: { userId_tenantId: { userId, tenantId: ctx.tenantId } },
      data: { overtimeEligible },
    });
    revalidatePath("/dashboard/settings");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke lagre overtid") };
  }
}

export async function mapTenantEmployee(userId: string, externalEmployeeId: string) {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    await prisma.userTenant.update({
      where: { userId_tenantId: { userId, tenantId: ctx.tenantId } },
      data: { externalEmployeeId: externalEmployeeId || null },
    });
    revalidatePath("/dashboard/settings");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke koble ansatt") };
  }
}

export async function listCachedCustomers(query?: string) {
  const ctx = await getAuthContext();
  if (!ctx) return [];
  const trimmed = query?.trim() ?? "";
  if (trimmed.length < 2) return [];
  return prisma.accountingCustomer.findMany({
    where: {
      tenantId: ctx.tenantId,
      isInactive: false,
      OR: [
        { name: { contains: trimmed } },
        { organizationNumber: { contains: trimmed } },
      ],
    },
    orderBy: { name: "asc" },
    take: 50,
  });
}

export async function listCachedProducts(query?: string) {
  const ctx = await getAuthContext();
  if (!ctx) return [];
  if ((query?.trim() ?? "").length < 2) return [];
  const products = await prisma.accountingProduct.findMany({
    where: { tenantId: ctx.tenantId, isInactive: false },
    orderBy: { name: "asc" },
    take: 400,
  });
  return filterProductsByAndQuery(products, query ?? "").slice(0, 80);
}

async function loadFieldDepartments(tenantId: string) {
  const read = () =>
    prisma.accountingDepartment.findMany({
      where: { tenantId },
      select: { externalId: true, name: true },
      orderBy: { name: "asc" },
    });
  const cached = await read();
  if (cached.length > 0) return cached;
  const provider = await getAccountingProvider(tenantId);
  if (!provider) return cached;
  const rows = await provider.listDepartments().catch(() => []);
  if (rows.length === 0) return cached;
  await upsertDepartments(tenantId, rows);
  return read();
}

export async function listFieldJobOptions() {
  const ctx = await getAuthContext();
  if (!ctx) return { managers: [], templates: [], departments: [], defaultTemplateId: null as string | null };
  const [managers, templates, departments, tenant] = await Promise.all([
    prisma.userTenant.findMany({
      where: { tenantId: ctx.tenantId, externalEmployeeId: { not: null } },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.project.findMany({
      where: { tenantId: ctx.tenantId, externalProjectId: { not: null } },
      select: { name: true, externalProjectId: true },
      orderBy: { name: "asc" },
      take: 200,
    }),
    loadFieldDepartments(ctx.tenantId),
    prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { tripletexTemplateProjectExternalId: true },
    }),
  ]);
  const defaultTemplateId = tenant?.tripletexTemplateProjectExternalId ?? null;
  const ordered = [...templates].sort((a, b) => {
    if (a.externalProjectId === defaultTemplateId) return -1;
    if (b.externalProjectId === defaultTemplateId) return 1;
    return a.name.localeCompare(b.name, "nb");
  });
  return {
    managers: managers.map((row) => ({
      userId: row.userId,
      name: row.user.name || row.user.email,
    })),
    templates: ordered
      .filter((row): row is { name: string; externalProjectId: string } => Boolean(row.externalProjectId))
      .map((row) => ({ externalId: row.externalProjectId, name: row.name })),
    departments,
    defaultTemplateId,
  };
}

export async function createFieldJob(input: {
  name: string;
  customerExternalId?: string;
  location?: string;
  description?: string;
  jobKind?: "SERVICE" | "HMS";
  parentId?: string;
  contactExternalId?: string;
  contactName?: string;
  contactPhone?: string;
  departmentExternalId?: string;
  reference?: string;
  startDate?: string;
  projectManagerId?: string;
  priceTemplateExternalId?: string;
}) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) return { success: false as const, error: "Ikke autentisert" };
    if (!ctx.permissions.canAccessTimeRegistration) {
      return { success: false as const, error: "Ingen tilgang til timeregistrering" };
    }
    if (!ctx.permissions.canCreateFieldProject) {
      return {
        success: false as const,
        error: "Ansatte kan ikke opprette prosjekt. Administrator slår det på under Innstillinger → Regnskap.",
      };
    }
    const tenant = await prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { accountingProvider: true },
    });

    const name = input.name.trim();
    if (name.length < 2) {
      return { success: false as const, error: "Skriv prosjektnavn" };
    }
    const accountingOn = isAccountingEnabled(tenant?.accountingProvider);
    if (accountingOn && !input.priceTemplateExternalId?.trim()) {
      return { success: false as const, error: "Velg malprosjekt å hente priser fra" };
    }
    const contactName = input.contactName?.trim() ?? "";
    const contactPhone = input.contactPhone?.trim() ?? "";
    if (!input.contactExternalId && !(contactName && contactPhone)) {
      return { success: false as const, error: "Kontaktperson med telefon er påkrevd" };
    }

    let clientName: string | null = null;
    let externalCustomerId: string | null = null;
    if (input.customerExternalId) {
      const customer = await prisma.accountingCustomer.findUnique({
        where: {
          tenantId_externalId: {
            tenantId: ctx.tenantId,
            externalId: input.customerExternalId,
          },
        },
      });
      if (!customer) {
        return { success: false as const, error: "Kunde ikke funnet" };
      }
      clientName = customer.name;
      externalCustomerId = customer.externalId;
    }

    let parentId: string | null = input.parentId ?? null;
    if (parentId) {
      const parent = await prisma.project.findFirst({
        where: { id: parentId, tenantId: ctx.tenantId },
        select: { id: true, externalCustomerId: true, clientName: true },
      });
      if (!parent) return { success: false as const, error: "Hovedprosjekt ikke funnet" };
      if (!externalCustomerId) {
        externalCustomerId = parent.externalCustomerId;
        clientName = parent.clientName;
      }
    }

    const project = await prisma.project.create({
      data: {
        tenantId: ctx.tenantId,
        name,
        location: input.location?.trim() || null,
        description: input.description?.trim() || null,
        orderNumber: input.reference?.trim() || null,
        clientName,
        status: "ACTIVE",
        startDate: input.startDate ? new Date(input.startDate) : new Date(),
        jobKind: input.jobKind ?? "SERVICE",
        billingStatus: "OPEN",
        externalCustomerId,
        parentId,
        contactExternalId: input.contactExternalId || null,
        contactName: contactName || null,
        contactPhone: contactPhone || null,
        departmentExternalId: input.departmentExternalId || null,
        projectManagerId: input.projectManagerId || null,
        createdById: ctx.userId,
      },
    });

    if (isAccountingEnabled(tenant?.accountingProvider)) {
      await enqueueAccountingJob({
        tenantId: ctx.tenantId,
        entityType: "Project",
        entityId: project.id,
        action: "CREATE_PROJECT",
        payload: {
          customerExternalId: externalCustomerId,
          priceTemplateExternalId: input.priceTemplateExternalId || null,
        },
      });
      const job = await prisma.accountingSyncJob.findFirst({
        where: { tenantId: ctx.tenantId, entityId: project.id, action: "CREATE_PROJECT" },
        orderBy: { createdAt: "desc" },
        select: { lastError: true },
      });
      if (job?.lastError) {
        return { success: false as const, error: job.lastError };
      }
    }

    revalidatePath("/ansatt/jobber");
    revalidatePath("/ansatt/timeregistrering");
    revalidatePath("/dashboard/projects");
    return { success: true as const, data: project };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke opprette jobb") };
  }
}

export async function completeFieldJob(projectId: string) {
  try {
    const ctx = await requirePermission("canCreateFieldProject");
    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: ctx.tenantId },
    });
    if (!project) return { success: false as const, error: "Jobb ikke funnet" };

    await prisma.project.update({
      where: { id: projectId },
      data: { status: "COMPLETED", billingStatus: "READY", endDate: new Date() },
    });

    await enqueueAccountingJob({
      tenantId: ctx.tenantId,
      entityType: "Project",
      entityId: projectId,
      action: "UPDATE_PROJECT",
      payload: {},
    });

    revalidatePath("/ansatt/jobber");
    revalidatePath("/dashboard/projects");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke fullføre jobben") };
  }
}

export async function promoteJobToHms(projectId: string) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) return { success: false as const, error: "Ikke autentisert" };
    const project = await prisma.project.findFirst({
      where: { id: projectId, tenantId: ctx.tenantId },
    });
    if (!project) return { success: false as const, error: "Jobb ikke funnet" };

    await prisma.project.update({
      where: { id: projectId },
      data: { jobKind: jobKindAfterPromote() },
    });
    // Ingen CREATE_PROJECT — samme externalProjectId beholdes.
    revalidatePath(`/ansatt/jobber/${projectId}`);
    revalidatePath(`/dashboard/projects/${projectId}`);
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke løfte jobben") };
  }
}

export async function addUsageLine(input: {
  projectId: string;
  kind: "PRODUCT" | "MACHINE" | "KM";
  productExternalId: string;
  quantity: number;
  comment?: string;
  isPrivateCar?: boolean;
  carKind?: CarKind;
}) {
  try {
    const ctx = await requirePermission("canCreateFieldProject");
    if (input.quantity <= 0) {
      return { success: false as const, error: input.kind === "KM" ? "Antall km må være over 0" : "Antall må være større enn 0" };
    }

    const project = await prisma.project.findFirst({
      where: { id: input.projectId, tenantId: ctx.tenantId },
    });
    if (!project || project.status !== "ACTIVE") {
      return { success: false as const, error: "Jobben er ikke aktiv" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: {
        tripletexProductKmId: true,
        tripletexProductKmNonTaxableId: true,
        defaultKmRate: true,
        kmAllowanceTaxable: true,
      },
    });

    if (input.kind === "KM") {
      const mapping = await ensureDefaultKmProducts(ctx.tenantId);
      const carKind: CarKind =
        input.carKind === "PRIVATE" || input.carKind === "COMPANY"
          ? input.carKind
          : input.isPrivateCar
            ? "PRIVATE"
            : "COMPANY";
      const built = buildKmRegistration({
        carKind,
        tenantKmAllowanceTaxable: Boolean(tenant?.kmAllowanceTaxable),
        taxableProductId: mapping.taxable ?? tenant?.tripletexProductKmId,
        nonTaxableProductId: mapping.nonTaxable ?? tenant?.tripletexProductKmNonTaxableId,
        defaultKmRate: tenant?.defaultKmRate,
      });
      const product =
        built.productExternalId !== "km"
          ? await prisma.accountingProduct.findUnique({
              where: {
                tenantId_externalId: { tenantId: ctx.tenantId, externalId: built.productExternalId },
              },
            })
          : null;
      const line = await prisma.projectUsageLine.create({
        data: {
          tenantId: ctx.tenantId,
          projectId: input.projectId,
          userId: ctx.userId,
          date: new Date(),
          kind: "KM",
          productExternalId: built.productExternalId,
          productName: product?.name ?? built.productName,
          quantity: input.quantity,
          unitPrice: product?.priceExclVat ?? built.unitPrice,
          comment: input.comment?.trim() || null,
          isPrivateCar: built.isPrivateCar,
          kmTaxable: built.kmTaxable,
          syncStatus: "PENDING",
        },
      });
      if (built.createMileage) {
        const rate = product?.priceExclVat ?? tenant?.defaultKmRate;
        await prisma.mileageEntry.create({
          data: {
            tenantId: ctx.tenantId,
            projectId: input.projectId,
            userId: ctx.userId,
            date: new Date(),
            kilometers: input.quantity,
            ratePerKm: rate,
            amount: (rate ?? 0) * input.quantity,
            comment: input.comment?.trim() || null,
            syncStatus: "PENDING",
          },
        });
      }
      await enqueueAccountingJob({
        tenantId: ctx.tenantId,
        entityType: "ProjectUsageLine",
        entityId: line.id,
        action: "UPSERT_LINE",
        payload: {},
      });
      revalidatePath(`/ansatt/jobber/${input.projectId}`);
      return { success: true as const, data: line };
    }

    const product = await prisma.accountingProduct.findUnique({
      where: { tenantId_externalId: { tenantId: ctx.tenantId, externalId: input.productExternalId } },
    });
    if (!product) {
      return { success: false as const, error: "Produkt ikke funnet" };
    }

    const line = await prisma.projectUsageLine.create({
      data: {
        tenantId: ctx.tenantId,
        projectId: input.projectId,
        userId: ctx.userId,
        date: new Date(),
        kind: input.kind,
        productExternalId: input.productExternalId,
        productName: product.name,
        quantity: input.quantity,
        unitPrice: product.priceExclVat,
        comment: input.comment?.trim() || null,
        syncStatus: "PENDING",
      },
    });

    await enqueueAccountingJob({
      tenantId: ctx.tenantId,
      entityType: "ProjectUsageLine",
      entityId: line.id,
      action: "UPSERT_LINE",
      payload: {},
    });

    revalidatePath(`/ansatt/jobber/${input.projectId}`);
    return { success: true as const, data: line };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke legge til linje") };
  }
}

export async function addJobTimeEntry(input: {
  projectId: string;
  hours: number;
  timeType: "NORMAL" | "OVERTIME_50" | "OVERTIME_100";
  comment?: string;
}) {
  try {
    const ctx = await requirePermission("canCreateFieldProject");
    if (input.hours <= 0 || input.hours > 24) {
      return { success: false as const, error: "Timer må være mellom 0 og 24" };
    }

    const project = await prisma.project.findFirst({
      where: { id: input.projectId, tenantId: ctx.tenantId },
    });
    if (!project || project.status !== "ACTIVE") {
      return { success: false as const, error: "Jobben er ikke aktiv" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: {
        timeRegistrationEnabled: true,
        tripletexActivityNormalId: true,
        tripletexActivityOt50Id: true,
        tripletexActivityOt100Id: true,
      },
    });
    if (!tenant?.timeRegistrationEnabled) {
      return { success: false as const, error: "Timeregistrering er ikke aktivert" };
    }
    const hiddenFromEmployee = await denyEmployeeTimeRegistration(ctx);
    if (hiddenFromEmployee) {
      return { success: false as const, error: hiddenFromEmployee };
    }

    const activityId = activityIdForTimeType(input.timeType, {
      normal: tenant.tripletexActivityNormalId,
      ot50: tenant.tripletexActivityOt50Id,
      ot100: tenant.tripletexActivityOt100Id,
    });

    const entry = await prisma.timeEntry.create({
      data: {
        tenantId: ctx.tenantId,
        projectId: input.projectId,
        userId: ctx.userId,
        date: new Date(),
        hours: input.hours,
        timeType: input.timeType,
        comment: input.comment?.trim() || null,
        billingActivityId: activityId,
        approvalStatus: "SUBMITTED",
        syncStatus: "IDLE",
      },
    });

    revalidatePath(`/ansatt/jobber/${input.projectId}`);
    revalidatePath("/ansatt/jobber");
    revalidatePath("/ansatt/timeregistrering");
    return { success: true as const, data: entry };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke registrere timer") };
  }
}

export async function getInvoicePreview(projectId: string) {
  const ctx = await requirePermission("canInvoiceProject");
  const project = await prisma.project.findFirst({
    where: { id: projectId, tenantId: ctx.tenantId },
    include: {
      timeEntries: { where: { invoicedAt: null } },
      usageLines: { where: { invoicedAt: null } },
    },
  });
  if (!project) return { success: false as const, error: "Prosjekt ikke funnet" };

  const tenant = await prisma.tenant.findUnique({
    where: { id: ctx.tenantId },
    select: { defaultHourlyRate: true, overtime50Multiplier: true, overtime100Multiplier: true },
  });
  const baseRate = tenant?.defaultHourlyRate ?? 0;

  const lines = [
    ...project.timeEntries.map((e) => {
      const multiplier =
        e.timeType === "OVERTIME_100" || e.timeType === "WEEKEND"
          ? tenant?.overtime100Multiplier ?? 2
          : e.timeType === "OVERTIME_50" || e.timeType === "OVERTIME_40"
            ? tenant?.overtime50Multiplier ?? 1.5
            : 1;
      const unit = baseRate * multiplier;
      return {
        kind: "TIME" as const,
        id: e.id,
        description: `${timeTypeLabel(e.timeType)} (${e.hours} t)`,
        count: e.hours,
        unitPrice: unit,
        amount: e.hours * unit,
      };
    }),
    ...project.usageLines.map((l) => ({
      kind: "USAGE" as const,
      id: l.id,
      description: l.productName,
      count: l.quantity,
      unitPrice: l.unitPrice ?? 0,
      amount: l.quantity * (l.unitPrice ?? 0),
      productExternalId: l.productExternalId,
    })),
  ];

  const total = lines.reduce((s, l) => s + l.amount, 0);
  return {
    success: true as const,
    data: {
      project: {
        id: project.id,
        name: project.name,
        clientName: project.clientName,
        billingStatus: project.billingStatus,
        externalOrderId: project.externalOrderId,
        externalProjectId: project.externalProjectId,
        externalCustomerId: project.externalCustomerId,
      },
      lines,
      total,
    },
  };
}

export async function createUnsentProjectInvoice(projectId: string) {
  try {
    const ctx = await requirePermission("canInvoiceProject");
    const preview = await getInvoicePreview(projectId);
    if (!preview.success) {
      return { success: false as const, error: preview.error };
    }
    const { project, lines } = preview.data;
    if (!project.externalCustomerId || !project.externalProjectId) {
      return { success: false as const, error: "Jobben er ikke synket til Tripletex ennå" };
    }
    if (lines.length === 0) {
      return { success: false as const, error: "Ingen linjer å fakturere" };
    }

    const provider = await getAccountingProvider(ctx.tenantId);
    if (!provider) {
      return { success: false as const, error: "Regnskapssystem er ikke aktivert" };
    }

    const invoiceDate = new Date().toISOString().slice(0, 10);
    const created = await provider.createUnsentInvoice({
      orderExternalId: project.externalOrderId,
      projectExternalId: project.externalProjectId,
      customerExternalId: project.externalCustomerId,
      invoiceDate,
      lines: lines.map((l) => ({
        description: l.description,
        count: l.count,
        productExternalId: "productExternalId" in l ? l.productExternalId : undefined,
        unitPriceExclVat: l.unitPrice || undefined,
      })),
    });

    const now = new Date();
    await prisma.$transaction([
      prisma.project.update({
        where: { id: projectId },
        data: { billingStatus: "INVOICED", status: "COMPLETED", externalOrderId: project.externalOrderId },
      }),
      prisma.timeEntry.updateMany({
        where: { projectId, tenantId: ctx.tenantId, invoicedAt: null },
        data: { invoicedAt: now },
      }),
      prisma.projectUsageLine.updateMany({
        where: { projectId, tenantId: ctx.tenantId, invoicedAt: null },
        data: { invoicedAt: now },
      }),
      prisma.mileageEntry.updateMany({
        where: { projectId, tenantId: ctx.tenantId, invoicedAt: null },
        data: { invoicedAt: now },
      }),
      prisma.projectInvoice.create({
        data: {
          tenantId: ctx.tenantId,
          projectId,
          createdById: ctx.userId,
          externalInvoiceId: created.invoiceId,
          invoiceNumber: created.number,
          amountExclVat: created.amountExclVat ?? preview.data.total,
        },
      }),
    ]);

    await enqueueAccountingJob({
      tenantId: ctx.tenantId,
      entityType: "Project",
      entityId: projectId,
      action: "UPDATE_PROJECT",
      payload: {},
    });

    revalidatePath("/dashboard/projects");
    return {
      success: true as const,
      data: { invoiceNumber: created.number, invoiceId: created.invoiceId },
    };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke opprette faktura") };
  }
}

function timeTypeLabel(type: string): string {
  switch (type) {
    case "OVERTIME_50":
    case "OVERTIME_40":
      return "Overtid 50 %";
    case "OVERTIME_100":
    case "WEEKEND":
      return "Overtid 100 %";
    default:
      return "Ordinær tid";
  }
}
