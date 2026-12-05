/**
 * Avvik fra sjekkliste-skjema (malbibliotek / skjemabygger).
 * IK-HMS § 5 nr. 6–7: kartlegge feil og følge dem opp.
 * AML § 2-3: ansatte skal melde feil og mangler.
 */

export interface FormChecklistIncidentDraft {
  fieldId: string;
  label: string;
  answer: string;
  comment: string;
}

export function isFormDeviationAnswer(value: unknown): boolean {
  if (typeof value !== "string") return false;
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

export function resolveFormChecklistIncidents(input: {
  category: string;
  hasInspection: boolean;
  canCreateIncidents: boolean;
  fields: Array<{ id: string; label: string }>;
  values: Record<string, unknown>;
  requests: unknown;
}): { incidents: FormChecklistIncidentDraft[]; error: string | null } {
  if (input.category !== "CHECKLIST" || input.hasInspection) {
    return { incidents: [], error: null };
  }

  if (input.requests == null) {
    return { incidents: [], error: null };
  }
  if (!Array.isArray(input.requests)) {
    return { incidents: [], error: "Ugyldig format for avvik fra sjekklisten" };
  }

  const fields = new Map(input.fields.map((field) => [field.id, field.label]));
  const incidents: FormChecklistIncidentDraft[] = [];

  for (const request of input.requests) {
    if (!request || typeof request !== "object") {
      return { incidents: [], error: "Ugyldig format for avvik fra sjekklisten" };
    }
    const fieldId = "fieldId" in request && typeof request.fieldId === "string" ? request.fieldId : "";
    const label = fields.get(fieldId);
    if (!label) {
      return { incidents: [], error: "Avviket peker på et punkt som ikke finnes i skjemaet" };
    }
    const answer = input.values[fieldId];
    if (!isFormDeviationAnswer(answer)) {
      continue;
    }
    const comment =
      "comment" in request && typeof request.comment === "string" ? request.comment.trim() : "";
    if (!comment) {
      return {
        incidents: [],
        error: `Avvik på «${label}» må forklares, så mottakeren vet hva som er galt`,
      };
    }
    incidents.push({
      fieldId,
      label,
      answer: typeof answer === "string" ? answer : "",
      comment,
    });
  }

  if (incidents.length > 0 && !input.canCreateIncidents) {
    return { incidents: [], error: "Du kan ikke melde avvik" };
  }

  return { incidents, error: null };
}
