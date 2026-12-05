/** Svar som betyr avvik på et skjemapunkt (OK / Ikke OK / Avvik). */
export function isFormDeviationAnswer(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.includes("ikke ok") ||
    normalized === "ikke_ok" ||
    normalized === "not ok" ||
    normalized === "not_ok" ||
    normalized === "nei" ||
    normalized === "no" ||
    normalized === "avvik" ||
    normalized === "fail" ||
    normalized === "failed" ||
    normalized === "non-compliant" ||
    normalized === "non_compliant"
  );
}

export function formCategoryCanReportDeviation(category: string): boolean {
  return category === "CHECKLIST" || category === "INSPECTION";
}

export function readFieldOptions(options: string | null | undefined): string[] | null {
  if (!options) return null;
  try {
    const parsed = JSON.parse(options) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return null;
  }
}

function isChecklistDeviationOption(option: string): boolean {
  const normalized = option.trim().toLowerCase();
  return (
    normalized.includes("ikke ok") ||
    normalized === "not ok" ||
    normalized === "not_ok" ||
    normalized === "avvik" ||
    normalized === "fail" ||
    normalized === "failed"
  );
}

export function formCanReportDeviation(input: {
  category: string;
  fields: Array<{ options?: string[] | null }>;
}): boolean {
  if (formCategoryCanReportDeviation(input.category)) return true;
  return input.fields.some((field) =>
    (field.options ?? []).some((option) => isChecklistDeviationOption(option)),
  );
}

export interface FormDeviationReportItem {
  fieldId: string;
  label: string;
  answer: string;
  comment: string;
}

export function collectChecklistDeviationReports(input: {
  allowReports: boolean;
  fields: Array<{ id: string; label: string }>;
  values: Record<string, unknown>;
  reports: unknown;
}): { items: FormDeviationReportItem[] } | { error: string } {
  if (input.reports == null) return { items: [] };
  if (!Array.isArray(input.reports)) {
    return { error: "Ugyldig format for avviksmelding" };
  }
  if (input.reports.length === 0) return { items: [] };
  if (!input.allowReports) {
    return { error: "Dette skjemaet kan ikke melde avvik fra utfyllingen" };
  }

  const fields = new Map(input.fields.map((field) => [field.id, field]));
  const seen = new Set<string>();
  const items: FormDeviationReportItem[] = [];

  for (const report of input.reports) {
    if (!report || typeof report !== "object") {
      return { error: "Ugyldig format for avviksmelding" };
    }
    const fieldId = "fieldId" in report && typeof report.fieldId === "string" ? report.fieldId : "";
    const comment = "comment" in report && typeof report.comment === "string" ? report.comment.trim() : "";
    const field = fields.get(fieldId);
    if (!field || seen.has(fieldId)) {
      return { error: "Avviksmeldingen peker på et ukjent punkt" };
    }
    seen.add(fieldId);
    const rawAnswer = input.values[fieldId];
    const answer = typeof rawAnswer === "string" ? rawAnswer : "";
    if (!isFormDeviationAnswer(answer)) {
      return { error: "Avvik kan bare meldes på punkter som er markert som avvik" };
    }
    if (!comment) {
      return { error: `Beskriv avviket på «${field.label}» før du melder det` };
    }
    items.push({
      fieldId,
      label: field.label,
      answer,
      comment: comment.slice(0, 4000),
    });
  }

  return { items };
}
