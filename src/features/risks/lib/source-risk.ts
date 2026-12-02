export type SourceExposure = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface ChemicalRiskProfile {
  likelihood: number;
  consequence: number;
  exposure: SourceExposure;
  ppRequired: boolean;
}

/** Forskrift om utførelse av arbeid § 3-1: alle kjemikalier skal risikovurderes. */
export function chemicalRiskProfile(input: {
  isCMR: boolean;
  isSVHC: boolean;
  containsIsocyanates: boolean;
  hazardLevel: number | null;
}): ChemicalRiskProfile {
  if (input.isCMR || input.containsIsocyanates || (input.hazardLevel ?? 0) >= 5) {
    return { likelihood: 4, consequence: 5, exposure: "CRITICAL", ppRequired: true };
  }
  if (input.isSVHC || (input.hazardLevel ?? 0) >= 4) {
    return { likelihood: 3, consequence: 4, exposure: "HIGH", ppRequired: true };
  }
  if ((input.hazardLevel ?? 0) >= 2) {
    return { likelihood: 2, consequence: 3, exposure: "MEDIUM", ppRequired: false };
  }
  return { likelihood: 2, consequence: 2, exposure: "LOW", ppRequired: false };
}

export function clampMatrix(value: number | null | undefined, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(5, Math.max(1, Math.round(parsed)));
}

export function clipText(value: string, max: number): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}
