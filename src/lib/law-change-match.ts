/**
 * Matcher kunngjøringer mot HMS-relevant regelverk.
 *
 * Hjemmel:
 *   IK-HMS § 5 nr. 1: oversikt over krav av særlig betydning
 *   IK-HMS § 5 nr. 2: informasjon om endringer til arbeidstakere
 *   ISO 45001:2018 6.1.3: holde oversikt over rettslige krav
 */

import { normalizeIndustryValue } from "@/lib/industry-packages";

export type TrackedLegalItem = {
  id: string;
  title: string;
  paragraphRef?: string | null;
  legalBasis?: string | null;
  industries: string[];
};

export type LawAnnouncement = {
  source: "LOVTIDEND" | "ARBEIDSTILSYNET";
  externalId: string;
  title: string;
  summary?: string;
  sourceUrl: string;
  publishedAt?: Date;
};

export type LawChangeMatch = {
  announcement: LawAnnouncement;
  matchedKeywords: string[];
  affectedIndustries: string[];
  legalReferenceIds: string[];
  requirementIds: string[];
};

const HMS_KEYWORDS: Array<{ keyword: string; industries: string[] }> = [
  { keyword: "arbeidsmiljø", industries: ["all"] },
  { keyword: "internkontroll", industries: ["all"] },
  { keyword: "verneombud", industries: ["all"] },
  { keyword: "varsling", industries: ["all"] },
  { keyword: "arbeidstid", industries: ["all"] },
  { keyword: "yrkesskade", industries: ["all"] },
  { keyword: "personopplysning", industries: ["all"] },
  { keyword: "ferielov", industries: ["all"] },
  { keyword: "tjenestepensjon", industries: ["all"] },
  { keyword: "obligatorisk tjenestepensjon", industries: ["all"] },
  { keyword: "a-ordning", industries: ["all"] },
  { keyword: "a-melding", industries: ["all"] },
  { keyword: "brannforebygg", industries: ["all"] },
  { keyword: "rømning", industries: ["all"] },
  { keyword: "minstelønn", industries: ["agriculture"] },
  { keyword: "maskinforordning", industries: ["manufacturing", "construction", "automotive", "agriculture"] },
  { keyword: "maskindirektiv", industries: ["manufacturing", "construction", "automotive", "agriculture"] },
  { keyword: "kjemikalie", industries: ["manufacturing", "construction", "healthcare", "automotive"] },
  { keyword: "stoffkartotek", industries: ["manufacturing", "construction", "automotive"] },
  { keyword: "eksponering", industries: ["manufacturing", "construction", "healthcare", "automotive"] },
  { keyword: "tiltaksverdi", industries: ["manufacturing", "construction", "automotive"] },
  { keyword: "grenseverdi", industries: ["manufacturing", "construction", "automotive"] },
  { keyword: "farlig stoff", industries: ["manufacturing", "construction", "automotive", "elektro"] },
  { keyword: "farlege stoff", industries: ["manufacturing", "construction", "automotive", "elektro"] },
  { keyword: "byggherre", industries: ["construction"] },
  { keyword: "hms-kort", industries: ["construction"] },
  { keyword: "sha-plan", industries: ["construction"] },
  { keyword: "bygge- eller anlegg", industries: ["construction"] },
  { keyword: "utførelse av arbeid", industries: ["construction", "manufacturing"] },
  { keyword: "organisering, ledelse og medvirkning", industries: ["all"] },
  { keyword: "næringsmiddel", industries: ["hospitality"] },
  { keyword: "mattrygghet", industries: ["hospitality"] },
  { keyword: "haccp", industries: ["hospitality"] },
  { keyword: "skjenk", industries: ["hospitality"] },
  { keyword: "alkohollov", industries: ["hospitality"] },
  { keyword: "helsepersonell", industries: ["healthcare"] },
  { keyword: "smittevern", industries: ["healthcare"] },
  { keyword: "fse", industries: ["elektro"] },
  { keyword: "elektriske anlegg", industries: ["elektro"] },
  { keyword: "sterkstrøm", industries: ["elektro"] },
  { keyword: "adr", industries: ["transport"] },
  { keyword: "kjøre- og hviletid", industries: ["transport"] },
  { keyword: "petroleum", industries: ["offshore", "oil_gas"] },
  { keyword: "offshore", industries: ["offshore"] },
  { keyword: "verkstedforskrift", industries: ["automotive"] },
  { keyword: "dieseleksos", industries: ["automotive"] },
  { keyword: "diisocyanat", industries: ["automotive", "manufacturing"] },
  { keyword: "periodisk kjøretøykontroll", industries: ["automotive"] },
  { keyword: "billøfter", industries: ["automotive"] },
  { keyword: "eksosavsug", industries: ["automotive"] },
  {
    keyword: "sakkyndig kontroll",
    industries: [
      "automotive",
      "manufacturing",
      "construction",
      "marine",
      "offshore",
      "oil_gas",
      "elektro",
      "fiskeri",
      "bergverk",
      "agriculture",
      "transport",
    ],
  },
];

const INDUSTRY_EQUIVALENTS: Record<string, string[]> = {
  hospitality: ["hospitality", "food_service"],
  food_service: ["hospitality", "food_service"],
};

export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&oslash;/gi, "ø")
    .replace(/&Oslash;/gi, "Ø")
    .replace(/&aring;/gi, "å")
    .replace(/&Aring;/gi, "Å")
    .replace(/&aelig;/gi, "æ")
    .replace(/&AElig;/gi, "Æ");
}

export function cleanAnnouncementTitle(value: string): string {
  return decodeHtmlEntities(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+Publisert\s+\d{2}\.\d{2}\.\d{4}.*$/i, "")
    .replace(/\s+Lesetid:\s+\d+\s+min.*$/i, "")
    .trim();
}

export function presentLawChangeTitle(value: string): string {
  const cleaned = cleanAnnouncementTitle(value)
    .replace(/\s+Fra\s+\d{1,2}\.\s+\p{L}+\s+\d{4}.*$/u, "")
    .replace(/\s+Den\s+\d{1,2}\.\s+\p{L}+\s+\d{4}.*$/u, "")
    .trim();

  if (cleaned.length <= 140) return cleaned;

  const heading = cleaned.match(/^(.{12,140}?[?!])\s+\p{Lu}/u);
  return heading?.[1]?.trim() || cleaned;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/§/g, " ").replace(/\s+/g, " ").trim();
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function mergeIndustries(groups: string[][]): string[] {
  const flattened = groups.flat();
  if (flattened.includes("all")) return ["all"];
  return unique(flattened);
}

function expandIndustry(industry: string): string[] {
  const normalized = normalizeIndustryValue(industry);
  if (!normalized) return [];
  return INDUSTRY_EQUIVALENTS[normalized] ?? [normalized];
}

function legalNeedles(item: TrackedLegalItem): string[] {
  const needles: string[] = [];
  const title = normalize(item.title);
  if (title.length >= 8) {
    needles.push(title);
    const compact = title.replace(/loven$/, "lov").replace(/forskriften$/, "forskrift");
    if (compact !== title) needles.push(compact);
    for (const part of item.title.split(/[–—:]/)) {
      const normalizedPart = normalize(part);
      if (normalizedPart.length >= 8) needles.push(normalizedPart);
    }
  }
  const paragraph = normalize(item.paragraphRef ?? "");
  if (paragraph.length >= 4) needles.push(paragraph);
  const basis = normalize(item.legalBasis ?? "");
  if (basis.length >= 8) needles.push(basis);
  return unique(needles);
}

export function extractLovtidendAnnouncements(html: string): LawAnnouncement[] {
  const items: LawAnnouncement[] = [];
  const seen = new Set<string>();

  const linkRe =
    /<a[^>]+href="(\/dokument\/LTI\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRe.exec(html)) !== null) {
    const path = match[1];
    const title = cleanAnnouncementTitle(match[2]);
    const idMatch = path.match(/(\d{4}-\d{2}-\d{2}-\d+)/);
    const after = html.slice(match.index + match[0].length, match.index + match[0].length + 280);
    const forMatch = after.match(/\b((?:FOR|LOV)-\d{4}-\d{2}-\d{2}-\d+)\b/);
    const externalId = forMatch?.[1] ?? idMatch?.[0] ?? path;
    if (seen.has(externalId) || title.length < 8) continue;
    seen.add(externalId);
    items.push({
      source: "LOVTIDEND",
      externalId,
      title,
      sourceUrl: `https://lovdata.no${path}`,
    });
  }

  if (items.length === 0) {
    const mdRe =
      /###\s+(.+)\n(?:\n)?((?:FOR|LOV)-\d{4}-\d{2}-\d{2}-\d+)/g;
    while ((match = mdRe.exec(html)) !== null) {
      const externalId = match[2];
      if (seen.has(externalId)) continue;
      seen.add(externalId);
      const kind = externalId.startsWith("LOV") ? "lov" : "forskrift";
      const dateId = externalId.replace(/^(FOR|LOV)-/, "");
      items.push({
        source: "LOVTIDEND",
        externalId,
        title: cleanAnnouncementTitle(match[1]),
        sourceUrl: `https://lovdata.no/dokument/LTI/${kind}/${dateId}`,
      });
    }
  }

  return items;
}

export function extractArbeidstilsynetAnnouncements(html: string): LawAnnouncement[] {
  const items: LawAnnouncement[] = [];
  const seen = new Set<string>();
  const linkRe =
    /<a[^>]+href="(\/nyheter\/(?:artikler|nyhetsarkiv)?[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRe.exec(html)) !== null) {
    const path = match[1].split("?")[0].replace(/\/$/, "");
    const inner = match[2];
    const heading = inner.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i)?.[1];
    const bodyText = cleanAnnouncementTitle(inner.replace(/<h3[^>]*>[\s\S]*?<\/h3>/i, " "));
    const title = cleanAnnouncementTitle(heading ?? inner);
    const summary = bodyText && bodyText !== title ? bodyText : undefined;
    if (!path.startsWith("/nyheter/") || title.length < 12) continue;
    if (seen.has(path)) continue;
    seen.add(path);
    items.push({
      source: "ARBEIDSTILSYNET",
      externalId: path,
      title,
      summary: summary && summary.length > 0 ? summary : undefined,
      sourceUrl: `https://www.arbeidstilsynet.no${path}`,
    });
  }
  return items;
}

export function matchAnnouncement(
  announcement: LawAnnouncement,
  tracked: { references: TrackedLegalItem[]; requirements: TrackedLegalItem[] }
): LawChangeMatch | null {
  const haystack = normalize(
    `${announcement.title} ${announcement.summary ?? ""}`
  );

  const keywordHits = HMS_KEYWORDS.filter((entry) =>
    haystack.includes(entry.keyword)
  );

  const matchedReferences = tracked.references.filter((ref) =>
    legalNeedles(ref).some((needle) => haystack.includes(needle))
  );

  const matchedRequirements = tracked.requirements.filter((req) => {
    const needles = legalNeedles(req);
    if (needles.some((needle) => haystack.includes(needle))) return true;
    const title = normalize(req.title);
    return title.length >= 12 && haystack.includes(title);
  });

  if (
    keywordHits.length === 0 &&
    matchedReferences.length === 0 &&
    matchedRequirements.length === 0
  ) {
    return null;
  }

  return {
    announcement,
    matchedKeywords: unique([
      ...keywordHits.map((hit) => hit.keyword),
      ...matchedReferences.map((ref) => ref.title),
      ...matchedRequirements.map((req) => req.title),
    ]),
    affectedIndustries: mergeIndustries([
      ...keywordHits.map((hit) => hit.industries),
      ...matchedReferences.map((ref) => ref.industries),
      ...matchedRequirements.map((req) => req.industries),
    ]),
    legalReferenceIds: matchedReferences.map((ref) => ref.id),
    requirementIds: matchedRequirements.map((req) => req.id),
  };
}

export function tenantIsAffected(
  tenantIndustry: string | null | undefined,
  affectedIndustries: string[]
): boolean {
  if (affectedIndustries.includes("all")) return true;
  const tenantIndustries = expandIndustry(tenantIndustry ?? "");
  if (tenantIndustries.length === 0) return false;
  const affected = unique(affectedIndustries.flatMap((industry) => expandIndustry(industry)));
  return tenantIndustries.some((industry) => affected.includes(industry));
}
