import {
  isHealthSensitiveIncident,
  parseSubcategoryKeys,
  sanitizePatternToken,
} from "@/lib/hms-learning-policy";

export interface IncidentPatternSource {
  tenantId: string;
  type: string;
  severity: number | null;
  areaTag: string | null;
  subcategoryKeys: string | null;
  injuryDescription: string | null;
  patientReference: string | null;
  measures: Array<{
    category: string;
    effectiveness: string;
    status: string;
  }>;
}

export interface RiskPatternSource {
  tenantId: string;
  category: string | null;
  score: number | null;
  residualScore: number | null;
  measures: Array<{
    category: string;
    effectiveness: string;
  }>;
}

export interface SjaPatternSource {
  tenantId: string;
  electricalWorkType: string;
  status: string;
  hazards: Array<{
    riskLevel: number;
    probability: number;
    severity: number;
  }>;
}

export interface StructuredPatternEvent {
  tenantId: string;
  kind: "incident" | "risk" | "sja";
  patternKey: string;
  measureCategory: string | null;
  effectiveness: string | null;
}

function incidentArea(source: IncidentPatternSource): string {
  return sanitizePatternToken(source.areaTag) ?? parseSubcategoryKeys(source.subcategoryKeys)[0] ?? "ukjent";
}

export function extractIncidentPatterns(source: IncidentPatternSource): StructuredPatternEvent[] {
  if (isHealthSensitiveIncident(source)) return [];

  const type = sanitizePatternToken(source.type) ?? "ukjent";
  const area = incidentArea(source);
  const severity = source.severity && source.severity >= 1 && source.severity <= 5 ? String(source.severity) : "0";
  const baseKey = `incident:${type}:${area}:sev${severity}`;

  if (source.measures.length === 0) {
    return [{
      tenantId: source.tenantId,
      kind: "incident",
      patternKey: baseKey,
      measureCategory: null,
      effectiveness: null,
    }];
  }

  return source.measures.map((measure) => ({
    tenantId: source.tenantId,
    kind: "incident" as const,
    patternKey: `${baseKey}:${sanitizePatternToken(measure.category) ?? "corrective"}`,
    measureCategory: sanitizePatternToken(measure.category),
    effectiveness: sanitizePatternToken(measure.effectiveness),
  }));
}

export function extractRiskPatterns(source: RiskPatternSource): StructuredPatternEvent[] {
  const category = sanitizePatternToken(source.category) ?? "ukjent";
  const scoreBand = source.score == null ? "ukjent" : source.score >= 15 ? "hoy" : source.score >= 8 ? "middels" : "lav";
  const residualBand =
    source.residualScore == null
      ? "ukjent"
      : source.residualScore >= 15
        ? "hoy"
        : source.residualScore >= 8
          ? "middels"
          : "lav";
  const baseKey = `risk:${category}:${scoreBand}:${residualBand}`;

  if (source.measures.length === 0) {
    return [{
      tenantId: source.tenantId,
      kind: "risk",
      patternKey: baseKey,
      measureCategory: null,
      effectiveness: null,
    }];
  }

  return source.measures.map((measure) => ({
    tenantId: source.tenantId,
    kind: "risk" as const,
    patternKey: `${baseKey}:${sanitizePatternToken(measure.category) ?? "mitigation"}`,
    measureCategory: sanitizePatternToken(measure.category),
    effectiveness: sanitizePatternToken(measure.effectiveness),
  }));
}

export function extractSjaPatterns(source: SjaPatternSource): StructuredPatternEvent[] {
  if (source.status !== "COMPLETED" && source.status !== "ACTIVE") return [];
  const workType = sanitizePatternToken(source.electricalWorkType) ?? "not_applicable";

  if (source.hazards.length === 0) {
    return [{
      tenantId: source.tenantId,
      kind: "sja",
      patternKey: `sja:${workType}:ingen`,
      measureCategory: null,
      effectiveness: null,
    }];
  }

  return source.hazards.map((hazard) => {
    const level = hazard.riskLevel >= 15 ? "hoy" : hazard.riskLevel >= 8 ? "middels" : "lav";
    return {
      tenantId: source.tenantId,
      kind: "sja" as const,
      patternKey: `sja:${workType}:${level}`,
      measureCategory: null,
      effectiveness: null,
    };
  });
}
