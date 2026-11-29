import type { EcoLighthouseStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ECO_LIGHTHOUSE_CRITERIA } from "@/lib/eco-lighthouse-criteria";
import {
  EMPTY_ECO_SIGNALS,
  displayEcoStatus,
  ecoProgress,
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
  ownerId: string | null;
  dueDate: string | null;
  comment: string | null;
}

export async function getEcoBoard(tenantId: string, now = new Date()) {
  await ensureEcoItems(tenantId);
  const [items, signalMap, goalsWithoutMeasurement] = await Promise.all([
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
  ]);
  const signals = signalMap.get(tenantId) ?? { ...EMPTY_ECO_SIGNALS };
  const rows: EcoBoardRow[] = items.map((item) => {
    const manualStatus = item.status as EcoStatus;
    const status = displayEcoStatus(item.criterionId, manualStatus, signals);
    return {
      id: item.id,
      criterionId: item.criterionId,
      theme: item.theme,
      title: item.title,
      summary: item.summary,
      manualStatus,
      status,
      autoSatisfied: status === "DOCUMENTED" && manualStatus !== "DOCUMENTED",
      ownerId: item.ownerId,
      dueDate: item.dueDate ? item.dueDate.toISOString() : null,
      comment: item.comment,
    };
  });
  const progress = ecoProgress(
    items.map((item) => ({
      criterionId: item.criterionId,
      manualStatus: item.status as EcoStatus,
      dueDate: item.dueDate,
    })),
    signals,
    now
  );
  return { rows, progress, goalsWithoutMeasurement, signals };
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
