"use server";

import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getPermissions, getVisibleNavItems } from "@/lib/permissions";
import { getSetupGuideProgress } from "@/server/actions/onboarding.actions";
import { distributableDocumentsWhere } from "@/lib/document-module-scope";
import { assignMissingDocumentNumbers } from "@/lib/assign-document-numbers";
import { isDocumentAttention } from "@/lib/document-attention";
import { incidentListWhere } from "@/server/lib/incident-access";
import {
  isCriticalFollowUpRisk,
  isOpenFollowUpIncident,
  isOverdueMeasure,
} from "@/lib/follow-up-filters";

export async function fetchDashboardData() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      tenants: {
        include: { tenant: true },
      },
    },
  });

  if (!user || user.tenants.length === 0) {
    return null;
  }

  const selectedMembership = user.tenants.find(
    (membership) => membership.tenantId === session.user.tenantId,
  );
  if (!selectedMembership) {
    return null;
  }

  const permissions = getPermissions(selectedMembership.role, selectedMembership.extraRoles);
  const tenantId = selectedMembership.tenantId;
  const userRole = selectedMembership.role;

  if (permissions.canReadDocuments) {
    await assignMissingDocumentNumbers(tenantId);
  }

  const [documents, risks, incidents, measures, audits, trainings, goals, inspections, forms, routines, pendingDocuments] = await Promise.all([
    permissions.canReadDocuments
      ? prisma.document.findMany({ where: { tenantId, ...distributableDocumentsWhere } })
      : [],
    permissions.canReadRisks
      ? prisma.risk.findMany({ where: { tenantId } })
      : [],
    permissions.canReadIncidents || permissions.canReadOwnIncidents
      ? prisma.incident.findMany({
          where: (await incidentListWhere({
            role: userRole,
            tenantId,
            userId: user.id,
            canReadIncidents: permissions.canReadIncidents,
            canReadOwnIncidents: permissions.canReadOwnIncidents,
            departmentId: selectedMembership.departmentId ?? null,
          })) ?? { id: "__none__" },
        })
      : [],
    permissions.canReadActions
      ? prisma.measure.findMany({
          where: {
            tenantId,
            ...(userRole === "ANSATT" && { responsibleId: user.id }),
          },
        })
      : [],
    permissions.canReadAudits
      ? prisma.audit.findMany({ where: { tenantId }, include: { findings: true } })
      : [],
    permissions.canReadOwnTraining || permissions.canReadAllTraining
      ? prisma.training.findMany({
          where: {
            tenantId,
            ...(!permissions.canReadAllTraining && { userId: user.id }),
          },
        })
      : [],
    permissions.canReadGoals
      ? prisma.goal.findMany({ where: { tenantId } })
      : [],
    permissions.canReadInspections
      ? prisma.inspection.findMany({ where: { tenantId } })
      : [],
    permissions.canReadForms
      ? prisma.formTemplate.findMany({
          where: {
            OR: [{ tenantId }, { isGlobal: true }],
            isActive: true,
          },
          select: { id: true, title: true },
          orderBy: { title: "asc" },
          take: 200,
        })
      : [],
    prisma.routine.findMany({
      where: {
        tenantId,
        status: { not: "ARCHIVED" },
      },
      select: {
        id: true,
        title: true,
        status: true,
        nextReviewAt: true,
      },
    }),
    prisma.document.findMany({
          where: {
            tenantId,
            status: "DRAFT",
            ...distributableDocumentsWhere,
            ...(permissions.canReadDocuments ? {} : { ownerId: user.id }),
          },
          select: {
            id: true,
            title: true,
            documentNumber: true,
            kind: true,
            version: true,
            owner: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
  ]);

  const now = new Date();
  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

  const criticalRisks = risks.filter((r) => isCriticalFollowUpRisk(r));
  const overdueMeasures = measures.filter((m) => isOverdueMeasure(m, now));
  const myOverdueTasks = overdueMeasures.filter((m) => m.responsibleId === user.id);
  const myUpcomingTasks = measures.filter(
    (m) =>
      m.status !== "DONE" &&
      m.responsibleId === user.id &&
      new Date(m.dueAt) >= now &&
      new Date(m.dueAt) <= sevenDaysFromNow
  );
  const openIncidents = incidents.filter((i) => isOpenFollowUpIncident(i));
  const upcomingAudits = audits.filter(
    (a) =>
      a.status !== "COMPLETED" &&
      new Date(a.scheduledDate) >= now &&
      new Date(a.scheduledDate) <= sevenDaysFromNow
  );
  const expiredTraining = trainings.filter(
    (t) => t.validUntil && new Date(t.validUntil) < now && !t.completedAt
  );
  const routinesNeedingReview = routines.filter(
    (r) =>
      r.status === "NEEDS_REVIEW" ||
      (r.nextReviewAt && new Date(r.nextReviewAt) <= now)
  );
  const documentsNeedingAttention = documents.filter((doc) => isDocumentAttention(doc, now));

  const tenWeeksAgo = new Date(now);
  tenWeeksAgo.setDate(tenWeeksAgo.getDate() - 70);

  const weeklyTrendData: Array<{ week: string; opened: number; closed: number }> = [];
  for (let w = 0; w < 10; w++) {
    const weekStart = new Date(tenWeeksAgo);
    weekStart.setDate(weekStart.getDate() + w * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const weekNum = Math.ceil(
      (weekStart.getTime() - new Date(weekStart.getFullYear(), 0, 1).getTime()) / (7 * 86400000)
    );

    const opened = incidents.filter(
      (inc) => new Date(inc.occurredAt) >= weekStart && new Date(inc.occurredAt) < weekEnd
    ).length;
    const closed = incidents.filter(
      (inc) =>
        inc.closedAt &&
        new Date(inc.closedAt) >= weekStart &&
        new Date(inc.closedAt) < weekEnd
    ).length;

    weeklyTrendData.push({ week: `Uke ${weekNum}`, opened, closed });
  }

  const recentIncidents = [...incidents]
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
    .slice(0, 5)
    .map((inc) => ({
      id: inc.id,
      title: inc.title,
      location: inc.location ?? "",
      occurredAt: inc.occurredAt.toISOString(),
      status: inc.status,
    }));

  const recentActivities = [
    ...documents.map((d) => ({ id: d.id, timestamp: d.createdAt.getTime() })),
    ...risks.map((r) => ({ id: r.id, timestamp: r.createdAt.getTime() })),
    ...incidents.map((i) => ({ id: i.id, timestamp: i.occurredAt.getTime() })),
    ...measures.map((m) => ({ id: m.id, timestamp: m.createdAt.getTime() })),
    ...audits.map((a) => ({ id: a.id, timestamp: a.createdAt.getTime() })),
    ...trainings.map((t) => ({ id: t.id, timestamp: t.createdAt.getTime() })),
    ...goals.map((g) => ({ id: g.id, timestamp: g.createdAt.getTime() })),
  ]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 5);

  const personalTrainingTasks = trainings.filter((t) => t.userId === user.id && !t.completedAt);

  const moduleCounts: Record<string, number> = {
    incidents: openIncidents.length,
    risks: criticalRisks.length,
    actions: measures.filter((m) => m.status !== "DONE").length,
    inspections: inspections.filter((i) => i.status !== "COMPLETED").length,
    training: trainings.filter((t) => !t.completedAt).length,
    documents: documentsNeedingAttention.length,
    chemicals: 0,
    audits: audits.filter((a) => a.status !== "COMPLETED").length,
    goals: goals.filter((g) => g.status === "ACTIVE" || g.status === "AT_RISK").length,
    "widget-task-center": myOverdueTasks.length + myUpcomingTasks.length + personalTrainingTasks.length,
    "widget-my-tasks": myOverdueTasks.length + myUpcomingTasks.length + personalTrainingTasks.length,
    "widget-activity-feed": recentActivities.length,
  };

  const statusItems = [
    {
      id: "overdue-actions",
      title: "Forfalte tiltak",
      count: overdueMeasures.length,
      href: "/dashboard/actions?status=overdue",
      level: "critical" as const,
    },
    {
      id: "critical-risks",
      title: "Kritiske risikoer",
      count: criticalRisks.length,
      href: "/dashboard/risks?level=critical",
      level: "critical" as const,
    },
    {
      id: "documents-pending-approval",
      title: "Dokumenter til godkjenning",
      count: pendingDocuments.length,
      href: "/dashboard/documents?status=DRAFT",
      level: "warning" as const,
    },
    {
      id: "documents-attention",
      title: "Dokumenter til gjennomgang",
      count: documentsNeedingAttention.length,
      href: "/dashboard/documents?sort=red",
      level: "critical" as const,
    },
    {
      id: "open-incidents",
      title: "Åpne avvik",
      count: openIncidents.length,
      href: "/dashboard/incidents?status=open",
      level: "warning" as const,
    },
    {
      id: "upcoming-audits",
      title: "Revisjoner neste 7 dager",
      count: upcomingAudits.length,
      href: "/dashboard/audits",
      level: "warning" as const,
    },
    {
      id: "expired-training",
      title: "Utgått opplæring",
      count: expiredTraining.length,
      href: "/dashboard/training",
      level: "info" as const,
    },
    {
      id: "routines-needs-review",
      title: "Rutiner til gjennomgang",
      count: routinesNeedingReview.length,
      href: "/dashboard/rutiner",
      level: "info" as const,
    },
  ];

  const [setupGuideProgress, hasTavleSubscription] = await Promise.all([
    permissions.canUpdateSettings
      ? getSetupGuideProgress(tenantId)
      : Promise.resolve(null),
    prisma.hmsTavleSubscription
      .findUnique({ where: { tenantId }, select: { id: true } })
      .then((s) => !!s),
  ]);

  return JSON.parse(JSON.stringify({
    userName: user.name || user.email,
    currentUserId: user.id,
    canApproveDocuments: permissions.canApproveDocuments,
    pendingApprovals: pendingDocuments,
    moduleCounts,
    statusItems,
    weeklyTrendData,
    recentIncidents,
    dashboardLocked: selectedMembership.tenant.dashboardLocked && userRole !== "ADMIN",
    setupGuideProgress,
    tenantId,
    showTavleBanner: permissions.canUpdateSettings && !hasTavleSubscription && !selectedMembership.tenant.tavleBannerDismissed,
    visibleNavItems: getVisibleNavItems(userRole),
  }));
}
