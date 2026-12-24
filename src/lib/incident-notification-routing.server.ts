import { prisma } from "@/lib/db";
import {
  resolveIncidentRecipients,
  type IncidentRoutingLookups,
} from "@/lib/incident-notification-routing";
import { membershipRoles, roleMatchFilter } from "@/lib/extra-roles";
import { copyRolesForNewIncident, receivesSafetyIncidentNotice } from "@/lib/incident-visibility";
import { leadersCoveringDepartment, safetyRepresentativeAreaIds } from "@/features/departments/lib/department-tree";
import { getNotifyRolesForModule, parseModuleVisibilityConfig } from "@/lib/module-visibility";
import { createNotification } from "@/server/actions/notification.actions";
import {
  buildIncidentReporterNotification,
  shouldNotifyIncidentReporter,
  type IncidentReporterEvent,
} from "@/lib/incident-reporter-notify";

/**
 * Databaseoppslagene for varslingshierarkiet. Alle oppslag er låst til én tenant, slik at
 * en leder i en annen virksomhet aldri kan bli mottaker (GDPR art. 5 (1) f).
 */
export function createIncidentRoutingLookups(tenantId: string): IncidentRoutingLookups {
  const isMemberOfTenant = async (userId: string): Promise<boolean> => {
    const membership = await prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      select: { id: true },
    });
    return membership !== null;
  };

  return {
    async getProjectManagerId(projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, tenantId },
        select: { projectManagerId: true },
      });

      if (!project?.projectManagerId) return null;
      return (await isMemberOfTenant(project.projectManagerId))
        ? project.projectManagerId
        : null;
    },

    async getManagerId(userId) {
      const membership = await prisma.userTenant.findUnique({
        where: { userId_tenantId: { userId, tenantId } },
        select: { managerId: true },
      });

      if (!membership?.managerId) return null;
      return (await isMemberOfTenant(membership.managerId)) ? membership.managerId : null;
    },

    async getDepartmentLeaderIds(departmentId) {
      const [departments, leaders] = await Promise.all([
        prisma.department.findMany({
          where: { tenantId, isActive: true },
          select: { id: true, parentId: true, leaderId: true },
        }),
        prisma.userTenant.findMany({
          where: { tenantId, ...roleMatchFilter(["LEDER"]) },
          select: { userId: true, departmentId: true },
        }),
      ]);
      if (!departments.some((department) => department.id === departmentId)) return [];
      return leadersCoveringDepartment(
        departments,
        leaders.map((leader) => ({
          userId: leader.userId,
          ownDepartmentId: leader.departmentId,
        })),
        departmentId,
      );
    },

    async getUserIdsByRoles(roles) {
      if (roles.length === 0) return [];

      const memberships = await prisma.userTenant.findMany({
        where: { tenantId, ...roleMatchFilter(roles) },
        select: { userId: true },
        distinct: ["userId"],
      });

      return memberships.map((membership) => membership.userId);
    },
  };
}

/** Avdeling på avviket, ellers melderens avdeling, slik at linjeleder kan varsles. */
export async function resolveIncidentDepartmentId(
  tenantId: string,
  reporterId: string,
  departmentId?: string | null,
): Promise<string | null> {
  if (departmentId) return departmentId;
  const reporter = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId: reporterId, tenantId } },
    select: { departmentId: true },
  });
  return reporter?.departmentId ?? null;
}

async function safetyCopiesWhoCanOpen(input: {
  tenantId: string;
  incidentDepartmentId: string | null;
  reporterId: string;
  candidateIds: string[];
}): Promise<string[]> {
  if (input.candidateIds.length === 0) return [];

  const [memberships, departments, reporter] = await Promise.all([
    prisma.userTenant.findMany({
      where: { tenantId: input.tenantId, userId: { in: input.candidateIds } },
      select: { userId: true, role: true, extraRoles: true, isChiefSafetyRep: true },
    }),
    prisma.department.findMany({
      where: { tenantId: input.tenantId, isActive: true },
      select: { id: true, parentId: true, safetyRepresentativeId: true },
    }),
    prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId: input.reporterId, tenantId: input.tenantId } },
      select: { departmentId: true },
    }),
  ]);
  const byUser = new Map(memberships.map((membership) => [membership.userId, membership]));

  return input.candidateIds.filter((userId) => {
    const membership = byUser.get(userId);
    if (!membership) return false;
    const roles = membershipRoles(membership.role, membership.extraRoles);
    return receivesSafetyIncidentNotice({
      isChiefSafetyRep: membership.isChiefSafetyRep,
      hasSafetyRole: roles.includes("VERNEOMBUD"),
      areaDepartmentIds: safetyRepresentativeAreaIds(departments, userId),
      incidentDepartmentId: input.incidentDepartmentId,
      reporterDepartmentId: reporter?.departmentId ?? null,
      hasFullCopyRole: roles.includes("ADMIN") || roles.includes("HMS") || roles.includes("HMS_KOORDINATOR"),
      hasLeaderRole: roles.includes("LEDER"),
    });
  });
}

interface DispatchNewIncidentNotificationsInput {
  tenantId: string;
  reporterId: string;
  projectId: string | null;
  departmentId?: string | null;
  fallbackRoles: readonly string[];
  incidentId: string;
  title: string;
  typeLabel: string;
  subcategoryKeys?: string | null;
}

/**
 * Varsler nærmeste ansvarlige for et nytt avvik etter kaskaden i
 * resolveIncidentRecipients. Admin og HMS er alltid på kopi. Verneombud
 * varsles om arbeidsmiljøavvik, ikke om rene kvalitets- eller kundeavvik.
 */
export async function dispatchNewIncidentNotifications(
  input: DispatchNewIncidentNotificationsInput
) {
  const reporter = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId: input.reporterId, tenantId: input.tenantId } },
    select: { departmentId: true },
  });
  const departmentId = input.departmentId ?? reporter?.departmentId ?? null;

  const routing = await resolveIncidentRecipients(
    {
      reporterId: input.reporterId,
      projectId: input.projectId,
      departmentId,
      fallbackRoles: input.fallbackRoles,
      copyRoles: copyRolesForNewIncident(input.typeLabel, input.subcategoryKeys),
    },
    createIncidentRoutingLookups(input.tenantId)
  );

  const link = `/dashboard/incidents/${input.incidentId}`;
  const message = `${input.typeLabel}: ${input.title}`;
  const copyRecipientIds = await safetyCopiesWhoCanOpen({
    tenantId: input.tenantId,
    incidentDepartmentId: departmentId,
    reporterId: input.reporterId,
    candidateIds: routing.copyRecipientIds,
  });

  await Promise.all([
    ...routing.recipientIds.map((userId) =>
      createNotification({
        tenantId: input.tenantId,
        userId,
        type: "NEW_INCIDENT",
        title: "Nytt avvik til behandling",
        message,
        link,
      })
    ),
    ...copyRecipientIds.map((userId) =>
      createNotification({
        tenantId: input.tenantId,
        userId,
        type: "NEW_INCIDENT",
        title: "Nytt avvik registrert (kopi)",
        message,
        link,
      })
    ),
  ]);

  return routing;
}

export async function notifyIncidentDepartmentLeaders(input: {
  tenantId: string;
  departmentId: string | null | undefined;
  notification: {
    type: "NEW_INCIDENT" | "INCIDENT_UPDATED" | "INCIDENT_CLOSED";
    title: string;
    message: string;
    link?: string;
  };
}) {
  const lookups = createIncidentRoutingLookups(input.tenantId);
  const leaderIds = new Set(await lookups.getUserIdsByRoles(["LEDER"]));
  if (input.departmentId) {
    for (const userId of await lookups.getDepartmentLeaderIds(input.departmentId)) {
      leaderIds.add(userId);
    }
  }
  await Promise.all(
    [...leaderIds].map((userId) =>
      createNotification({
        tenantId: input.tenantId,
        userId,
        ...input.notification,
      }),
    ),
  );
}

/** Felles inngang når et avvik opprettes utenfor det vanlige skjemaet. */
export async function notifyCreatedIncident(input: {
  tenantId: string;
  reporterId: string;
  incidentId: string;
  title: string;
  typeLabel?: string;
  subcategoryKeys?: string | null;
  projectId?: string | null;
  departmentId?: string | null;
}) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: input.tenantId },
    select: { moduleVisibilityConfig: true },
  });
  const fallbackRoles = getNotifyRolesForModule(
    parseModuleVisibilityConfig(tenant?.moduleVisibilityConfig),
    "incidents",
    ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"],
  );

  const incident = await prisma.incident.findFirst({
    where: { id: input.incidentId, tenantId: input.tenantId },
    select: { departmentId: true, projectId: true },
  });
  const reporter = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId: input.reporterId, tenantId: input.tenantId } },
    select: { departmentId: true },
  });

  return dispatchNewIncidentNotifications({
    tenantId: input.tenantId,
    reporterId: input.reporterId,
    projectId: input.projectId ?? incident?.projectId ?? null,
    departmentId: input.departmentId ?? incident?.departmentId ?? reporter?.departmentId ?? null,
    fallbackRoles,
    incidentId: input.incidentId,
    title: input.title,
    typeLabel: input.typeLabel ?? "AVVIK",
    subcategoryKeys: input.subcategoryKeys,
  });
}

export async function notifyIncidentReporter(opts: {
  tenantId: string;
  incidentId: string;
  reportedBy: string;
  actorId: string;
  title: string;
  typeLabel: string;
  event: IncidentReporterEvent;
  statusLabel?: string;
}) {
  if (!shouldNotifyIncidentReporter({ reportedBy: opts.reportedBy, actorId: opts.actorId })) {
    return;
  }

  const payload = buildIncidentReporterNotification({
    event: opts.event,
    incidentId: opts.incidentId,
    typeLabel: opts.typeLabel,
    title: opts.title,
    statusLabel: opts.statusLabel,
  });

  await createNotification({
    tenantId: opts.tenantId,
    userId: opts.reportedBy,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    link: payload.link,
  });
}
