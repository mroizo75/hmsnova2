import { prisma } from "@/lib/db";

export async function loadWellbeingFill(input: {
  formId: string;
  tenantId: string;
  userId: string;
  roundId?: string;
}) {
  const formTemplate = await prisma.formTemplate.findFirst({
    where: {
      id: input.formId,
      category: "WELLBEING",
      OR: [{ tenantId: input.tenantId }, { isGlobal: true }],
    },
    include: {
      fields: {
        orderBy: { order: "asc" },
      },
    },
  });

  if (!formTemplate) return { status: "missing" as const };

  const activeRounds = await prisma.wellbeingRound.findMany({
    where: { tenantId: input.tenantId, formTemplateId: input.formId, status: "ACTIVE" },
    select: { id: true },
  });
  const recipientRows = activeRounds.length
    ? await prisma.wellbeingRoundRecipient.findMany({
        where: {
          userId: input.userId,
          roundId: { in: activeRounds.map((round) => round.id) },
        },
        select: { roundId: true, status: true },
      })
    : [];
  const recipient = input.roundId
    ? recipientRows.find((row) => row.roundId === input.roundId)
    : recipientRows.find((row) => row.status === "PENDING") ?? recipientRows[0];

  if (activeRounds.length > 0 && !recipient) {
    return { status: "not-recipient" as const };
  }

  if (recipient?.status === "ANSWERED") {
    return { status: "answered" as const };
  }

  return {
    status: "ready" as const,
    roundId: recipient?.roundId,
    form: {
      id: formTemplate.id,
      title: formTemplate.title,
      description: formTemplate.description ?? undefined,
      requiresSignature: formTemplate.requiresSignature,
      requiresApproval: formTemplate.requiresApproval,
      isAnonymous: true,
      fields: formTemplate.fields.map((field) => ({
        id: field.id,
        type: field.fieldType,
        label: field.label,
        placeholder: field.placeholder ?? undefined,
        helpText: field.helpText ?? undefined,
        illustrationUrl: field.illustrationUrl ?? undefined,
        isRequired: field.isRequired,
        options: field.options ? JSON.parse(field.options as string) : undefined,
      })),
    },
  };
}
