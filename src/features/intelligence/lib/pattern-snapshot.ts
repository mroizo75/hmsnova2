import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getIndustryLabel } from "@/lib/industry-packages";
import { getCurrentPeriod } from "./metrics";
import {
  extractIncidentPatterns,
  extractRiskPatterns,
  extractSjaPatterns,
  type StructuredPatternEvent,
} from "./pattern-extract";
import { anonymizeIndustryPatterns, buildPlaybookDraft } from "./pattern-anonymizer";

export async function collectAndStoreIndustryPatterns(): Promise<{
  industries: number;
  playbooks: number;
}> {
  const optedIn = await prisma.intelligenceConsent.findMany({
    where: { patternLearningOptedIn: true },
    select: { tenantId: true },
  });
  const tenantIds = optedIn.map((row) => row.tenantId);
  if (tenantIds.length === 0) return { industries: 0, playbooks: 0 };

  const tenants = await prisma.tenant.findMany({
    where: { id: { in: tenantIds }, status: { in: ["ACTIVE", "TRIAL"] } },
    select: { id: true, industry: true },
  });
  if (tenants.length === 0) return { industries: 0, playbooks: 0 };

  const activeIds = tenants.map((tenant) => tenant.id);
  const industryByTenant = new Map(tenants.map((tenant) => [tenant.id, tenant.industry || "other"]));
  const since = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);

  const [incidents, risks, sjas] = await Promise.all([
    prisma.incident.findMany({
      where: { tenantId: { in: activeIds }, createdAt: { gte: since } },
      select: {
        tenantId: true,
        type: true,
        severity: true,
        areaTag: true,
        subcategoryKeys: true,
        injuryDescription: true,
        patientReference: true,
        measures: { select: { category: true, effectiveness: true, status: true } },
      },
    }),
    prisma.risk.findMany({
      where: { tenantId: { in: activeIds } },
      select: {
        tenantId: true,
        category: true,
        score: true,
        residualScore: true,
        measures: { select: { category: true, effectiveness: true } },
      },
    }),
    prisma.sjaAnalysis.findMany({
      where: { tenantId: { in: activeIds }, status: { in: ["ACTIVE", "COMPLETED"] } },
      select: {
        tenantId: true,
        electricalWorkType: true,
        status: true,
        hazards: { select: { riskLevel: true, probability: true, severity: true } },
      },
    }),
  ]);

  const eventsByIndustry = new Map<string, StructuredPatternEvent[]>();
  const pushEvents = (tenantId: string, events: StructuredPatternEvent[]) => {
    const industry = industryByTenant.get(tenantId) || "other";
    const existing = eventsByIndustry.get(industry) ?? [];
    existing.push(...events);
    eventsByIndustry.set(industry, existing);
  };

  for (const incident of incidents) {
    pushEvents(incident.tenantId, extractIncidentPatterns(incident));
  }
  for (const risk of risks) {
    pushEvents(risk.tenantId, extractRiskPatterns(risk));
  }
  for (const sja of sjas) {
    pushEvents(sja.tenantId, extractSjaPatterns(sja));
  }

  const { monthly } = getCurrentPeriod();
  let industries = 0;
  let playbooks = 0;

  for (const [industry, events] of eventsByIndustry) {
    const anonymized = anonymizeIndustryPatterns(industry, events);
    if (!anonymized) continue;

    await prisma.industryPatternSnapshot.upsert({
      where: { industry_period: { industry, period: monthly } },
      create: {
        industry,
        period: monthly,
        tenantCount: anonymized.tenantCount,
        eventCount: anonymized.eventCount,
        patternsJson: anonymized.patterns as unknown as Prisma.InputJsonValue,
      },
      update: {
        tenantCount: anonymized.tenantCount,
        eventCount: anonymized.eventCount,
        patternsJson: anonymized.patterns as unknown as Prisma.InputJsonValue,
      },
    });
    industries += 1;

    const industryLabel = getIndustryLabel(industry);
    for (const pattern of anonymized.patterns.slice(0, 20)) {
      const draft = buildPlaybookDraft({ industryLabel, pattern });
      const existing = await prisma.industryPlaybook.findUnique({
        where: { industry_patternKey: { industry, patternKey: pattern.patternKey } },
        select: { status: true },
      });
      if (existing?.status === "APPROVED") {
        await prisma.industryPlaybook.update({
          where: { industry_patternKey: { industry, patternKey: pattern.patternKey } },
          data: { tenantCount: pattern.tenantCount, eventCount: pattern.eventCount },
        });
        continue;
      }

      await prisma.industryPlaybook.upsert({
        where: { industry_patternKey: { industry, patternKey: pattern.patternKey } },
        create: {
          industry,
          patternKey: pattern.patternKey,
          title: draft.title,
          content: draft.content,
          status: "DRAFT",
          tenantCount: pattern.tenantCount,
          eventCount: pattern.eventCount,
        },
        update: {
          title: draft.title,
          content: draft.content,
          status: "DRAFT",
          tenantCount: pattern.tenantCount,
          eventCount: pattern.eventCount,
        },
      });
      playbooks += 1;
    }
  }

  return { industries, playbooks };
}
