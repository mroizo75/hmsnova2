/**
 * Synlig dokumentnummer for styrende dokumenter.
 * ISO 9001:2015 pkt. 7.5.2: dokumentert informasjon skal identifiseres.
 * Nummeret følger dokumentet. Versjonsnummeret endres når innholdet byttes.
 */

const DOCUMENT_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9._/-]{0,39}$/;

export function documentNumberPrefix(kind: string): string {
  switch (kind) {
    case "PROCEDURE":
      return "PRO";
    case "POLICY":
      return "POL";
    case "PLAN":
      return "PLN";
    case "LAW":
      return "LOV";
    default:
      return "DOK";
  }
}

export function normalizeDocumentNumber(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.trim().toUpperCase().replace(/\s+/g, "-");
  if (!normalized) return null;
  if (!DOCUMENT_NUMBER_PATTERN.test(normalized)) {
    throw new Error(
      "Dokumentnummeret kan ha maks 40 tegn og bare inneholde bokstaver, tall, punktum, bindestrek og skråstrek",
    );
  }
  return normalized;
}

export function nextDocumentNumber(existing: readonly string[], prefix: string): string {
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;
  for (const value of existing) {
    const match = pattern.exec(value);
    if (!match) continue;
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed)) max = Math.max(max, parsed);
  }
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}
