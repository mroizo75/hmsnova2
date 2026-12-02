"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import { enqueueAccountingJob, ensureDefaultKmProducts, syncProjectToAccounting } from "@/lib/accounting/sync";
import { isAccountingEnabled } from "@/lib/accounting/factory";
import { canEnqueueTimesheetSync } from "@/lib/time/approval";
import { getAuthContext } from "@/lib/server-authorization";
import { denyEmployeeTimeRegistration } from "@/server/time/employee-time-gate";
import { dayIndexInWeek, weekDateRange } from "@/lib/time/week-range";
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  getWeek,
} from "date-fns";
import { nb } from "date-fns/locale";
import { isHmsOperationalRole } from "@/lib/rbac";

async function enqueueTimeSync(tenantId: string, entryId: string) {
  const entry = await prisma.timeEntry.findFirst({
    where: { id: entryId, tenantId },
    select: { approvalStatus: true },
  });
  if (!entry || !canEnqueueTimesheetSync(entry.approvalStatus)) return;
  await enqueueAccountingJob({
    tenantId,
    entityType: "TimeEntry",
    entityId: entryId,
    action: "UPSERT_TIME",
    payload: {},
  });
}

async function enqueueRecentTimeSync(tenantId: string, projectId: string, userId: string, date: Date) {
  const entries = await prisma.timeEntry.findMany({
    where: {
      tenantId,
      projectId,
      userId,
      date,
      createdAt: { gte: new Date(Date.now() - 15_000) },
    },
    select: { id: true },
  });
  for (const e of entries) {
    await enqueueTimeSync(tenantId, e.id);
  }
}

async function getSessionContext() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    throw new Error("Ikke autentisert");
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { tenants: true },
  });
  if (!user) throw new Error("Bruker ikke funnet");
  const userTenant = user.tenants.find((t) => t.tenantId === session.user.tenantId);
  if (!userTenant) throw new Error("Bruker er ikke tilknyttet virksomhet");
  return { user, tenantId: session.user.tenantId, role: userTenant.role };
}

function getDateRange(
  period: "week" | "month" | "year",
  year?: number,
  month?: number,
  week?: number
): { from: Date; to: Date } {
  const now = new Date();
  const y = year ?? now.getFullYear();

  if (period === "week") {
    const w = week ?? getWeek(now, { weekStartsOn: 1, locale: nb });
    const from = startOfWeek(new Date(y, 0, 1 + (w - 1) * 7), {
      weekStartsOn: 1,
      locale: nb,
    });
    const to = endOfWeek(from, { weekStartsOn: 1, locale: nb });
    return { from, to };
  }

  if (period === "month") {
    const m = (month ?? now.getMonth() + 1) - 1;
    const from = startOfMonth(new Date(y, m, 1));
    const to = endOfMonth(from);
    return { from, to };
  }

  const from = startOfYear(new Date(y, 0, 1));
  const to = endOfYear(from);
  return { from, to };
}

export async function getTimeRegistrationConfig(tenantId: string) {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        timeRegistrationEnabled: true,
        weeklyHoursNorm: true,
        overtime50Multiplier: true,
        overtime40Multiplier: true,
        overtime100Multiplier: true,
        useOvertime40Percent: true,
        defaultKmRate: true,
        kmAllowanceTaxable: true,
        lunchBreakMinutes: true,
        eveningOvertimeFromHour: true,
        saturdayOvertime40LimitHours: true,
        defaultHourlyRate: true,
        approximateTaxPercent: true,
        dayStartHour: true,
        dayEndHour: true,
        overtime50CapHours: true,
        saturdayOt50UntilHour: true,
      },
    });
    if (!tenant) return { success: false, error: "Virksomhet ikke funnet" };
    return { success: true, data: tenant };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function updateTimeRegistrationConfig(
  tenantId: string,
  data: {
    timeRegistrationEnabled?: boolean;
    employeesCanCreateProjects?: boolean;
    weeklyHoursNorm?: number;
    overtime50Multiplier?: number;
    overtime40Multiplier?: number;
    overtime100Multiplier?: number;
    useOvertime40Percent?: boolean;
    defaultKmRate?: number;
    kmAllowanceTaxable?: boolean;
    lunchBreakMinutes?: number;
    dayStartHour?: number;
    dayEndHour?: number;
    overtime50CapHours?: number;
    saturdayOt50UntilHour?: number;
    eveningOvertimeFromHour?: number | null;
    saturdayOvertime40LimitHours?: number | null;
    defaultHourlyRate?: number | null;
    approximateTaxPercent?: number | null;
  }
) {
  try {
    const { user, role, tenantId: sessionTenantId } = await getSessionContext();
    if (role !== "ADMIN") {
      return { success: false, error: "Kun administrator kan endre innstillinger" };
    }
    if (tenantId !== sessionTenantId) {
      return { success: false, error: "Ingen tilgang" };
    }

    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        timeRegistrationEnabled: data.timeRegistrationEnabled,
        employeesCanCreateProjects: data.employeesCanCreateProjects,
        weeklyHoursNorm: data.weeklyHoursNorm,
        overtime50Multiplier: data.overtime50Multiplier,
        overtime40Multiplier: data.overtime40Multiplier,
        overtime100Multiplier: data.overtime100Multiplier,
        useOvertime40Percent: data.useOvertime40Percent,
        defaultKmRate: data.defaultKmRate,
        kmAllowanceTaxable: data.kmAllowanceTaxable,
        lunchBreakMinutes: data.lunchBreakMinutes,
        dayStartHour: data.dayStartHour,
        dayEndHour: data.dayEndHour,
        overtime50CapHours: data.overtime50CapHours,
        saturdayOt50UntilHour: data.saturdayOt50UntilHour,
        eveningOvertimeFromHour: data.eveningOvertimeFromHour,
        saturdayOvertime40LimitHours: data.saturdayOvertime40LimitHours,
        defaultHourlyRate: data.defaultHourlyRate,
        approximateTaxPercent: data.approximateTaxPercent,
      },
    });

    revalidatePath("/dashboard/time-registration");
    revalidatePath("/dashboard/settings");
    revalidatePath("/ansatt/timeregistrering");
    revalidatePath("/ansatt/jobber");
    revalidatePath("/ansatt");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

// ============================================================================
// PROJECTS
// ============================================================================

export async function getProjects(tenantId: string, activeOnly = true) {
  try {
    await getSessionContext();

    const projects = await prisma.project.findMany({
      where: {
        tenantId,
        ...(activeOnly ? { status: "ACTIVE" } : {}),
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        _count: {
          select: { timeEntries: true, mileageEntries: true },
        },
      },
      orderBy: { name: "asc" },
    });
    return { success: true, data: projects };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message, data: [] };
  }
}

export async function createProject(input: {
  tenantId: string;
  name: string;
  code?: string;
  description?: string;
}) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) return { success: false, error: "Ikke autentisert" };
    if (!ctx.permissions.canAccessTimeRegistration) {
      return { success: false, error: "Ingen tilgang til å opprette prosjekt" };
    }
    if (ctx.role === "ANSATT" && !ctx.permissions.canCreateFieldProject) {
      return {
        success: false,
        error: "Ansatte kan ikke opprette prosjekt. Administrator slår det på under Innstillinger → Regnskap.",
      };
    }
    if (ctx.tenantId !== input.tenantId) {
      return { success: false, error: "Ingen tilgang" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: { accountingProvider: true },
    });

    const project = await prisma.project.create({
      data: {
        tenantId: input.tenantId,
        name: input.name.trim(),
        code: input.code?.trim() || null,
        description: input.description?.trim() || null,
        createdById: ctx.userId,
        jobKind: "SERVICE",
        billingStatus: "OPEN",
        status: "ACTIVE",
        startDate: new Date(),
      },
    });
    if (isAccountingEnabled(tenant?.accountingProvider)) {
      await enqueueAccountingJob({
        tenantId: input.tenantId,
        entityType: "Project",
        entityId: project.id,
        action: "CREATE_PROJECT",
        payload: {},
      });
    }
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    revalidatePath("/ansatt/jobber");
    triggerRealtimeEvent(ctx.tenantId, "time-registration-updated");
    return { success: true, data: project };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function updateProject(
  id: string,
  input: { name?: string; code?: string; description?: string; status?: "ACTIVE" | "COMPLETED" }
) {
  try {
    const { user, tenantId } = await getSessionContext();
    const role = user.tenants.find((t) => t.tenantId === tenantId)?.role;
    if (role !== "ADMIN" && !isHmsOperationalRole(role) && role !== "LEDER") {
      return { success: false, error: "Ingen tilgang til å redigere prosjekt" };
    }

    await prisma.project.update({
      where: { id, tenantId },
      data: {
        name: input.name?.trim(),
        code: input.code?.trim() ?? undefined,
        description: input.description?.trim() ?? undefined,
        status: input.status,
      },
    });
    await syncProjectToAccounting(tenantId, id);
    revalidatePath("/dashboard/time-registration");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function deleteProject(id: string) {
  try {
    const { user, tenantId } = await getSessionContext();
    const role = user.tenants.find((t) => t.tenantId === tenantId)?.role;
    if (role !== "ADMIN" && !isHmsOperationalRole(role)) {
      return { success: false, error: "Kun admin/HMS kan slette prosjekter" };
    }

    await prisma.project.delete({ where: { id, tenantId } });
    revalidatePath("/dashboard/time-registration");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

// ============================================================================
// TIME ENTRIES
// ============================================================================

type TimeEntryTypeValue =
  | "NORMAL"
  | "OVERTIME_50"
  | "OVERTIME_40"
  | "OVERTIME_100"
  | "WEEKEND"
  | "TRAVEL"
  | "SICK_LEAVE";

/** Automatisk overtidsberegning: daglig norm (f.eks. 7,5 t) fra weeklyHoursNorm / 5 */
function getDailyNorm(weeklyHoursNorm: number): number {
  return weeklyHoursNorm / 5;
}

/** Parse "HH:mm" eller "HH" til desimaltimer (0–24) */
function parseTimeToHours(s: string): number | null {
  const m = s.trim().match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = m[2] ? parseInt(m[2], 10) : 0;
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h + min / 60;
}

/** Bestem overtidstype fra tenant-regler: helg = WEEKEND; arbeid etter kl X = 100 %; ellers 50 % eller 40 % */
function resolveOvertimeType(
  date: Date,
  workedUntilHour: number | null | undefined,
  eveningOvertimeFromHour: number | null,
  useOvertime40Percent: boolean
): TimeEntryTypeValue {
  const d = new Date(date);
  const day = d.getDay();
  const isWeekend = day === 0 || day === 6;

  if (isWeekend) return "WEEKEND";
  if (
    workedUntilHour != null &&
    eveningOvertimeFromHour != null &&
    workedUntilHour >= eveningOvertimeFromHour
  ) {
    return "OVERTIME_100";
  }
  return useOvertime40Percent ? "OVERTIME_40" : "OVERTIME_50";
}

export async function createTimeEntry(input: {
  tenantId: string;
  projectId: string;
  date: Date;
  hours: number;
  mode: "work" | "travel" | "sick";
  /** Arbeidet til kl (0–23). Hvis satt og ≥ eveningOvertimeFromHour = 100 % overtid man–fre */
  workedUntilHour?: number | null;
  /** Alternativ: Fra/til-klokkeslett. Total = (To − From) − Lunch − M.Driving − E.Driving */
  fromToInput?: {
    from: string;
    to: string;
    lunchMinutes?: number;
    drivingMorningMinutes?: number;
    drivingEveningMinutes?: number;
  };
  comment?: string;
}) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    if (tenantId !== input.tenantId) {
      return { success: false, error: "Ingen tilgang" };
    }
    const hiddenFromEmployee = await denyEmployeeTimeRegistration({ tenantId, role });
    if (hiddenFromEmployee) {
      return { success: false, error: hiddenFromEmployee };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        timeRegistrationEnabled: true,
        weeklyHoursNorm: true,
        lunchBreakMinutes: true,
        eveningOvertimeFromHour: true,
        useOvertime40Percent: true,
        saturdayOvertime40LimitHours: true,
      },
    });
    if (!tenant?.timeRegistrationEnabled) {
      return { success: false, error: "Timeregistrering er ikke aktivert for denne virksomheten" };
    }

    const project = await prisma.project.findFirst({
      where: { id: input.projectId, tenantId },
    });
    if (!project || project.status !== "ACTIVE") {
      return { success: false, error: "Prosjekt ikke funnet eller ikke aktivt" };
    }

    const date = new Date(input.date);
    const comment = input.comment?.trim() || null;
    const lunchMinutes = tenant?.lunchBreakMinutes ?? 30;
    const lunchHours = lunchMinutes / 60;

    let actualClockHours = input.hours;
    let workedUntilHour = input.workedUntilHour;

    if (input.fromToInput && input.mode === "work") {
      const fromH = parseTimeToHours(input.fromToInput.from);
      const toH = parseTimeToHours(input.fromToInput.to);
      if (fromH == null || toH == null) {
        return { success: false, error: "Ugyldig fra/til-klokkeslett (bruk HH:mm eller HH)" };
      }
      let span = toH - fromH;
      if (span < 0) span += 24;
      const lunch = (input.fromToInput.lunchMinutes ?? lunchMinutes) / 60;
      const drivingM = (input.fromToInput.drivingMorningMinutes ?? 0) / 60;
      const drivingE = (input.fromToInput.drivingEveningMinutes ?? 0) / 60;
      actualClockHours = Math.max(0, span - lunch - drivingM - drivingE);
      workedUntilHour = Math.floor(toH) + (toH % 1 >= 0.5 ? 1 : 0);
    }
    if (actualClockHours <= 0 || actualClockHours > 24) {
      return { success: false, error: "Timer må være mellom 0 og 24" };
    }

    if (input.mode === "travel") {
      const entry = await prisma.timeEntry.create({
        data: {
          tenantId,
          projectId: input.projectId,
          userId: user.id,
          date,
          hours: actualClockHours,
          timeType: "TRAVEL",
          comment,
        },
      });
      revalidatePath("/dashboard/time-registration");
      revalidatePath("/ansatt/timeregistrering");
      triggerRealtimeEvent(tenantId, "time-registration-updated");
      await enqueueTimeSync(tenantId, entry.id);
      return { success: true, data: entry };
    }

    if (input.mode === "sick") {
      const actualHours = Math.max(0, actualClockHours - lunchHours);
      if (actualHours <= 0) {
        return { success: false, error: "Sykefravær (etter lunsj) må være over 0" };
      }
      const entry = await prisma.timeEntry.create({
        data: {
          tenantId,
          projectId: input.projectId,
          userId: user.id,
          date,
          hours: actualHours,
          timeType: "SICK_LEAVE",
          comment,
        },
      });
      revalidatePath("/dashboard/time-registration");
      revalidatePath("/ansatt/timeregistrering");
      triggerRealtimeEvent(tenantId, "time-registration-updated");
      await enqueueTimeSync(tenantId, entry.id);
      return { success: true, data: entry };
    }

    // mode === "work": ved fromToInput er actualClockHours allerede netto (minus lunsj/reise)
    const actualHours =
      input.fromToInput && input.mode === "work"
        ? actualClockHours
        : Math.max(0, actualClockHours - lunchHours);
    if (actualHours <= 0) {
      return { success: false, error: "Arbeidstimer (etter lunsj) må være over 0" };
    }

    const dailyNorm = getDailyNorm(tenant.weeklyHoursNorm ?? 37.5);
    const overtimeType = resolveOvertimeType(
      date,
      workedUntilHour,
      tenant.eveningOvertimeFromHour,
      tenant.useOvertime40Percent ?? false
    );

    if (actualHours <= dailyNorm) {
      const entry = await prisma.timeEntry.create({
        data: {
          tenantId,
          projectId: input.projectId,
          userId: user.id,
          date,
          hours: actualHours,
          timeType: "NORMAL",
          comment,
        },
      });
      revalidatePath("/dashboard/time-registration");
      revalidatePath("/ansatt/timeregistrering");
      triggerRealtimeEvent(tenantId, "time-registration-updated");
      await enqueueTimeSync(tenantId, entry.id);
      return { success: true, data: entry };
    }

    const normalHours = dailyNorm;
    const overtimeHours = actualHours - dailyNorm;
    const isSaturday = date.getDay() === 6;
    const satLimit = tenant.saturdayOvertime40LimitHours;

    if (isSaturday && satLimit != null && satLimit > 0 && overtimeHours > 0) {
      const overtime40Part = Math.min(overtimeHours, satLimit);
      const overtime100Part = Math.max(0, overtimeHours - satLimit);
      const entries: any[] = [
        prisma.timeEntry.create({
          data: {
            tenantId,
            projectId: input.projectId,
            userId: user.id,
            date,
            hours: normalHours,
            timeType: "NORMAL",
            comment,
          },
        }),
      ];
      if (overtime40Part > 0) {
        entries.push(
          prisma.timeEntry.create({
            data: {
              tenantId,
              projectId: input.projectId,
              userId: user.id,
              date,
              hours: overtime40Part,
              timeType: "OVERTIME_40",
              workedUntilHour: workedUntilHour ?? null,
              comment,
            },
          })
        );
      }
      if (overtime100Part > 0) {
        entries.push(
          prisma.timeEntry.create({
            data: {
              tenantId,
              projectId: input.projectId,
              userId: user.id,
              date,
              hours: overtime100Part,
              timeType: "OVERTIME_100",
              workedUntilHour: workedUntilHour ?? null,
              comment,
            },
          })
        );
      }
      await prisma.$transaction(entries);
    } else {
      await prisma.$transaction([
        prisma.timeEntry.create({
          data: {
            tenantId,
            projectId: input.projectId,
            userId: user.id,
            date,
            hours: normalHours,
            timeType: "NORMAL",
            comment,
          },
        }),
        prisma.timeEntry.create({
          data: {
            tenantId,
            projectId: input.projectId,
            userId: user.id,
            date,
            hours: overtimeHours,
            timeType: overtimeType,
            workedUntilHour: workedUntilHour ?? null,
            comment,
          },
        }),
      ]);
    }
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    await enqueueRecentTimeSync(tenantId, input.projectId, user.id, date);
    return { success: true, data: null };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function updateTimeEntry(
  id: string,
  input: { date?: Date; hours?: number; timeType?: string; comment?: string }
) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    const hiddenFromEmployee = await denyEmployeeTimeRegistration({ tenantId, role });
    if (hiddenFromEmployee) return { success: false, error: hiddenFromEmployee };
    const isAdmin = ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"].includes(role || "");

    const existing = await prisma.timeEntry.findUnique({
      where: { id, tenantId },
    });
    if (!existing) return { success: false, error: "Registrering ikke funnet" };

    if (!isAdmin && existing.userId !== user.id) {
      return { success: false, error: "Du kan kun redigere egne registreringer" };
    }

    if (input.hours !== undefined && (input.hours <= 0 || input.hours > 24)) {
      return { success: false, error: "Timer må være mellom 0 og 24" };
    }

    await prisma.timeEntry.update({
      where: { id, tenantId },
      data: {
        date: input.date ? new Date(input.date) : undefined,
        hours: input.hours,
        timeType: input.timeType as TimeEntryTypeValue,
        comment: input.comment?.trim() ?? undefined,
        ...(isAdmin && existing.userId !== user.id
          ? { editedById: user.id, editedAt: new Date() }
          : {}),
      },
    });
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    await enqueueTimeSync(tenantId, id);
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function deleteTimeEntry(id: string) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    const hiddenFromEmployee = await denyEmployeeTimeRegistration({ tenantId, role });
    if (hiddenFromEmployee) return { success: false, error: hiddenFromEmployee };
    const existing = await prisma.timeEntry.findUnique({
      where: { id, tenantId },
    });
    if (!existing) return { success: false, error: "Registrering ikke funnet" };

    if (existing.userId !== user.id && !["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"].includes(role || "")) {
      return { success: false, error: "Du kan kun slette egne registreringer" };
    }

    await prisma.timeEntry.delete({ where: { id, tenantId } });
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    if (existing.externalId) {
      await enqueueAccountingJob({
        tenantId,
        entityType: "TimeEntry",
        entityId: id,
        action: "DELETE_TIME",
        payload: { externalId: existing.externalId },
      });
    }
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

// ============================================================================
// MILEAGE ENTRIES
// ============================================================================

export async function createMileageEntry(input: {
  tenantId: string;
  projectId: string;
  date: Date;
  kilometers: number;
  ratePerKm?: number;
  comment?: string;
}) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    if (tenantId !== input.tenantId) {
      return { success: false, error: "Ingen tilgang" };
    }
    const hiddenFromEmployee = await denyEmployeeTimeRegistration({ tenantId, role });
    if (hiddenFromEmployee) {
      return { success: false, error: hiddenFromEmployee };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        timeRegistrationEnabled: true,
        defaultKmRate: true,
        accountingProvider: true,
        tripletexProductKmId: true,
      },
    });
    if (!tenant?.timeRegistrationEnabled) {
      return { success: false, error: "Timeregistrering er ikke aktivert" };
    }

    const project = await prisma.project.findFirst({
      where: { id: input.projectId, tenantId },
    });
    if (!project || project.status !== "ACTIVE") {
      return { success: false, error: "Prosjekt ikke funnet" };
    }

    if (input.kilometers <= 0) {
      return { success: false, error: "Antall km må være over 0" };
    }

    const rate = input.ratePerKm ?? tenant.defaultKmRate;
    const amount = input.kilometers * rate;

    const entry = await prisma.mileageEntry.create({
      data: {
        tenantId,
        projectId: input.projectId,
        userId: user.id,
        date: new Date(input.date),
        kilometers: input.kilometers,
        ratePerKm: rate,
        amount,
        comment: input.comment?.trim() || null,
      },
    });
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    triggerRealtimeEvent(tenantId, "time-registration-updated");

    if (isAccountingEnabled(tenant.accountingProvider)) {
      const mapping = await ensureDefaultKmProducts(tenantId);
      const productId = mapping.taxable ?? tenant.tripletexProductKmId;
      const line = await prisma.projectUsageLine.create({
        data: {
          tenantId,
          projectId: input.projectId,
          userId: user.id,
          date: new Date(input.date),
          kind: "KM",
          productExternalId: productId || "km",
          productName: "Km privat servicebil",
          quantity: input.kilometers,
          unitPrice: rate,
          comment: input.comment?.trim() || null,
          isPrivateCar: true,
          kmTaxable: true,
          syncStatus: "PENDING",
        },
      });
      await enqueueAccountingJob({
        tenantId,
        entityType: "ProjectUsageLine",
        entityId: line.id,
        action: "UPSERT_LINE",
        payload: {},
      });
    }

    return { success: true, data: entry };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function updateMileageEntry(
  id: string,
  input: { date?: Date; kilometers?: number; ratePerKm?: number; comment?: string }
) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    const hiddenFromEmployee = await denyEmployeeTimeRegistration({ tenantId, role });
    if (hiddenFromEmployee) return { success: false, error: hiddenFromEmployee };
    const isAdmin = ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"].includes(role || "");

    const existing = await prisma.mileageEntry.findUnique({
      where: { id, tenantId },
    });
    if (!existing) return { success: false, error: "Registrering ikke funnet" };

    if (!isAdmin && existing.userId !== user.id) {
      return { success: false, error: "Du kan kun redigere egne registreringer" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { defaultKmRate: true },
    });
    const rate = input.ratePerKm ?? existing.ratePerKm ?? tenant?.defaultKmRate ?? 4.5;
    const km = input.kilometers ?? existing.kilometers;
    const amount = km * rate;

    await prisma.mileageEntry.update({
      where: { id, tenantId },
      data: {
        date: input.date ? new Date(input.date) : undefined,
        kilometers: input.kilometers,
        ratePerKm: input.ratePerKm,
        amount,
        comment: input.comment?.trim() ?? undefined,
        ...(isAdmin && existing.userId !== user.id
          ? { editedById: user.id, editedAt: new Date() }
          : {}),
      },
    });
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function deleteMileageEntry(id: string) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    const hiddenFromEmployee = await denyEmployeeTimeRegistration({ tenantId, role });
    if (hiddenFromEmployee) return { success: false, error: hiddenFromEmployee };
    const existing = await prisma.mileageEntry.findUnique({
      where: { id, tenantId },
    });
    if (!existing) return { success: false, error: "Registrering ikke funnet" };

    if (existing.userId !== user.id && !["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"].includes(role || "")) {
      return { success: false, error: "Du kan kun slette egne registreringer" };
    }

    await prisma.mileageEntry.delete({ where: { id, tenantId } });
    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

// ============================================================================
// OVERVIEW / LIST
// ============================================================================

export type TimeRegistrationOverviewFilters = {
  period: "week" | "month" | "year";
  year?: number;
  month?: number;
  week?: number;
  projectId?: string;
  userId?: string;
};

export async function getTimeRegistrationOverview(
  tenantId: string,
  filters: TimeRegistrationOverviewFilters
) {
  try {
    await getSessionContext();

    const { from, to } = getDateRange(
      filters.period,
      filters.year,
      filters.month,
      filters.week
    );

    const whereClause = {
      tenantId,
      date: { gte: from, lte: to },
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
      ...(filters.userId ? { userId: filters.userId } : {}),
    };

    const [timeEntries, mileageEntries, projects, users, tenant] = await Promise.all([
      prisma.timeEntry.findMany({
        where: whereClause,
        include: {
          project: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, name: true, email: true } },
          editedBy: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      prisma.mileageEntry.findMany({
        where: whereClause,
        include: {
          project: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, name: true, email: true } },
          editedBy: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      prisma.project.findMany({
        where: { tenantId, status: "ACTIVE" },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      }),
      prisma.userTenant.findMany({
        where: { tenantId },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          weeklyHoursNorm: true,
          overtime50Multiplier: true,
          overtime40Multiplier: true,
          overtime100Multiplier: true,
          useOvertime40Percent: true,
          defaultKmRate: true,
          kmAllowanceTaxable: true,
          defaultHourlyRate: true,
          approximateTaxPercent: true,
        },
      }),
    ]);

    const userDisplayNames = new Map(
      users.map((ut) => [
        ut.user.id,
        (ut.displayName || ut.user.name || ut.user.email || "").trim(),
      ])
    );

    return {
      success: true,
      data: {
        timeEntries,
        mileageEntries,
        projects,
        users: users.map((ut) => ({
          id: ut.user.id,
          name: ut.displayName || ut.user.name || ut.user.email,
        })),
        userDisplayNames: Object.fromEntries(userDisplayNames),
        dateRange: { from, to },
        config: tenant,
      },
    };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

// ============================================================================
// WEEK GRID
// ============================================================================

export async function getWeekEntries(weekStartDate: string, userId?: string) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    const isAdmin = ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"].includes(role);
    const targetUserId = userId && isAdmin ? userId : user.id;

    const week = weekDateRange(weekStartDate);

    const [timeEntries, mileageEntries, projects, tenant, assignments] = await Promise.all([
      prisma.timeEntry.findMany({
        where: {
          tenantId,
          userId: targetUserId,
          date: { gte: week.from, lte: week.to },
        },
        include: {
          project: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
      prisma.mileageEntry.findMany({
        where: {
          tenantId,
          userId: targetUserId,
          date: { gte: week.from, lte: week.to },
        },
        include: {
          project: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ date: "asc" }],
      }),
      prisma.project.findMany({
        where: { tenantId, status: "ACTIVE" },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          weeklyHoursNorm: true,
          lunchBreakMinutes: true,
          eveningOvertimeFromHour: true,
          useOvertime40Percent: true,
          saturdayOvertime40LimitHours: true,
          defaultKmRate: true,
        },
      }),
      prisma.resourceAssignment.findMany({
        where: {
          tenantId,
          userId: targetUserId,
          startDate: { lte: week.to },
          endDate: { gte: week.from },
        },
        include: {
          project: { select: { id: true, name: true, code: true, clientName: true } },
        },
        orderBy: { startDate: "asc" },
      }),
    ]);

    return {
      success: true,
      data: {
        timeEntries: JSON.parse(JSON.stringify(timeEntries)),
        mileageEntries: JSON.parse(JSON.stringify(mileageEntries)),
        assignments: JSON.parse(JSON.stringify(assignments)),
        projects: (() => {
          const map = new Map(projects.map((p) => [p.id, p]));
          for (const a of assignments) {
            if (!map.has(a.projectId)) {
              map.set(a.projectId, {
                id: a.project.id,
                name: a.project.name,
                code: a.project.code,
              });
            }
          }
          return Array.from(map.values());
        })(),
        weekStart: week.days[0],
        weekEnd: week.days[6],
        days: week.days,
        config: tenant,
        userId: targetUserId,
      },
    };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

export async function upsertWeekEntry(input: {
  projectId: string;
  date: string;
  hours: number;
  userId?: string;
}) {
  try {
    const { user, tenantId, role } = await getSessionContext();
    const hiddenFromEmployee = await denyEmployeeTimeRegistration({ tenantId, role });
    if (hiddenFromEmployee) return { success: false, error: hiddenFromEmployee };
    const isAdmin = role === "ADMIN";
    const targetUserId = input.userId && isAdmin ? input.userId : user.id;

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        timeRegistrationEnabled: true,
        weeklyHoursNorm: true,
        lunchBreakMinutes: true,
        eveningOvertimeFromHour: true,
        useOvertime40Percent: true,
        saturdayOvertime40LimitHours: true,
      },
    });
    if (!tenant?.timeRegistrationEnabled) {
      return { success: false, error: "Timeregistrering er ikke aktivert" };
    }

    const project = await prisma.project.findFirst({
      where: { id: input.projectId, tenantId, status: "ACTIVE" },
    });
    if (!project) {
      return { success: false, error: "Prosjekt ikke funnet" };
    }

    const date = new Date(input.date);
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const endOfDay = new Date(startOfDay);
    endOfDay.setHours(23, 59, 59, 999);

    // Slett eksisterende NORMAL/OVERTIME entries for denne dagen+prosjektet
    await prisma.timeEntry.deleteMany({
      where: {
        tenantId,
        userId: targetUserId,
        projectId: input.projectId,
        date: { gte: startOfDay, lte: endOfDay },
        timeType: { in: ["NORMAL", "OVERTIME_50", "OVERTIME_40", "OVERTIME_100", "WEEKEND"] },
      },
    });

    // Hvis 0 timer, bare slett (allerede gjort)
    if (input.hours <= 0) {
      revalidatePath("/dashboard/time-registration");
      revalidatePath("/ansatt/timeregistrering");
      triggerRealtimeEvent(tenantId, "time-registration-updated");
      return { success: true };
    }

    if (input.hours > 24) {
      return { success: false, error: "Timer må være mellom 0 og 24" };
    }

    const dailyNorm = getDailyNorm(tenant.weeklyHoursNorm ?? 37.5);
    const overtimeType = resolveOvertimeType(
      date,
      null,
      tenant.eveningOvertimeFromHour,
      tenant.useOvertime40Percent ?? false
    );

    if (input.hours <= dailyNorm) {
      await prisma.timeEntry.create({
        data: {
          tenantId,
          projectId: input.projectId,
          userId: targetUserId,
          date: startOfDay,
          hours: input.hours,
          timeType: "NORMAL",
        },
      });
    } else {
      const normalHours = dailyNorm;
      const overtimeHours = input.hours - dailyNorm;
      const isSaturday = date.getDay() === 6;
      const satLimit = tenant.saturdayOvertime40LimitHours;

      const creates: Parameters<typeof prisma.timeEntry.create>[0][] = [
        {
          data: {
            tenantId,
            projectId: input.projectId,
            userId: targetUserId,
            date: startOfDay,
            hours: normalHours,
            timeType: "NORMAL",
          },
        },
      ];

      if (isSaturday && satLimit != null && satLimit > 0) {
        const ot40 = Math.min(overtimeHours, satLimit);
        const ot100 = Math.max(0, overtimeHours - satLimit);
        if (ot40 > 0) creates.push({ data: { tenantId, projectId: input.projectId, userId: targetUserId, date: startOfDay, hours: ot40, timeType: "OVERTIME_40" } });
        if (ot100 > 0) creates.push({ data: { tenantId, projectId: input.projectId, userId: targetUserId, date: startOfDay, hours: ot100, timeType: "OVERTIME_100" } });
      } else {
        creates.push({
          data: { tenantId, projectId: input.projectId, userId: targetUserId, date: startOfDay, hours: overtimeHours, timeType: overtimeType },
        });
      }

      await prisma.$transaction(creates.map((c) => prisma.timeEntry.create(c)));
    }

    revalidatePath("/dashboard/time-registration");
    revalidatePath("/ansatt/timeregistrering");
    triggerRealtimeEvent(tenantId, "time-registration-updated");
    return { success: true };
  } catch (e) {
    const err = e as Error;
    return { success: false, error: err.message };
  }
}

// ============================================================================
// ADMIN: TEAM WEEK SUMMARY
// ============================================================================

export async function getAllUsersWeekSummary(weekStartDate: string) {
  try {
    const { tenantId, role } = await getSessionContext();
    if (!["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"].includes(role)) {
      return { success: false, error: "Ingen tilgang" };
    }

    const week = weekDateRange(weekStartDate);

    const [timeEntries, users] = await Promise.all([
      prisma.timeEntry.findMany({
        where: { tenantId, date: { gte: week.from, lte: week.to } },
        select: { userId: true, date: true, hours: true, timeType: true },
      }),
      prisma.userTenant.findMany({
        where: { tenantId },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
    ]);

    const userMap = new Map(
      users.map((ut) => [
        ut.user.id,
        { id: ut.user.id, name: ut.displayName || ut.user.name || ut.user.email || "Ukjent" },
      ])
    );

    const summary: Record<string, { name: string; days: number[] }> = {};

    for (const entry of timeEntries) {
      if (!summary[entry.userId]) {
        const info = userMap.get(entry.userId);
        summary[entry.userId] = { name: info?.name || "Ukjent", days: [0, 0, 0, 0, 0, 0, 0] };
      }
      const idx = dayIndexInWeek(entry.date, week.days);
      if (idx >= 0) summary[entry.userId].days[idx] += entry.hours;
    }

    for (const [userId, info] of userMap) {
      if (!summary[userId]) summary[userId] = { name: info.name, days: [0, 0, 0, 0, 0, 0, 0] };
    }

    const sorted = Object.entries(summary)
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => a.name.localeCompare(b.name, "nb"));

    return { success: true, data: { users: sorted, weekStart: week.days[0], weekEnd: week.days[6] } };
  } catch (e) {
    return { success: false, error: (e as Error).message };
  }
}
