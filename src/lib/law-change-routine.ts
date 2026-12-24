/**
 * Kobler en publisert regelverksendring mot bedriftens rutiner.
 *
 * Hjemmel:
 *   IK-HMS § 5 nr. 1: internkontrollen skal tilpasses virksomheten
 *   IK-HMS § 5 nr. 7: internkontrollen skal dokumenteres og holdes oppdatert
 */

export type LawChangeRoutineInput = {
  title: string;
  legalReference: string | null;
  category: string | null;
};

export type LawChangeRoutineContext = {
  keywords: string[];
  references: Array<{ title: string; paragraphRef: string | null }>;
  requirements: Array<{
    title: string;
    legalBasis: string;
    routineCategory: string | null;
  }>;
};

const KEYWORD_NEEDLES: Record<string, string[]> = {
  arbeidsmiljø: ["arbeidsmiljø", "aml"],
  internkontroll: ["internkontroll", "ik-hms", "ik hms"],
  verneombud: ["verneombud"],
  varsling: ["varsling"],
  arbeidstid: ["arbeidstid"],
  yrkesskade: ["yrkesskade", "ulykke"],
  brannforebygg: ["brann"],
  rømning: ["rømning", "evakuer"],
  kjemikalie: ["kjemikal"],
  stoffkartotek: ["stoffkartotek", "sikkerhetsdatablad"],
  eksponering: ["eksponering"],
  byggherre: ["byggherre"],
  "hms-kort": ["hms-kort", "hms kort"],
  "sha-plan": ["sha"],
  næringsmiddel: ["næringsmiddel", "mattrygg", "haccp"],
  mattrygghet: ["mattrygg", "haccp", "næringsmiddel"],
  haccp: ["haccp", "mattrygg"],
  skjenk: ["skjenk", "alkohol"],
  alkohollov: ["alkohol", "skjenk"],
  helsepersonell: ["helsepersonell", "pasient"],
  smittevern: ["smitte"],
  fse: ["fse", "elektrisk"],
  "elektriske anlegg": ["elektrisk"],
  sterkstrøm: ["elektrisk", "sterkstrøm"],
  verkstedforskrift: ["verksted"],
  minstelønn: ["lønn", "tariff"],
  maskinforordning: ["maskin"],
  maskindirektiv: ["maskin"],
  "farlig stoff": ["farlig stoff", "atex", "brann"],
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/§/g, " ").replace(/\s+/g, " ").trim();
}

function haystackFor(routine: LawChangeRoutineInput): string {
  return normalize(`${routine.title} ${routine.legalReference ?? ""} ${routine.category ?? ""}`);
}

function containsNeedle(haystack: string, needle: string): boolean {
  const normalized = normalize(needle);
  return normalized.length >= 3 && haystack.includes(normalized);
}

export function routineIsAffectedByLawChange(
  routine: LawChangeRoutineInput,
  context: LawChangeRoutineContext,
): boolean {
  const haystack = haystackFor(routine);
  if (!haystack) return false;

  for (const reference of context.references) {
    if (containsNeedle(haystack, reference.title)) return true;
    if (reference.paragraphRef && containsNeedle(haystack, reference.paragraphRef)) return true;
    for (const part of reference.title.split(/[–—:]/)) {
      if (part.trim().length >= 8 && containsNeedle(haystack, part)) return true;
    }
  }

  for (const requirement of context.requirements) {
    if (
      requirement.routineCategory &&
      routine.category &&
      normalize(requirement.routineCategory) === normalize(routine.category)
    ) {
      return true;
    }
    if (containsNeedle(haystack, requirement.legalBasis) || containsNeedle(haystack, requirement.title)) {
      return true;
    }
  }

  for (const keyword of context.keywords) {
    const needles = KEYWORD_NEEDLES[keyword] ?? [keyword];
    if (needles.some((needle) => containsNeedle(haystack, needle))) return true;
  }

  return false;
}
