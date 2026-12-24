import {
  K_ANONYMITY_TENANTS,
  MIN_PATTERN_EVENTS,
} from "@/lib/hms-learning-policy";
import type { StructuredPatternEvent } from "./pattern-extract";

export interface IndustryPatternRow {
  patternKey: string;
  kind: StructuredPatternEvent["kind"];
  tenantCount: number;
  eventCount: number;
  measureCategory: string | null;
  effectivenessCounts: Record<string, number>;
}

export interface AnonymizedIndustryPatterns {
  industry: string;
  tenantCount: number;
  eventCount: number;
  patterns: IndustryPatternRow[];
}

export function anonymizeIndustryPatterns(
  industry: string,
  events: StructuredPatternEvent[],
): AnonymizedIndustryPatterns | null {
  const tenantIds = new Set(events.map((event) => event.tenantId));
  if (tenantIds.size < K_ANONYMITY_TENANTS) return null;

  const grouped = new Map<string, StructuredPatternEvent[]>();
  for (const event of events) {
    const existing = grouped.get(event.patternKey) ?? [];
    existing.push(event);
    grouped.set(event.patternKey, existing);
  }

  const patterns: IndustryPatternRow[] = [];
  for (const [patternKey, rows] of grouped) {
    const patternTenants = new Set(rows.map((row) => row.tenantId));
    if (patternTenants.size < K_ANONYMITY_TENANTS) continue;
    if (rows.length < MIN_PATTERN_EVENTS) continue;

    const effectivenessCounts: Record<string, number> = {};
    for (const row of rows) {
      if (!row.effectiveness) continue;
      effectivenessCounts[row.effectiveness] = (effectivenessCounts[row.effectiveness] ?? 0) + 1;
    }

    patterns.push({
      patternKey,
      kind: rows[0].kind,
      tenantCount: patternTenants.size,
      eventCount: rows.length,
      measureCategory: rows[0].measureCategory,
      effectivenessCounts,
    });
  }

  if (patterns.length === 0) return null;

  patterns.sort((a, b) => b.eventCount - a.eventCount);

  return {
    industry,
    tenantCount: tenantIds.size,
    eventCount: events.length,
    patterns,
  };
}

export function buildPlaybookDraft(input: {
  industryLabel: string;
  pattern: IndustryPatternRow;
}): { title: string; content: string } {
  const effective = input.pattern.effectivenessCounts.effective ?? 0;
  const partial = input.pattern.effectivenessCounts.partially_effective ?? 0;
  const ineffective = input.pattern.effectivenessCounts.ineffective ?? 0;
  const evaluated = effective + partial + ineffective;

  const title = `${input.industryLabel}: ${input.pattern.patternKey}`;
  const content = [
    `Anonymisert bransjemønster for ${input.industryLabel}.`,
    `Mønster: ${input.pattern.patternKey}.`,
    `Grunnlag: ${input.pattern.eventCount} hendelser fra ${input.pattern.tenantCount} virksomheter.`,
    input.pattern.measureCategory
      ? `Vanlig tiltakskategori: ${input.pattern.measureCategory}.`
      : "Ingen tiltakskategori er knyttet til dette mønsteret.",
    evaluated > 0
      ? `Evaluerte tiltak: ${effective} effektive, ${partial} delvis effektive, ${ineffective} ikke effektive.`
      : "Tiltakseffekt er ikke evaluert i tilstrekkelig omfang.",
    "Dette er aggregert kunnskap. Det gjengir ikke saker, navn eller tiltakstekst fra enkeltvirksomheter.",
    "Forslaget skal alltid tilpasses egen risikovurdering (AML § 3-1 og internkontrollforskriften § 5).",
  ].join("\n");

  return { title, content };
}
