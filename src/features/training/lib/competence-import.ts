import { createHash } from "node:crypto";

import {
  COMPETENCE_DIRECTORY_EMAIL_DOMAIN,
  normalizePersonName,
} from "@/lib/competence-directory";

/**
 * AML § 3-2 og IK-HMS § 5 nr. 2: bedriften skal kunne vise kompetansen.
 * En liste uten dato og vedlegg er et register. Beviset legges på samme post senere.
 */
export const IMPORTED_COMPETENCE_NOTE =
  "Importert fra kvalifikasjonsliste. Dato og bevis er ikke oppgitt i filen.";

export const IMPORTED_COMPETENCE_PROVIDER = "Ikke oppgitt";

export const MAX_COMPETENCE_IMPORT_PEOPLE = 200;
export const MAX_COMPETENCE_IMPORT_ITEMS = 2000;

const CLASS_CODE = "[A-Za-z]\\d{1,2}";
const CLASS_CODE_LIST = new RegExp(`^(?:${CLASS_CODE}\\s*[-,/]\\s*)+${CLASS_CODE}$`);
const PREFIXED_CLASS_LIST = new RegExp(
  `^(.+?):\\s*((?:${CLASS_CODE}\\s*[,/]\\s*)+${CLASS_CODE})\\s*$`,
);

const NAME_HEADERS = new Set(["navn", "name", "ansatt", "person"]);
const QUALIFICATION_HEADERS = new Set([
  "kvalifikasjon",
  "kvalifikasjoner",
  "kompetanse",
  "kurs",
  "tittel",
  "sertifikat",
]);
const EMAIL_HEADERS = new Set(["e-post", "epost", "email", "e post"]);
const PROVIDER_HEADERS = new Set(["leverandor", "leverandør", "provider", "arrangor", "arrangør"]);
const COMPLETED_HEADERS = new Set(["fullfort", "fullført", "dato", "gjennomfort", "gjennomført"]);
const VALID_HEADERS = new Set(["gyldig til", "gyldigtil", "utloper", "utløper", "gyldig"]);

export type ParsedQualification = {
  title: string;
  courseKey: string;
  provider: string;
  completedAt: string | null;
  validUntil: string | null;
};

export type ParsedPerson = {
  name: string;
  email: string | null;
  qualifications: ParsedQualification[];
};

export type CompetenceParseResult = {
  format: "columns" | "rows";
  people: ParsedPerson[];
  errors: string[];
};

export type ImportMember = {
  userId: string;
  name: string | null;
  email: string;
  displayName: string | null;
};

export function slugifyCompetence(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function qualificationCourseKey(title: string): string {
  const slug = slugifyCompetence(title);
  if (slug.length >= 2) return slug.slice(0, 80);
  return "kurs";
}

export function competenceDirectoryEmail(tenantId: string, name: string): string {
  const slug = slugifyCompetence(name).slice(0, 40) || "ansatt";
  const hash = createHash("sha256")
    .update(`${tenantId}:${normalizePersonName(name)}`)
    .digest("hex")
    .slice(0, 8);
  return `${slug}.${hash}@${COMPETENCE_DIRECTORY_EMAIL_DOMAIN}`;
}

function qualificationTitle(raw: string): string {
  const text = raw.replace(/\s+/g, " ").trim();
  if (/^[A-Za-z]\d{1,2}$/.test(text)) {
    return `Klasse ${text.toUpperCase()}`;
  }
  return text;
}

/** Deler sammenslåtte klassekoder. «T1-T2-T4» og «Kransertifikater: G1, G4, G8». */
export function splitQualification(raw: string): string[] {
  const text = raw.replace(/\s+/g, " ").replace(/[.,;]+$/g, "").trim();
  if (!text) return [];

  const prefixed = text.match(PREFIXED_CLASS_LIST);
  if (prefixed) {
    const prefix = prefixed[1].trim();
    return prefixed[2].split(/\s*[,/]\s*/).map((code) => qualificationTitle(`${prefix} ${code.toUpperCase()}`));
  }

  if (CLASS_CODE_LIST.test(text)) {
    return text.split(/\s*[-,/]\s*/).map((code) => qualificationTitle(code));
  }

  return [qualificationTitle(text)];
}

function headerKey(value: string): string {
  return value.trim().toLocaleLowerCase("nb").replace(/\s+/g, " ");
}

function parseDateCell(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const dotted = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!dotted) return null;
  return `${dotted[3]}-${dotted[2].padStart(2, "0")}-${dotted[1].padStart(2, "0")}`;
}

function toQualification(
  title: string,
  provider: string | null,
  completedAt: string | null,
  validUntil: string | null,
): ParsedQualification {
  return {
    title: title.slice(0, 300),
    courseKey: qualificationCourseKey(title),
    provider: provider && provider.trim().length >= 2 ? provider.trim().slice(0, 200) : IMPORTED_COMPETENCE_PROVIDER,
    completedAt,
    validUntil,
  };
}

function addPerson(
  people: Map<string, ParsedPerson>,
  errors: string[],
  name: string,
  email: string | null,
  qualifications: ParsedQualification[],
) {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < 2) {
    errors.push(`Navnet «${trimmed || name}» er for kort`);
    return;
  }
  const key = normalizePersonName(trimmed);
  const existing = people.get(key);
  if (!existing) {
    people.set(key, { name: trimmed, email, qualifications });
    return;
  }
  if (email && existing.email && email !== existing.email) {
    errors.push(`${trimmed} står med to ulike e-postadresser`);
    return;
  }
  if (email && !existing.email) existing.email = email;
  const seen = new Set(existing.qualifications.map((item) => normalizePersonName(item.title)));
  for (const qualification of qualifications) {
    const titleKey = normalizePersonName(qualification.title);
    if (seen.has(titleKey)) continue;
    seen.add(titleKey);
    existing.qualifications.push(qualification);
  }
}

function parseColumnSheet(grid: string[][], headerIndex: number): CompetenceParseResult {
  const people = new Map<string, ParsedPerson>();
  const errors: string[] = [];
  const header = grid[headerIndex] ?? [];

  for (let column = 0; column < header.length; column += 1) {
    const name = (header[column] ?? "").trim();
    if (!name) continue;
    const titles: string[] = [];
    for (let rowIndex = headerIndex + 1; rowIndex < grid.length; rowIndex += 1) {
      const cell = (grid[rowIndex]?.[column] ?? "").trim();
      if (!cell) continue;
      titles.push(...splitQualification(cell));
    }
    const unique = new Set<string>();
    const qualifications: ParsedQualification[] = [];
    for (const title of titles) {
      const key = normalizePersonName(title);
      if (unique.has(key)) continue;
      unique.add(key);
      qualifications.push(toQualification(title, null, null, null));
    }
    if (qualifications.length === 0) continue;
    addPerson(people, errors, name, null, qualifications);
  }

  return { format: "columns", people: [...people.values()], errors };
}

function parseRowSheet(grid: string[][], headerIndex: number): CompetenceParseResult {
  const header = (grid[headerIndex] ?? []).map(headerKey);
  const nameColumn = header.findIndex((cell) => NAME_HEADERS.has(cell));
  const qualificationColumn = header.findIndex((cell) => QUALIFICATION_HEADERS.has(cell));
  const emailColumn = header.findIndex((cell) => EMAIL_HEADERS.has(cell));
  const providerColumn = header.findIndex((cell) => PROVIDER_HEADERS.has(headerKey(cell)));
  const completedColumn = header.findIndex((cell) => COMPLETED_HEADERS.has(cell));
  const validColumn = header.findIndex((cell) => VALID_HEADERS.has(cell));
  const people = new Map<string, ParsedPerson>();
  const errors: string[] = [];

  for (let rowIndex = headerIndex + 1; rowIndex < grid.length; rowIndex += 1) {
    const row = grid[rowIndex] ?? [];
    if (row.every((cell) => !cell.trim())) continue;
    const name = (row[nameColumn] ?? "").trim();
    const rawQualification = (row[qualificationColumn] ?? "").trim();
    if (!name && !rawQualification) continue;
    if (!name) {
      errors.push(`Rad ${rowIndex + 1} mangler navn`);
      continue;
    }
    if (!rawQualification) {
      errors.push(`Rad ${rowIndex + 1} (${name}) mangler kvalifikasjon`);
      continue;
    }

    const email = emailColumn >= 0 ? (row[emailColumn] ?? "").trim().toLowerCase() : "";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`Rad ${rowIndex + 1} (${name}) har ugyldig e-post`);
      continue;
    }
    const provider = providerColumn >= 0 ? (row[providerColumn] ?? "").trim() : "";
    const completedRaw = completedColumn >= 0 ? (row[completedColumn] ?? "").trim() : "";
    const validRaw = validColumn >= 0 ? (row[validColumn] ?? "").trim() : "";
    const completedAt = completedRaw ? parseDateCell(completedRaw) : null;
    const validUntil = validRaw ? parseDateCell(validRaw) : null;
    if (completedRaw && !completedAt) {
      errors.push(`Rad ${rowIndex + 1} (${name}) har en dato som ikke ble lest`);
    }
    if (validRaw && !validUntil) {
      errors.push(`Rad ${rowIndex + 1} (${name}) har en utløpsdato som ikke ble lest`);
    }

    const qualifications = splitQualification(rawQualification).map((title) =>
      toQualification(title, provider || null, completedAt, validUntil),
    );
    addPerson(people, errors, name, email || null, qualifications);
  }

  return { format: "rows", people: [...people.values()], errors };
}

export function parseCompetenceGrid(grid: string[][]): CompetenceParseResult {
  const headerIndex = grid.findIndex((row) => row.some((cell) => cell.trim().length > 0));
  if (headerIndex < 0) {
    return { format: "columns", people: [], errors: ["Filen er tom"] };
  }

  const header = (grid[headerIndex] ?? []).map(headerKey);
  const hasName = header.some((cell) => NAME_HEADERS.has(cell));
  const hasQualification = header.some((cell) => QUALIFICATION_HEADERS.has(cell));
  const parsed = hasName && hasQualification
    ? parseRowSheet(grid, headerIndex)
    : parseColumnSheet(grid, headerIndex);

  const itemCount = parsed.people.reduce((sum, person) => sum + person.qualifications.length, 0);
  if (parsed.people.length > MAX_COMPETENCE_IMPORT_PEOPLE) {
    parsed.errors.push(`Filen har mer enn ${MAX_COMPETENCE_IMPORT_PEOPLE} personer. Del den opp.`);
    parsed.people = [];
  } else if (itemCount > MAX_COMPETENCE_IMPORT_ITEMS) {
    parsed.errors.push(`Filen har mer enn ${MAX_COMPETENCE_IMPORT_ITEMS} kvalifikasjoner. Del den opp.`);
    parsed.people = [];
  } else if (parsed.people.length === 0 && parsed.errors.length === 0) {
    parsed.errors.push("Fant ingen kvalifikasjoner i filen");
  }

  return parsed;
}

export function resolveImportPerson(
  person: ParsedPerson,
  members: ImportMember[],
): { userId: string | null; error: string | null } {
  if (person.email) {
    const byEmail = members.filter((member) => member.email.toLowerCase() === person.email);
    if (byEmail.length === 1) return { userId: byEmail[0].userId, error: null };
  }

  const name = normalizePersonName(person.name);
  const byName = members.filter((member) => {
    return normalizePersonName(member.displayName) === name || normalizePersonName(member.name) === name;
  });
  if (byName.length > 1) {
    return { userId: null, error: `${person.name} matcher flere ansatte. Importeren hopper over personen.` };
  }
  if (byName.length === 1) return { userId: byName[0].userId, error: null };
  return { userId: null, error: null };
}
