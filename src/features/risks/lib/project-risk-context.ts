export const PROJECT_WORK_TYPES = [
  "Enebolig / småhus",
  "Leilighetsbygg",
  "Rehabilitering",
  "Næringsbygg",
  "Anlegg",
] as const;

export interface ProjectRiskContextInput {
  name: string;
  code?: string | null;
  location?: string | null;
  clientName?: string | null;
  description?: string | null;
  workType: string;
  shaMeasures?: string | null;
}

export function suggestWorkType(name: string, description?: string | null): string {
  const text = `${name} ${description ?? ""}`.toLowerCase();
  if (text.includes("leilig")) return "Leilighetsbygg";
  if (text.includes("rehab") || text.includes("ombygg")) return "Rehabilitering";
  if (text.includes("anlegg") || text.includes("vei") || text.includes("grunnarbeid")) return "Anlegg";
  if (text.includes("næring") || text.includes("kontorbygg") || text.includes("lagerbygg")) return "Næringsbygg";
  if (text.includes("enebolig") || text.includes("småhus") || text.includes("bolig")) return "Enebolig / småhus";
  return "";
}

/** Tekst til AI-en. SHA-planen er kontekst, ikke en kopi av byggherrens plan. */
export function buildProjectRiskPrompt(input: ProjectRiskContextInput): string {
  const lines = [
    `Prosjekt: ${input.name.trim()}`,
    input.code?.trim() ? `Kode: ${input.code.trim()}` : "",
    input.location?.trim() ? `Arbeidssted: ${input.location.trim()}` : "",
    input.clientName?.trim() ? `Oppdragsgiver: ${input.clientName.trim()}` : "",
    `Type arbeid: ${input.workType.trim()}`,
    input.description?.trim() ? `Beskrivelse av jobben: ${input.description.trim()}` : "",
    input.shaMeasures?.trim()
      ? `Byggherrens SHA-tiltak som kontekst, ikke som ferdig risikovurdering: ${input.shaMeasures.trim()}`
      : "",
  ];
  return lines.filter(Boolean).join("\n");
}

export function readShaMeasureText(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim().slice(0, 1500);
  try {
    return JSON.stringify(value).slice(0, 1500);
  } catch {
    return "";
  }
}
