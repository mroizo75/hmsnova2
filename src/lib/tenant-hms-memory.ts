import { prisma } from "@/lib/db";
import {
  LEARNING_FENCE,
  MAX_TENANT_MEMORY_ITEMS,
  parseSubcategoryKeys,
  sanitizePatternToken,
} from "@/lib/hms-learning-policy";

function countBy(values: Array<string | null | undefined>): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value?.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_TENANT_MEMORY_ITEMS)
    .map(([key, count]) => `${key}: ${count}`)
    .join(", ");
}

/**
 * Tenant-lokal hukommelse til AI-forslag.
 * Leser bare innlogget virksomhet. Ingen kryss-tenant data.
 */
export async function buildTenantHmsMemory(tenantId: string): Promise<string> {
  const [incidents, measures, risks, sjaHazards] = await Promise.all([
    prisma.incident.findMany({
      where: { tenantId, status: "CLOSED" },
      select: { type: true, areaTag: true, subcategoryKeys: true, severity: true },
      orderBy: { closedAt: "desc" },
      take: 80,
    }),
    prisma.measure.findMany({
      where: { tenantId, status: "DONE" },
      select: { category: true, effectiveness: true, title: true },
      orderBy: { completedAt: "desc" },
      take: 40,
    }),
    prisma.risk.findMany({
      where: { tenantId },
      select: { category: true, score: true, residualScore: true },
      take: 80,
    }),
    prisma.sjaHazard.findMany({
      where: { sjaAnalysis: { tenantId, status: { in: ["ACTIVE", "COMPLETED"] } } },
      select: { riskLevel: true, sjaAnalysis: { select: { electricalWorkType: true } } },
      take: 80,
    }),
  ]);

  const incidentTypes = countBy(incidents.map((item) => item.type));
  const incidentAreas = countBy(
    incidents.map((item) => sanitizePatternToken(item.areaTag) ?? parseSubcategoryKeys(item.subcategoryKeys)[0] ?? null),
  );
  const measureCategories = countBy(measures.map((item) => item.category));
  const effectiveMeasures = measures
    .filter((item) => item.effectiveness === "EFFECTIVE")
    .map((item) => item.title.trim())
    .filter(Boolean)
    .slice(0, 6);
  const riskCategories = countBy(risks.map((item) => item.category));
  const highResidual = risks.filter((item) => (item.residualScore ?? item.score ?? 0) >= 15).length;
  const sjaWorkTypes = countBy(sjaHazards.map((item) => item.sjaAnalysis.electricalWorkType));
  const highSja = sjaHazards.filter((item) => item.riskLevel >= 15).length;

  const lines = [
    LEARNING_FENCE,
    "Egen virksomhets historikk (kun denne tenanten):",
    `- Lukkede hendelser per type: ${incidentTypes || "ingen"}`,
    `- Lukkede hendelser per område: ${incidentAreas || "ingen"}`,
    `- Fullførte tiltak per kategori: ${measureCategories || "ingen"}`,
    `- Tiltak vurdert som effektive: ${effectiveMeasures.join("; ") || "ingen"}`,
    `- Risiko per kategori: ${riskCategories || "ingen"}`,
    `- Risiko med høy restscore: ${highResidual}`,
    `- SJA per elektrotype: ${sjaWorkTypes || "ingen"}`,
    `- SJA-farer med høyt risikonivå: ${highSja}`,
  ];

  return lines.join("\n");
}

export async function appendTenantLearningContext(prompt: string, tenantId: string): Promise<string> {
  try {
    const memory = await buildTenantHmsMemory(tenantId);
    return `${prompt}\n\n${memory}`;
  } catch {
    return `${prompt}\n\n${LEARNING_FENCE}`;
  }
}
