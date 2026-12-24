import type { IncidentType, RuhCategory, RuhStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { generateSequenceNumber } from "@/lib/sequence";
import { notifyCreatedIncident, resolveIncidentDepartmentId } from "@/lib/incident-notification-routing.server";
import {
  defaultMeasureDueAt,
  guestIncidentTitle,
  isRuhIncidentType,
  mapGuestIncidentType,
  mapIncidentTypeToRuhCategory,
  mapRuhCategoryToIncidentType,
  parseManagementReviewActionPlan,
  ruhIncidentTitle,
  shouldPromoteSkjenkingToIncident,
  skjenkingIncidentTitle,
} from "@/lib/hms-event-mapping";

async function resolveTenantActorId(tenantId: string, preferredId?: string | null): Promise<string | null> {
  if (preferredId) {
    const membership = await prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId: preferredId, tenantId } },
      select: { userId: true },
    });
    if (membership) return membership.userId;
  }

  const fallback = await prisma.userTenant.findFirst({
    where: { tenantId, role: { in: ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"] } },
    select: { userId: true },
    orderBy: { role: "asc" },
  });
  return fallback?.userId ?? null;
}

async function createLinkedIncident(input: {
  tenantId: string;
  reporterId: string;
  type: IncidentType;
  title: string;
  description: string;
  occurredAt: Date;
  location?: string | null;
  immediateAction?: string | null;
  source: string;
  projectId?: string | null;
}): Promise<{ id: string; title: string }> {
  const avviksnummer = await generateSequenceNumber(
    input.tenantId,
    "AVVIK",
    input.occurredAt.getFullYear(),
  );

  const departmentId = await resolveIncidentDepartmentId(input.tenantId, input.reporterId, null);
  const incident = await prisma.incident.create({
    data: {
      tenantId: input.tenantId,
      avviksnummer,
      type: input.type,
      title: input.title.slice(0, 200),
      description: input.description,
      occurredAt: input.occurredAt,
      reportedBy: input.reporterId,
      location: input.location ?? null,
      immediateAction: input.immediateAction ?? null,
      source: input.source,
      projectId: input.projectId ?? null,
      departmentId,
      stage: "REPORTED",
    },
    select: { id: true, title: true },
  });

  await notifyCreatedIncident({
    tenantId: input.tenantId,
    reporterId: input.reporterId,
    incidentId: incident.id,
    title: incident.title,
    projectId: input.projectId,
  });

  return incident;
}

async function createFollowUpMeasure(input: {
  tenantId: string;
  title: string;
  description?: string | null;
  responsibleId: string;
  dueAt: Date;
  incidentId?: string | null;
  auditId?: string | null;
  auditFindingId?: string | null;
  sjaId?: string | null;
  employeeReviewActionId?: string | null;
  managementReviewId?: string | null;
  fireDrillId?: string | null;
  projectId?: string | null;
}): Promise<void> {
  await prisma.measure.create({
    data: {
      tenantId: input.tenantId,
      title: input.title.slice(0, 200),
      description: input.description ?? null,
      responsibleId: input.responsibleId,
      dueAt: input.dueAt,
      incidentId: input.incidentId ?? null,
      auditId: input.auditId ?? null,
      auditFindingId: input.auditFindingId ?? null,
      sjaId: input.sjaId ?? null,
      employeeReviewActionId: input.employeeReviewActionId ?? null,
      managementReviewId: input.managementReviewId ?? null,
      fireDrillId: input.fireDrillId ?? null,
      projectId: input.projectId ?? null,
      category: "CORRECTIVE",
      status: "PENDING",
    },
  });
}

/**
 * RUH skal inn i skade- og avviksregisteret.
 * AML § 5-1 (1), AML § 5-2, IK-HMS § 5 nr. 7.
 */
export async function ensureIncidentForRuh(ruhId: string, tenantId: string): Promise<string | null> {
  const report = await prisma.ruhReport.findFirst({
    where: { id: ruhId, tenantId },
  });
  if (!report) return null;
  if (report.incidentId) return report.incidentId;

  const reporterId = await resolveTenantActorId(tenantId, report.reportedById);
  if (!reporterId) return null;

  const type = mapRuhCategoryToIncidentType(report.category as RuhCategory, report.injuryOccurred);
  const description = [
    report.description,
    report.involvedPersons ? `Involverte: ${report.involvedPersons}` : null,
    report.injuryDescription ? `Skade: ${report.injuryDescription}` : null,
    report.suggestedActions ? `Foreslåtte tiltak: ${report.suggestedActions}` : null,
    "",
    "Registrert fra RUH. AML § 5-1 og internkontrollforskriften § 5 nr. 7.",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const incident = await createLinkedIncident({
    tenantId,
    reporterId,
    type,
    title: ruhIncidentTitle(report.ruhNummer, report.title),
    description,
    occurredAt: report.occurredAt,
    location: report.location,
    immediateAction: report.immediateAction,
    source: "RUH",
  });

  await prisma.ruhReport.update({
    where: { id: report.id },
    data: { incidentId: incident.id },
  });

  if (report.suggestedActions && report.suggestedActions.trim().length >= 10) {
    await createFollowUpMeasure({
      tenantId,
      title: `Oppfølging av ${report.ruhNummer ?? "RUH"}`,
      description: report.suggestedActions,
      responsibleId: reporterId,
      dueAt: defaultMeasureDueAt(report.occurredAt),
      incidentId: incident.id,
    });
  }

  return incident.id;
}

/**
 * Når RUH-modulen er på, skal ulykke, nestenulykke, farlig situasjon og yrkessykdom
 * også stå i RUH-registeret. AML § 5-1 og § 5-2.
 */
export async function ensureRuhForIncident(incidentId: string, tenantId: string): Promise<string | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { ruhModuleEnabled: true },
  });
  if (!tenant?.ruhModuleEnabled) return null;

  const incident = await prisma.incident.findFirst({
    where: { id: incidentId, tenantId },
    include: { ruhReport: { select: { id: true } } },
  });
  if (!incident) return null;
  if (incident.ruhReport) return incident.ruhReport.id;
  if (!isRuhIncidentType(incident.type)) return null;

  const reporter = await prisma.user.findUnique({
    where: { id: incident.reportedBy },
    select: { name: true, email: true },
  });
  const ruhNummer = await generateSequenceNumber(
    tenantId,
    "RUH",
    incident.occurredAt.getFullYear(),
  );

  const report = await prisma.ruhReport.create({
    data: {
      tenantId,
      ruhNummer,
      category: mapIncidentTypeToRuhCategory(incident.type),
      title: incident.title.slice(0, 200),
      description: incident.description,
      occurredAt: incident.occurredAt,
      location: incident.location,
      reportedBy: reporter?.name?.trim() || reporter?.email || "Ukjent",
      reportedById: incident.reportedBy,
      involvedPersons: incident.involvedPersons,
      witnessName: incident.witnessName,
      injuryOccurred: incident.type === "ULYKKE" || Boolean(incident.injuryDescription),
      injuryDescription: incident.injuryDescription,
      immediateAction: incident.immediateAction,
      suggestedActions: incident.suggestedActions,
      status: "SUBMITTED",
      incidentId: incident.id,
    },
    select: { id: true },
  });

  return report.id;
}

export async function backfillUnlinkedRuhReports(tenantId: string): Promise<void> {
  const unlinked = await prisma.ruhReport.findMany({
    where: { tenantId, incidentId: null },
    select: { id: true },
    take: 100,
  });
  for (const report of unlinked) {
    await ensureIncidentForRuh(report.id, tenantId);
  }
}

export async function syncRuhStatusToIncident(
  tenantId: string,
  incidentId: string | null | undefined,
  status: RuhStatus,
): Promise<void> {
  if (!incidentId) return;
  if (status === "UNDER_REVIEW") {
    await prisma.incident.updateMany({
      where: { id: incidentId, tenantId, status: "OPEN" },
      data: { status: "INVESTIGATING", stage: "UNDER_REVIEW" },
    });
  }
}

export async function ensureIncidentForSkjenking(
  hendelseId: string,
  tenantId: string,
  reporterId: string,
): Promise<string | null> {
  const hendelse = await prisma.skjenkeHendelse.findFirst({
    where: { id: hendelseId, tenantId },
  });
  if (!hendelse) return null;
  if (hendelse.incidentId) return hendelse.incidentId;
  if (!shouldPromoteSkjenkingToIncident(hendelse.type, hendelse.status)) return null;

  const actorId = await resolveTenantActorId(tenantId, reporterId);
  if (!actorId) return null;

  const description = [
    `Type: ${hendelse.type}. Handling: ${hendelse.action}.`,
    hendelse.note,
    hendelse.korrigerendeTiltak ? `Korrigerende tiltak: ${hendelse.korrigerendeTiltak}` : null,
    "",
    "Registrert fra skjenkekontroll. Alkoholforskriften § 8-3 og internkontrollforskriften § 5 nr. 7.",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const incident = await createLinkedIncident({
    tenantId,
    reporterId: actorId,
    type: "AVVIK",
    title: skjenkingIncidentTitle(hendelse.type),
    description,
    occurredAt: hendelse.occurredAt,
    source: "SKJENKING",
  });

  await prisma.skjenkeHendelse.update({
    where: { id: hendelse.id },
    data: { incidentId: incident.id },
  });

  if (hendelse.korrigerendeTiltak && hendelse.korrigerendeTiltak.trim().length >= 10) {
    await createFollowUpMeasure({
      tenantId,
      title: `Tiltak etter ${skjenkingIncidentTitle(hendelse.type)}`,
      description: hendelse.korrigerendeTiltak,
      responsibleId: actorId,
      dueAt: defaultMeasureDueAt(hendelse.occurredAt),
      incidentId: incident.id,
    });
  }

  return incident.id;
}

export async function ensureIncidentForGuestEvent(
  hendelseId: string,
  tenantId: string,
  reporterId: string,
): Promise<string | null> {
  const hendelse = await prisma.gjesteHendelse.findFirst({
    where: { id: hendelseId, tenantId },
  });
  if (!hendelse) return null;
  if (hendelse.incidentId) return hendelse.incidentId;

  const actorId = await resolveTenantActorId(tenantId, reporterId);
  if (!actorId) return null;

  const description = [
    hendelse.description,
    hendelse.injurySeverity ? `Alvorlighet: ${hendelse.injurySeverity}` : null,
    hendelse.actionsTaken ? `Utførte tiltak: ${hendelse.actionsTaken}` : null,
    "",
    "Registrert fra gjestehendelse. Internkontrollforskriften § 5 nr. 7. Gjestens identitet er ikke tatt med (GDPR art. 5).",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const incident = await createLinkedIncident({
    tenantId,
    reporterId: actorId,
    type: mapGuestIncidentType(hendelse.type, hendelse.injurySeverity),
    title: guestIncidentTitle(hendelse.type),
    description,
    occurredAt: hendelse.occurredAt,
    location: hendelse.location,
    immediateAction: hendelse.actionsTaken,
    source: "GJESTEHENDELSE",
  });

  await prisma.gjesteHendelse.update({
    where: { id: hendelse.id },
    data: { incidentId: incident.id },
  });

  return incident.id;
}

/** ISO 9001 kap. 10.2: revisjonsfunn skal ha korrigerende tiltak med ansvarlig. */
export async function ensureMeasureForAuditFinding(findingId: string, tenantId: string): Promise<void> {
  const finding = await prisma.auditFinding.findFirst({
    where: { id: findingId, audit: { tenantId } },
    include: { audit: { select: { id: true, title: true } }, measure: { select: { id: true } } },
  });
  if (!finding || finding.measure) return;
  if (finding.findingType === "STRENGTH") return;

  const responsibleId = await resolveTenantActorId(tenantId, finding.responsibleId);
  if (!responsibleId) return;

  await createFollowUpMeasure({
    tenantId,
    title: `Revisjonsfunn: ${finding.description}`.slice(0, 200),
    description: finding.correctiveAction || finding.requirement,
    responsibleId,
    dueAt: finding.dueDate ?? defaultMeasureDueAt(),
    auditId: finding.audit.id,
    auditFindingId: finding.id,
  });
}

/** IK-HMS § 5 nr. 6: SJA-tiltak som ikke er utført skal følges opp. */
export async function ensureMeasuresForApprovedSja(sjaId: string, tenantId: string): Promise<void> {
  const analysis = await prisma.sjaAnalysis.findFirst({
    where: { id: sjaId, tenantId },
    include: { hazards: { orderBy: { sortOrder: "asc" } } },
  });
  if (!analysis) return;

  const responsibleId = await resolveTenantActorId(tenantId, analysis.approvedById ?? analysis.createdById);
  if (!responsibleId) return;

  for (const hazard of analysis.hazards) {
    if (hazard.completed) continue;
    const title = `SJA: ${hazard.activity}`.slice(0, 200);
    const existing = await prisma.measure.findFirst({
      where: { tenantId, sjaId: analysis.id, title },
      select: { id: true },
    });
    if (existing) continue;

    await createFollowUpMeasure({
      tenantId,
      title,
      description: hazard.measures,
      responsibleId,
      dueAt: analysis.plannedDate,
      sjaId: analysis.id,
      projectId: analysis.projectId,
    });
  }
}

export async function syncMeasuresForEmployeeReview(reviewId: string, tenantId: string): Promise<void> {
  const review = await prisma.employeeReview.findFirst({
    where: { id: reviewId, tenantId },
    include: { actions: { include: { measure: true } } },
  });
  if (!review) return;

  for (const action of review.actions) {
    const responsibleId =
      action.ansvarlig === "ANSATT"
        ? review.employeeId
        : review.reviewerId;
    const dueAt = action.dueDate ?? defaultMeasureDueAt();
    const title = action.description.trim().slice(0, 200) || "Tiltak fra medarbeidersamtale";

    if (action.measure) {
      await prisma.measure.update({
        where: { id: action.measure.id },
        data: {
          title,
          description: action.note,
          dueAt,
          responsibleId,
          status: action.completed ? "DONE" : action.measure.status === "DONE" ? "PENDING" : action.measure.status,
          completedAt: action.completed ? action.completedAt ?? new Date() : null,
        },
      });
      continue;
    }

    await createFollowUpMeasure({
      tenantId,
      title,
      description: action.note,
      responsibleId,
      dueAt,
      employeeReviewActionId: action.id,
    });
  }
}

export async function ensureMeasuresForApprovedManagementReview(
  reviewId: string,
  tenantId: string,
  fallbackResponsibleId: string,
): Promise<void> {
  const review = await prisma.managementReview.findFirst({
    where: { id: reviewId, tenantId },
  });
  if (!review) return;

  const items = parseManagementReviewActionPlan(review.actionPlan);
  for (const item of items) {
    const existing = await prisma.measure.findFirst({
      where: { tenantId, managementReviewId: review.id, title: item.title },
      select: { id: true },
    });
    if (existing) continue;

    const responsibleId = await resolveTenantActorId(
      tenantId,
      item.responsibleId ?? review.conductedBy ?? fallbackResponsibleId,
    );
    if (!responsibleId) continue;

    const dueAt = item.dueAt ? new Date(item.dueAt) : defaultMeasureDueAt(review.reviewDate);
    await createFollowUpMeasure({
      tenantId,
      title: item.title,
      description: item.description ?? `Tiltak fra ledelsens gjennomgang: ${review.title}`,
      responsibleId,
      dueAt: Number.isNaN(dueAt.getTime()) ? defaultMeasureDueAt(review.reviewDate) : dueAt,
      managementReviewId: review.id,
    });
  }
}
