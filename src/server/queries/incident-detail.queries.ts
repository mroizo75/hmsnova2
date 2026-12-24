"use server";

import { prisma } from "@/lib/db";
import { getTenantContextSafe } from "@/lib/tenant-context";
import { getAuthContext } from "@/lib/server-authorization";
import { viewerCanSeeIncident } from "@/server/lib/incident-access";
import type { IncidentType } from "@prisma/client";
import { ensureRuhForIncident } from "@/lib/hms-closed-loop";

export async function fetchIncidentDetail(id: string) {
  const ctx = await getTenantContextSafe();
  if (!ctx) return null;
  const { tenantId } = ctx;
  const auth = await getAuthContext();

  const rawIncident = await prisma.incident.findUnique({
    where: { id, tenantId },
    include: {
      measures: {
        orderBy: { createdAt: "desc" },
        include: {
          responsible: {
            select: {
              name: true,
              email: true,
            },
          },
          moc: { select: { id: true, number: true, title: true } },
        },
      },
      attachments: true,
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, name: true } } },
      },
      mocLinks: {
        include: {
          moc: { select: { id: true, number: true, title: true, status: true } },
        },
      },
      risk: {
        select: {
          id: true,
          title: true,
          category: true,
          score: true,
        },
      },
      relatedRoutine: {
        select: { id: true, title: true },
      },
      equipmentApproval: {
        select: { id: true, name: true, supplierName: true },
      },
      checklistAnswers: {
        take: 1,
        select: {
          run: {
            select: {
              id: true,
              reference: true,
              checklistId: true,
              checklist: { select: { title: true } },
            },
          },
        },
      },
      inspectionFindings: {
        select: {
          id: true,
          imageKeys: true,
          inspection: {
            select: { id: true, title: true, type: true, scheduledDate: true },
          },
        },
      },
      department: {
        select: { id: true, name: true },
      },
      project: {
        select: { id: true, name: true, code: true, orderNumber: true, status: true },
      },
      ruhReport: { select: { id: true, ruhNummer: true, title: true, status: true } },
      skjenkeHendelse: { select: { id: true, type: true, status: true } },
      gjesteHendelse: { select: { id: true, type: true, status: true } },
    },
  });

  if (!rawIncident) {
    return null;
  }

  let ruhReport = rawIncident.ruhReport;
  if (!ruhReport) {
    const ruhId = await ensureRuhForIncident(rawIncident.id, tenantId);
    if (ruhId) {
      ruhReport = await prisma.ruhReport.findFirst({
        where: { id: ruhId, tenantId },
        select: { id: true, ruhNummer: true, title: true, status: true },
      });
    }
  }

  if (auth) {
    const visible = await viewerCanSeeIncident({
      role: auth.role,
      tenantId,
      userId: auth.userId,
      canReadIncidents: auth.permissions.canReadIncidents,
      canReadOwnIncidents: auth.permissions.canReadOwnIncidents,
      departmentId: auth.departmentId,
      incident: {
        reportedBy: rawIncident.reportedBy,
        type: rawIncident.type as IncidentType,
        subcategoryKeys: rawIncident.subcategoryKeys,
        departmentId: rawIncident.departmentId,
        responsibleId: rawIncident.responsibleId,
        projectId: rawIncident.projectId,
      },
    });
    if (!visible) return null;
  }

  const comments = auth?.permissions.canInvestigateIncidents
    ? rawIncident.comments
    : rawIncident.comments.filter((comment) => comment.kind === "SUBMITTER");

  const reporter = await prisma.user.findUnique({
    where: { id: rawIncident.reportedBy },
    select: { name: true, email: true },
  });

  const incident = {
    ...rawIncident,
    ruhReport,
    comments,
    reporterName: reporter?.name?.trim() || reporter?.email || null,
  };

  const tenantUsers = await prisma.user.findMany({
    where: {
      tenants: {
        some: { tenantId },
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
  });

  const tenantProjects = await prisma.project.findMany({
    where: { tenantId },
    select: {
      id: true,
      name: true,
      code: true,
      orderNumber: true,
      status: true,
    },
    orderBy: { name: "asc" },
  });

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      ruhModuleEnabled: true,
      industry: true,
      naceCode: true,
      mocModuleEnabled: true,
      aiEnabled: true,
      name: true,
      orgNumber: true,
      address: true,
      contactPhone: true,
    },
  });

  const tenantRoutines = await prisma.routine.findMany({
    where: { tenantId, status: "ACTIVE" },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });

  return JSON.parse(JSON.stringify({
    incident,
    tenantUsers,
    tenantProjects,
    tenant,
    tenantRoutines,
  }));
}
