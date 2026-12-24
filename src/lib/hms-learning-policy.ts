/**
 * GDPR-sikker læring fra HMS-data.
 *
 * Tre lag, ingen modelltrening på kundecaser:
 * 1. Tenant-hukommelse: kun egen virksomhets strukturerte historikk, samme HMS-formål.
 * 2. Bransjemønstre: strukturerte felt, k-anonymitet, manuell godkjenning før RAG.
 * 3. Kuratert kunnskap: lov, maler og offentlige kilder.
 *
 * HMS Nova er databehandler for kundens HMS-drift (GDPR art. 28).
 * Når HMS Nova lager bransjemønstre til eget produktformål, er HMS Nova
 * behandlingsansvarlig for den behandlingen (art. 28 nr. 10).
 * Selve anonymiseringen er behandling av personopplysninger og krever grunnlag.
 * Reelt anonymiserte aggregater er ikke personopplysninger (fortale 26).
 *
 * DPIA (art. 35) og oppdatert DBA skal være på plass før lag 2 brukes i drift.
 * Varslingssaker (AML kap. 2 A) og helse-/skadefritekst (art. 9) inngår aldri
 * i kryss-tenant uttrekk. OpenAI brukes bare til inferens, ikke trening.
 */

export const K_ANONYMITY_TENANTS = 5;
export const MIN_PATTERN_EVENTS = 8;
export const MAX_TENANT_MEMORY_ITEMS = 12;

export const FORBIDDEN_CROSS_TENANT_FIELDS = [
  "title",
  "description",
  "injuryDescription",
  "witnessName",
  "involvedPersons",
  "patientReference",
  "location",
  "workLocation",
  "participants",
  "createdByName",
  "responsibleName",
  "signedByNames",
  "effectivenessNote",
  "environmentalDescription",
] as const;

export const LEARNING_FENCE = `Læringsregler:
- Bruk bare denne virksomhetens historikk og godkjente, anonymiserte bransjemønstre.
- Ikke gjengi, parafraser eller hent saker, navn eller tiltakstekst fra andre virksomheter.
- Ikke påstå at et tiltak er dokumentert effektivt uten at konteksten sier det.
- Forslaget er et utkast. En person skal alltid vurdere og godkjenne.`;

const SAFE_TOKEN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

export function sanitizePatternToken(value: string | null | undefined): string | null {
  if (!value) return null;
  const token = value.trim().toLowerCase();
  if (!SAFE_TOKEN.test(token)) return null;
  return token;
}

export function parseSubcategoryKeys(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => sanitizePatternToken(item))
      .filter((item): item is string => Boolean(item));
  } catch {
    return [];
  }
}

export function isHealthSensitiveIncident(input: {
  type: string;
  injuryDescription?: string | null;
  patientReference?: string | null;
}): boolean {
  if (input.type === "YRKESSYKDOM") return true;
  if (input.injuryDescription?.trim()) return true;
  if (input.patientReference?.trim()) return true;
  return false;
}
