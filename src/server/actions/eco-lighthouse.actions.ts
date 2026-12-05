"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { ZodError, z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPermissions } from "@/lib/permissions";
import { ECO_STATUSES, evidenceKindsFor, parseEvidenceKey } from "@/lib/eco-lighthouse-status";
import { evidenceBelongsToTenant } from "@/server/eco-lighthouse-data";

const updateSchema = z.object({
  id: z.string().cuid(),
  status: z.enum(ECO_STATUSES),
  comment: z.string().max(4000).optional(),
  dueDate: z.string().optional(),
  evidenceKey: z.string().max(220).optional(),
});

function formatActionError(error: unknown, fallback: string): string {
  if (error instanceof ZodError) return error.issues.map((issue) => issue.message).join(". ");
  if (error instanceof Error) return error.message;
  return fallback;
}

async function requireEnvironmentEditor() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.tenantId) {
    throw new Error("Ikke autentisert");
  }
  const membership = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId: session.user.id, tenantId: session.user.tenantId } },
    select: { role: true, extraRoles: true },
  });
  if (!membership) throw new Error("Ingen tilgang");
  const permissions = getPermissions(membership.role, membership.extraRoles);
  if (!permissions.canUpdateEnvironment) throw new Error("Du kan ikke oppdatere miljøstyringen");
  return { userId: session.user.id, tenantId: session.user.tenantId };
}

export async function updateEcoLighthouseItem(input: {
  id: string;
  status: string;
  comment?: string;
  dueDate?: string;
  evidenceKey?: string;
}) {
  try {
    const { userId, tenantId } = await requireEnvironmentEditor();
    const validated = updateSchema.parse(input);
    const item = await prisma.ecoLighthouseItem.findFirst({
      where: { id: validated.id, tenantId },
    });
    if (!item) return { success: false as const, error: "Punktet finnes ikke" };

    let evidenceKind: string | null = item.evidenceKind;
    let evidenceId: string | null = item.evidenceId;
    if (validated.evidenceKey !== undefined) {
      if (validated.evidenceKey.trim() === "") {
        evidenceKind = null;
        evidenceId = null;
      } else {
        const parsed = parseEvidenceKey(validated.evidenceKey);
        const allowed = evidenceKindsFor(item.criterionId);
        if (!parsed || !allowed.includes(parsed.kind)) {
          return { success: false as const, error: "Velg en registrering som hører til punktet" };
        }
        const owned = await evidenceBelongsToTenant(tenantId, parsed.kind, parsed.id);
        if (!owned) return { success: false as const, error: "Registreringen finnes ikke i denne bedriften" };
        evidenceKind = parsed.kind;
        evidenceId = parsed.id;
      }
    }

    let status = validated.status;
    if (status === "NOT_RELEVANT") {
      evidenceKind = null;
      evidenceId = null;
    } else if (evidenceId) {
      status = "DOCUMENTED";
    }

    let dueDate: Date | null = item.dueDate;
    if (validated.dueDate !== undefined) {
      if (validated.dueDate.trim() === "") {
        dueDate = null;
      } else {
        const parsed = new Date(validated.dueDate);
        if (Number.isNaN(parsed.getTime())) {
          return { success: false as const, error: "Ugyldig frist" };
        }
        dueDate = parsed;
      }
    }

    await prisma.ecoLighthouseItem.update({
      where: { id: item.id },
      data: {
        status,
        comment: validated.comment?.trim() ? validated.comment.trim() : null,
        dueDate,
        evidenceKind,
        evidenceId,
        ownerId: userId,
      },
    });

    revalidatePath("/dashboard/environment/miljofyrtarn");
    revalidatePath("/konsern");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: formatActionError(error, "Kunne ikke lagre punktet") };
  }
}
