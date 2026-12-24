import type { EcoLighthouseStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ECO_LIGHTHOUSE_CRITERIA } from "@/lib/eco-lighthouse-criteria";
import { submittedEcoCriteria } from "@/server/eco-lighthouse-forms";
import {
  EMPTY_ECO_SIGNALS,
  displayEcoStatus,
  ecoGapHint,
  ecoModuleLink,
  ecoProgress,
  evidenceHref,
  type EvidenceKind,
  type EcoSignals,
  type EcoStatus,
} from "@/lib/eco-lighthouse-status";

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function yearAgo(now: Date): Date {
  return new Date(now.getTime() - YEAR_MS);
}

function previousYearRange(now: Date): { start: Date; end: Date } {
  const year = now.getFullYear() - 1;
  return { start: new Date(year, 0, 1), end: new Date(year, 11, 31, 23, 59, 59) };
}

function idSet(rows: { tenantId: string }[]): Set<string> {
  return new Set(rows.map((row) => row.tenantId));
}

export async function loadEcoSignals(tenantIds: string[], now = new Date()): Promise<Map<string, EcoSignals>> {
  const signals = new Map<string, EcoSignals>();
  for (const tenantId of tenantIds) {
    signals.set(tenantId, { ...EMPTY_ECO_SIGNALS });
  }
  if (tenantIds.length === 0) return signals;

  const since = yearAgo(now);
  const prior = previousYearRange(now);
  const whereTenants = { tenantId: { in: tenantIds } };

  const [
    policies,
    aspects,
    goals,
    priorMeasurements,
    reviews,
    laws,
    legalProfiles,
    procurementRoutines,
    environmentActions,
    staffBriefings,
    inspections,
    wellbeing,
    handbooks,
    firstAid,
    drills,
    suppliers,
    wasteAspects,
    wasteDeliveries,
    energy,
    biodiversity,
  ] = await Promise.all([
    prisma.document.findMany({
      where: { ...whereTenants, kind: "POLICY", status: "APPROVED" },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.environmentalAspect.groupBy({
      by: ["tenantId"],
      where: { ...whereTenants, status: { not: "CLOSED" } },
      _count: true,
    }),
    prisma.goal.findMany({
      where: {
        ...whereTenants,
        category: "ENVIRONMENT",
        deadline: { not: null },
        status: { not: "ARCHIVED" },
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.environmentalMeasurement.findMany({
      where: { ...whereTenants, measurementDate: { gte: prior.start, lte: prior.end } },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.managementReview.findMany({
      where: {
        ...whereTenants,
        status: { in: ["COMPLETED", "APPROVED"] },
        reviewDate: { gte: since },
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.document.findMany({
      where: { ...whereTenants, kind: "LAW", status: "APPROVED" },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.tenantRegulatoryProfile.findMany({
      where: whereTenants,
      select: { tenantId: true },
    }),
    prisma.routine.findMany({
      where: {
        ...whereTenants,
        status: "ACTIVE",
        OR: [
          { title: { contains: "innkjøp" } },
          { title: { contains: "anskaff" } },
          { category: { contains: "innkjøp" } },
        ],
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.measure.findMany({
      where: {
        ...whereTenants,
        OR: [
          { environmentalAspectId: { not: null } },
          { goal: { category: "ENVIRONMENT" } },
        ],
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.meeting.findMany({
      where: {
        ...whereTenants,
        status: "COMPLETED",
        OR: [
          { completedAt: { gte: since } },
          { scheduledDate: { gte: since } },
        ],
        AND: [
          {
            OR: [
              { title: { contains: "miljø" } },
              { title: { contains: "klima" } },
              { summary: { contains: "miljø" } },
              { summary: { contains: "klima" } },
              { agenda: { contains: "miljø" } },
              { agenda: { contains: "klima" } },
            ],
          },
        ],
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.inspection.findMany({
      where: {
        ...whereTenants,
        type: { in: ["VERNERUNDE", "SIKKERHETSVANDRING"] },
        status: "COMPLETED",
        completedDate: { gte: since },
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.wellbeingRound.findMany({
      where: { ...whereTenants, createdAt: { gte: since } },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.hmsHandbook.findMany({
      where: {
        tenantId: { in: tenantIds },
        OR: [{ currentVersionId: { not: null } }, { lastReviewedAt: { not: null } }],
      },
      select: { tenantId: true },
    }),
    prisma.training.findMany({
      where: {
        ...whereTenants,
        completedAt: { not: null },
        AND: [
          { OR: [{ validUntil: null }, { validUntil: { gte: now } }] },
          {
            OR: [
              { courseKey: { in: ["first-aid", "forstehjelp"] } },
              { title: { contains: "førstehjelp" } },
              { title: { contains: "forstehjelp" } },
            ],
          },
        ],
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.fireDrill.findMany({
      where: {
        ...whereTenants,
        status: { in: ["COMPLETED", "EVALUATED"] },
        completedAt: { gte: since },
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.supplier.findMany({
      where: { ...whereTenants, requirements: { not: null } },
      select: { tenantId: true, requirements: true },
    }),
    prisma.environmentalAspect.findMany({
      where: { ...whereTenants, category: "WASTE", status: { not: "CLOSED" } },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.hazardousWasteDelivery.findMany({
      where: whereTenants,
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.environmentalMeasurement.findMany({
      where: {
        ...whereTenants,
        measurementDate: { gte: since },
        aspect: { category: "ENERGY" },
      },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
    prisma.environmentalAspect.findMany({
      where: { ...whereTenants, contextBiodiversity: true, status: { not: "CLOSED" } },
      select: { tenantId: true },
      distinct: ["tenantId"],
    }),
  ]);

  const mark = (rows: { tenantId: string }[], apply: (current: EcoSignals) => void) => {
    for (const tenantId of idSet(rows)) {
      const current = signals.get(tenantId);
      if (current) apply(current);
    }
  };

  mark(policies, (current) => { current.hasPolicy = true; });
  for (const row of aspects) {
    const current = signals.get(row.tenantId);
    if (current) current.aspectCount = row._count;
  }
  mark(goals, (current) => { current.hasEnvironmentGoal = true; });
  mark(priorMeasurements, (current) => { current.hasPriorYearEnvironmentData = true; });
  mark(reviews, (current) => { current.hasManagementReview = true; });
  mark(laws, (current) => { current.hasLegalDocument = true; });
  mark(legalProfiles, (current) => { current.hasLegalDocument = true; });
  mark(procurementRoutines, (current) => { current.hasProcurementRoutine = true; });
  mark(environmentActions, (current) => { current.hasEnvironmentAction = true; });
  mark(staffBriefings, (current) => { current.hasStaffBriefing = true; });
  mark(inspections, (current) => { current.hasInspection = true; });
  mark(wellbeing, (current) => { current.hasWellbeingRound = true; });
  mark(handbooks, (current) => { current.hasHandbook = true; });
  mark(firstAid, (current) => { current.hasFirstAid = true; });
  mark(drills, (current) => { current.hasFireDrill = true; });
  for (const row of suppliers) {
    if (!row.requirements?.trim()) continue;
    const current = signals.get(row.tenantId);
    if (current) current.suppliersWithRequirements += 1;
  }
  mark(wasteAspects, (current) => { current.hasWasteSetup = true; });
  mark(wasteDeliveries, (current) => { current.hasWasteSetup = true; });
  mark(energy, (current) => { current.hasEnergyData = true; });
  mark(biodiversity, (current) => { current.hasBiodiversityAspect = true; });

  const submitted = await submittedEcoCriteria(tenantIds);
  for (const tenantId of tenantIds) {
    const current = signals.get(tenantId);
    if (current) current.submittedCriteria = [...(submitted.get(tenantId) ?? [])];
  }

  return signals;
}

export async function ensureEcoItems(tenantId: string) {
  const existing = await prisma.ecoLighthouseItem.findMany({
    where: { tenantId },
    select: { criterionId: true },
  });
  const known = new Set(existing.map((row) => row.criterionId));
  const missing = ECO_LIGHTHOUSE_CRITERIA.filter((criterion) => !known.has(criterion.id));
  if (missing.length === 0) return;
  await prisma.ecoLighthouseItem.createMany({
    data: missing.map((criterion) => ({
      tenantId,
      criterionId: criterion.id,
      theme: criterion.theme,
      title: criterion.title,
      summary: criterion.summary,
    })),
  });
}

export interface EcoBoardRow {
  id: string;
  criterionId: string;
  theme: string;
  title: string;
  summary: string;
  manualStatus: EcoStatus;
  status: EcoStatus;
  autoSatisfied: boolean;
  moduleHref: string;
  moduleLabel: string;
  gapHint: string;
  evidenceKey: string;
  evidenceLabel: string | null;
  evidenceHref: string | null;
  ownerId: string | null;
  dueDate: string | null;
  comment: string | null;
}

export interface EcoEvidenceOption {
  key: string;
  kind: EvidenceKind;
  id: string;
  label: string;
  href: string;
  category: string | null;
}

const OPTION_TAKE = 100;

function option(kind: EvidenceKind, id: string, label: string, category: string | null = null, aspectId?: string): EcoEvidenceOption {
  return { key: `${kind}:${id}`, kind, id, label, href: evidenceHref(kind, id, aspectId), category };
}

export async function loadEcoEvidenceOptions(tenantId: string): Promise<EcoEvidenceOption[]> {
  const where = { tenantId };
  const [
    documents,
    aspects,
    measurements,
    goals,
    measures,
    reviews,
    meetings,
    inspections,
    wellbeing,
    handbook,
    trainings,
    drills,
    routines,
    suppliers,
    orgNodes,
    feedback,
  ] = await Promise.all([
    prisma.document.findMany({ where, select: { id: true, title: true, kind: true }, orderBy: { updatedAt: "desc" }, take: OPTION_TAKE }),
    prisma.environmentalAspect.findMany({ where, select: { id: true, title: true, category: true, contextBiodiversity: true }, orderBy: { updatedAt: "desc" }, take: OPTION_TAKE }),
    prisma.environmentalMeasurement.findMany({
      where,
      select: { id: true, parameter: true, measuredValue: true, unit: true, measurementDate: true, aspectId: true, aspect: { select: { category: true, title: true } } },
      orderBy: { measurementDate: "desc" },
      take: OPTION_TAKE,
    }),
    prisma.goal.findMany({ where, select: { id: true, title: true, category: true }, orderBy: { updatedAt: "desc" }, take: OPTION_TAKE }),
    prisma.measure.findMany({ where, select: { id: true, title: true }, orderBy: { updatedAt: "desc" }, take: OPTION_TAKE }),
    prisma.managementReview.findMany({ where, select: { id: true, title: true, period: true }, orderBy: { reviewDate: "desc" }, take: OPTION_TAKE }),
    prisma.meeting.findMany({ where, select: { id: true, title: true }, orderBy: { scheduledDate: "desc" }, take: OPTION_TAKE }),
    prisma.inspection.findMany({ where, select: { id: true, title: true }, orderBy: { scheduledDate: "desc" }, take: OPTION_TAKE }),
    prisma.wellbeingRound.findMany({ where, select: { id: true, title: true }, orderBy: { createdAt: "desc" }, take: OPTION_TAKE }),
    prisma.hmsHandbook.findUnique({ where: { tenantId }, select: { id: true, currentVersionId: true } }),
    prisma.training.findMany({ where, select: { id: true, title: true }, orderBy: { updatedAt: "desc" }, take: OPTION_TAKE }),
    prisma.fireDrill.findMany({ where, select: { id: true, title: true }, orderBy: { plannedDate: "desc" }, take: OPTION_TAKE }),
    prisma.routine.findMany({ where: { ...where, status: { not: "ARCHIVED" } }, select: { id: true, title: true }, orderBy: { updatedAt: "desc" }, take: OPTION_TAKE }),
    prisma.supplier.findMany({ where, select: { id: true, name: true }, orderBy: { updatedAt: "desc" }, take: OPTION_TAKE }),
    prisma.orgChartNode.findMany({ where: { ...where, kind: "PERSON" }, select: { id: true, title: true, name: true }, orderBy: { sortOrder: "asc" }, take: OPTION_TAKE }),
    prisma.customerFeedback.findMany({ where, select: { id: true, summary: true }, orderBy: { recordedAt: "desc" }, take: OPTION_TAKE }),
  ]);

  return [
    ...documents.map((row) => option("DOCUMENT", row.id, row.title, row.kind)),
    ...aspects.map((row) => option("ASPECT", row.id, row.title, row.contextBiodiversity ? "BIODIVERSITY" : row.category)),
    ...measurements.map((row) => option(
      "MEASUREMENT",
      row.id,
      `${row.aspect.title}: ${row.parameter} ${row.measuredValue}${row.unit ? ` ${row.unit}` : ""} (${row.measurementDate.toLocaleDateString("nb-NO")})`,
      row.aspect.category,
      row.aspectId,
    )),
    ...goals.map((row) => option("GOAL", row.id, row.title, row.category)),
    ...measures.map((row) => option("MEASURE", row.id, row.title)),
    ...reviews.map((row) => option("REVIEW", row.id, `${row.title} (${row.period})`)),
    ...meetings.map((row) => option("MEETING", row.id, row.title)),
    ...inspections.map((row) => option("INSPECTION", row.id, row.title)),
    ...wellbeing.map((row) => option("WELLBEING", row.id, row.title)),
    ...(handbook ? [option("HANDBOOK", handbook.id, handbook.currentVersionId ? "HMS-håndbok" : "HMS-håndbok, uten godkjent versjon")] : []),
    ...trainings.map((row) => option("TRAINING", row.id, row.title)),
    ...drills.map((row) => option("FIRE_DRILL", row.id, row.title)),
    ...routines.map((row) => option("ROUTINE", row.id, row.title)),
    ...suppliers.map((row) => option("SUPPLIER", row.id, row.name)),
    ...orgNodes.map((row) => option("ORG", row.id, row.name ? `${row.title} – ${row.name}` : row.title)),
    ...feedback.map((row) => option("FEEDBACK", row.id, row.summary.slice(0, 80))),
  ];
}

export async function evidenceBelongsToTenant(tenantId: string, kind: EvidenceKind, id: string): Promise<boolean> {
  const where = { id, tenantId };
  if (kind === "DOCUMENT") return Boolean(await prisma.document.findFirst({ where, select: { id: true } }));
  if (kind === "ASPECT") return Boolean(await prisma.environmentalAspect.findFirst({ where, select: { id: true } }));
  if (kind === "MEASUREMENT") return Boolean(await prisma.environmentalMeasurement.findFirst({ where, select: { id: true } }));
  if (kind === "GOAL") return Boolean(await prisma.goal.findFirst({ where, select: { id: true } }));
  if (kind === "MEASURE") return Boolean(await prisma.measure.findFirst({ where, select: { id: true } }));
  if (kind === "REVIEW") return Boolean(await prisma.managementReview.findFirst({ where, select: { id: true } }));
  if (kind === "MEETING") return Boolean(await prisma.meeting.findFirst({ where, select: { id: true } }));
  if (kind === "INSPECTION") return Boolean(await prisma.inspection.findFirst({ where, select: { id: true } }));
  if (kind === "WELLBEING") return Boolean(await prisma.wellbeingRound.findFirst({ where, select: { id: true } }));
  if (kind === "HANDBOOK") return Boolean(await prisma.hmsHandbook.findFirst({ where, select: { id: true } }));
  if (kind === "TRAINING") return Boolean(await prisma.training.findFirst({ where, select: { id: true } }));
  if (kind === "FIRE_DRILL") return Boolean(await prisma.fireDrill.findFirst({ where, select: { id: true } }));
  if (kind === "ROUTINE") return Boolean(await prisma.routine.findFirst({ where, select: { id: true } }));
  if (kind === "SUPPLIER") return Boolean(await prisma.supplier.findFirst({ where, select: { id: true } }));
  if (kind === "ORG") return Boolean(await prisma.orgChartNode.findFirst({ where, select: { id: true } }));
  return Boolean(await prisma.customerFeedback.findFirst({ where, select: { id: true } }));
}

export async function getEcoBoard(tenantId: string, now = new Date()) {
  await ensureEcoItems(tenantId);
  const [items, signalMap, goalsWithoutMeasurement, evidenceOptions] = await Promise.all([
    prisma.ecoLighthouseItem.findMany({
      where: { tenantId },
      orderBy: { criterionId: "asc" },
    }),
    loadEcoSignals([tenantId], now),
    prisma.goal.count({
      where: {
        tenantId,
        category: "ENVIRONMENT",
        status: { notIn: ["ARCHIVED", "ACHIEVED"] },
        measurements: { none: {} },
        currentValue: null,
      },
    }),
    loadEcoEvidenceOptions(tenantId),
  ]);
  const signals = signalMap.get(tenantId) ?? { ...EMPTY_ECO_SIGNALS };
  const evidenceByKey = new Map(evidenceOptions.map((choice) => [choice.key, choice]));
  const rows: EcoBoardRow[] = items.map((item) => {
    const manualStatus = item.status as EcoStatus;
    const evidenceKey = item.evidenceKind && item.evidenceId ? `${item.evidenceKind}:${item.evidenceId}` : "";
    const evidence = evidenceKey ? evidenceByKey.get(evidenceKey) ?? null : null;
    const status = displayEcoStatus(item.criterionId, manualStatus, signals, Boolean(evidence));
    const moduleLink = ecoModuleLink(item.criterionId);
    const actionMissing = item.criterionId === "2157" && signals.hasEnvironmentGoal && !signals.hasEnvironmentAction;
    return {
      id: item.id,
      criterionId: item.criterionId,
      theme: item.theme,
      title: item.title,
      summary: item.summary,
      manualStatus,
      status,
      autoSatisfied: !evidence && status === "DOCUMENTED" && manualStatus !== "DOCUMENTED",
      moduleHref: actionMissing ? "/dashboard/actions" : moduleLink.href,
      moduleLabel: actionMissing ? "Tiltak" : moduleLink.label,
      gapHint: ecoGapHint(item.criterionId, signals),
      evidenceKey: evidence ? evidence.key : "",
      evidenceLabel: evidence?.label ?? (evidenceKey ? "Valgt registrering finnes ikke lenger" : null),
      evidenceHref: evidence?.href ?? null,
      ownerId: item.ownerId,
      dueDate: item.dueDate ? item.dueDate.toISOString() : null,
      comment: item.comment,
    };
  });
  const progress = ecoProgress(
    rows.map((row) => ({
      criterionId: row.criterionId,
      manualStatus: row.manualStatus,
      dueDate: items.find((item) => item.id === row.id)?.dueDate ?? null,
      evidenceLinked: Boolean(row.evidenceHref),
    })),
    signals,
    now
  );
  return { rows, progress, goalsWithoutMeasurement, signals, evidenceOptions };
}

export async function getEcoSummaries(tenantIds: string[], now = new Date()) {
  if (tenantIds.length === 0) return new Map<string, ReturnType<typeof ecoProgress> & { goalsWithoutMeasurement: number }>();
  const [items, signalMap, openGoals] = await Promise.all([
    prisma.ecoLighthouseItem.findMany({
      where: { tenantId: { in: tenantIds } },
      select: { tenantId: true, criterionId: true, status: true, dueDate: true },
    }),
    loadEcoSignals(tenantIds, now),
    prisma.goal.groupBy({
      by: ["tenantId"],
      where: {
        tenantId: { in: tenantIds },
        category: "ENVIRONMENT",
        status: { notIn: ["ARCHIVED", "ACHIEVED"] },
        measurements: { none: {} },
        currentValue: null,
      },
      _count: true,
    }),
  ]);
  const byTenant = new Map<string, { criterionId: string; manualStatus: EcoStatus; dueDate: Date | null }[]>();
  for (const tenantId of tenantIds) byTenant.set(tenantId, []);
  for (const item of items) {
    byTenant.get(item.tenantId)?.push({
      criterionId: item.criterionId,
      manualStatus: item.status as EcoLighthouseStatus,
      dueDate: item.dueDate,
    });
  }
  const goalCounts = new Map(openGoals.map((row) => [row.tenantId, row._count]));
  const result = new Map<string, ReturnType<typeof ecoProgress> & { goalsWithoutMeasurement: number }>();
  for (const tenantId of tenantIds) {
    const stored = byTenant.get(tenantId) ?? [];
    const progressItems = stored.length > 0
      ? stored
      : ECO_LIGHTHOUSE_CRITERIA.map((criterion) => ({
          criterionId: criterion.id,
          manualStatus: "NOT_STARTED" as EcoStatus,
          dueDate: null,
        }));
    const progress = ecoProgress(progressItems, signalMap.get(tenantId) ?? { ...EMPTY_ECO_SIGNALS }, now);
    result.set(tenantId, { ...progress, goalsWithoutMeasurement: goalCounts.get(tenantId) ?? 0 });
  }
  return result;
}
