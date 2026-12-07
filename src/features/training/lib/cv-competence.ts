import { z } from "zod";

import { normalizePersonName } from "@/lib/competence-directory";
import { splitQualification, IMPORTED_COMPETENCE_PROVIDER } from "@/features/training/lib/competence-import";

export type CvQualification = {
  title: string;
  provider: string;
  completedAt: string | null;
  validUntil: string | null;
};

const cvItemSchema = z.object({
  title: z.string(),
  provider: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(),
  validUntil: z.string().nullable().optional(),
});

const cvResponseSchema = z.object({
  qualifications: z.array(cvItemSchema).max(40),
});

function extractJsonObject(value: string): unknown {
  const fenced = value.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const candidate = fenced ?? value;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("CV-en kunne ikke leses som kompetanse");
  }
  return JSON.parse(candidate.slice(start, end + 1)) as unknown;
}

function isoDate(value: string | null | undefined, allowFuture: boolean): string | null {
  if (!value) return null;
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const time = Date.parse(`${text}T12:00:00.000Z`);
  if (Number.isNaN(time)) return null;
  const year = Number(text.slice(0, 4));
  const maxYear = new Date().getUTCFullYear() + (allowFuture ? 20 : 0);
  if (year < 1950 || year > maxYear) return null;
  if (!allowFuture && time > Date.now()) return null;
  return text;
}

function providerOrDefault(value: string | null | undefined): string {
  const text = (value ?? "").trim();
  if (text.length < 2) return IMPORTED_COMPETENCE_PROVIDER;
  return text.slice(0, 200);
}

/** 1. januar og 31. desember brukes når modellen bare har et årstall. Dagen står ikke i CV-en. */
function yearOnlyDate(value: string | null): { completedAt: string | null; year: string | null } {
  if (!value) return { completedAt: null, year: null };
  if (value.endsWith("-01-01") || value.endsWith("-12-31")) {
    return { completedAt: null, year: value.slice(0, 4) };
  }
  return { completedAt: value, year: null };
}

function usableTitle(title: string): boolean {
  const text = title.trim();
  if (text.length < 3 || text.length > 300) return false;
  if (text.includes("@")) return false;
  if (/^\+?\d[\d\s()-]{6,}$/.test(text)) return false;
  return true;
}

/**
 * AML § 3-2 og IK-HMS § 5 nr. 2: utkastet er bare det CV-en faktisk oppgir.
 * Datoer som ikke er en full kalenderdato, tas ikke med.
 */
export function parseCvCompetenceResponse(raw: string): CvQualification[] {
  const parsed = cvResponseSchema.parse(extractJsonObject(raw));
  const seen = new Set<string>();
  const qualifications: CvQualification[] = [];

  for (const item of parsed.qualifications) {
    const provider = providerOrDefault(item.provider);
    const completedAt = isoDate(item.completedAt, false);
    const validUntil = isoDate(item.validUntil, true);
    for (const title of splitQualification(item.title)) {
      if (!usableTitle(title)) continue;
      const dated = yearOnlyDate(completedAt);
      const storedTitle = dated.year && !title.includes(dated.year) ? `${title} (${dated.year})` : title;
      const key = `${normalizePersonName(storedTitle)}|${normalizePersonName(provider)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      qualifications.push({
        title: storedTitle,
        provider,
        completedAt: dated.completedAt,
        validUntil,
      });
    }
  }

  if (qualifications.length === 0) {
    throw new Error("CV-en inneholdt ingen kvalifikasjoner som kunne leses");
  }
  return qualifications;
}
