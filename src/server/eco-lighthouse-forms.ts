import { prisma } from "@/lib/db";
import { ECO_LIGHTHOUSE_FORMS } from "@/lib/eco-lighthouse-forms";

export interface EcoFormStatus {
  title: string;
  description: string;
  criterionIds: string[];
  formId: string | null;
  submitted: boolean;
}

export async function listEcoFormsForTenant(tenantId: string): Promise<EcoFormStatus[]> {
  const titles = ECO_LIGHTHOUSE_FORMS.map((form) => form.title);
  const templates = await prisma.formTemplate.findMany({
    where: { tenantId, title: { in: titles } },
    select: {
      id: true,
      title: true,
      submissions: {
        where: { status: { in: ["SUBMITTED", "APPROVED"] } },
        select: { id: true },
        take: 1,
      },
    },
  });
  const byTitle = new Map(templates.map((row) => [row.title, row]));

  return ECO_LIGHTHOUSE_FORMS.map((form) => {
    const stored = byTitle.get(form.title);
    return {
      title: form.title,
      description: form.description,
      criterionIds: form.criterionIds,
      formId: stored?.id ?? null,
      submitted: Boolean(stored && stored.submissions.length > 0),
    };
  });
}

/** Legger Miljøfyrtårn-skjemaene inn hos bedriften. Hopper over skjema som allerede finnes. */
export async function giveEcoFormsToTenant(tenantId: string, createdBy: string): Promise<number> {
  const existing = await prisma.formTemplate.findMany({
    where: { tenantId, title: { in: ECO_LIGHTHOUSE_FORMS.map((form) => form.title) } },
    select: { title: true },
  });
  const known = new Set(existing.map((row) => row.title));
  let created = 0;

  for (const form of ECO_LIGHTHOUSE_FORMS) {
    if (known.has(form.title)) continue;
    await prisma.formTemplate.create({
      data: {
        tenantId,
        title: form.title,
        description: form.description,
        category: form.category,
        isGlobal: false,
        allowTenantDeletion: false,
        requiresSignature: form.requiresSignature ?? true,
        createdBy,
        fields: {
          create: form.fields.map((field, index) => ({
            fieldType: field.fieldType,
            label: field.label,
            helpText: field.helpText ?? null,
            placeholder: field.placeholder ?? null,
            isRequired: field.isRequired ?? false,
            options: field.options ? JSON.stringify(field.options) : null,
            order: index,
          })),
        },
      },
    });
    created += 1;
  }

  return created;
}

export async function submittedEcoCriteria(tenantIds: string[]): Promise<Map<string, Set<string>>> {
  const result = new Map<string, Set<string>>();
  for (const tenantId of tenantIds) result.set(tenantId, new Set());
  if (tenantIds.length === 0) return result;

  const submissions = await prisma.formSubmission.findMany({
    where: {
      tenantId: { in: tenantIds },
      status: { in: ["SUBMITTED", "APPROVED"] },
      formTemplate: { title: { in: ECO_LIGHTHOUSE_FORMS.map((form) => form.title) } },
    },
    select: { tenantId: true, formTemplate: { select: { title: true } } },
  });

  for (const submission of submissions) {
    const form = ECO_LIGHTHOUSE_FORMS.find((entry) => entry.title === submission.formTemplate.title);
    const bucket = result.get(submission.tenantId);
    if (!form || !bucket) continue;
    for (const criterionId of form.criterionIds) bucket.add(criterionId);
  }
  return result;
}
