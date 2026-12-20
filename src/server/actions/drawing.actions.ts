"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { generateFileKey, getStorage } from "@/lib/storage";
import { validateFileSize, validateImageFile, validatePdfFile } from "@/lib/file-validation";
import { getAuthContext } from "@/lib/server-authorization";
import { createDrawingPreviews } from "@/features/drawings/lib/drawing-preview";
import { normalizePoint } from "@/features/drawings/lib/drawing-coordinates";

const MAX_DRAWING_MB = 50;

function clean(value: FormDataEntryValue | null, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function requireProjectAccess(projectId: string) {
  const auth = await getAuthContext();
  if (!auth) return { error: "Ikke innlogget" as const };
  const project = await prisma.project.findFirst({
    where: { id: projectId, tenantId: auth.tenantId },
    select: { id: true },
  });
  if (!project) return { error: "Prosjektet finnes ikke" as const };
  return { auth, project };
}

export async function uploadProjectDrawing(formData: FormData) {
  try {
    const projectId = clean(formData.get("projectId"), 40);
    const access = await requireProjectAccess(projectId);
    if ("error" in access) return { success: false as const, error: access.error };

    const drawingNumber = clean(formData.get("drawingNumber"), 40);
    const title = clean(formData.get("title"), 120);
    const discipline = clean(formData.get("discipline"), 80);
    const revision = clean(formData.get("revision"), 20) || "A";
    const revisionDateRaw = clean(formData.get("revisionDate"), 20);
    const file = formData.get("file");
    if (!drawingNumber || !title) {
      return { success: false as const, error: "Tegningen trenger nummer og navn" };
    }
    if (!(file instanceof File)) {
      return { success: false as const, error: "Velg en PDF eller et bilde" };
    }
    const size = validateFileSize(file.size, MAX_DRAWING_MB);
    if (!size.isValid) return { success: false as const, error: size.error ?? "Filen er for stor" };

    const buffer = Buffer.from(await file.arrayBuffer());
    const image = await validateImageFile(buffer);
    const pdf = image.isValid ? null : await validatePdfFile(buffer);
    if (!image.isValid && !pdf?.isValid) {
      return { success: false as const, error: "Bare PDF, JPEG, PNG, WebP eller GIF kan lastes opp" };
    }
    const mimeType = image.detectedType ?? pdf?.detectedType ?? "application/octet-stream";

    const existing = await prisma.projectDrawing.findFirst({
      where: { projectId, drawingNumber, tenantId: access.auth.tenantId },
      select: { id: true },
    });
    if (existing) {
      return { success: false as const, error: "Tegningsnummeret finnes allerede på prosjektet" };
    }

    const fileKey = generateFileKey(
      access.auth.tenantId,
      `projects/${projectId}/drawings`,
      file.name || "tegning",
    );
    await getStorage().upload(fileKey, buffer);
    const previews = await createDrawingPreviews({
      tenantId: access.auth.tenantId,
      projectId,
      fileKey,
      mimeType,
      buffer,
    });

    const drawing = await prisma.$transaction(async (tx) => {
      const created = await tx.projectDrawing.create({
        data: {
          tenantId: access.auth.tenantId,
          projectId,
          drawingNumber,
          title,
          discipline: discipline || null,
          createdById: access.auth.userId,
        },
      });
      const createdRevision = await tx.projectDrawingRevision.create({
        data: {
          drawingId: created.id,
          tenantId: access.auth.tenantId,
          revision,
          revisionDate: revisionDateRaw ? new Date(revisionDateRaw) : new Date(),
          fileKey,
          mimeType,
          previewKeys: previews.previewKeys,
          pageCount: previews.pageCount,
          uploadedById: access.auth.userId,
        },
      });
      return tx.projectDrawing.update({
        where: { id: created.id },
        data: { currentRevisionId: createdRevision.id },
      });
    });

    revalidatePath(`/dashboard/projects/${projectId}`);
    return { success: true as const, drawingId: drawing.id };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke laste opp tegningen";
    return { success: false as const, error: message };
  }
}

export async function uploadDrawingRevision(formData: FormData) {
  try {
    const projectId = clean(formData.get("projectId"), 40);
    const drawingId = clean(formData.get("drawingId"), 40);
    const access = await requireProjectAccess(projectId);
    if ("error" in access) return { success: false as const, error: access.error };

    const drawing = await prisma.projectDrawing.findFirst({
      where: { id: drawingId, projectId, tenantId: access.auth.tenantId },
      select: { id: true },
    });
    if (!drawing) return { success: false as const, error: "Tegningen finnes ikke" };

    const revision = clean(formData.get("revision"), 20);
    const revisionDateRaw = clean(formData.get("revisionDate"), 20);
    const file = formData.get("file");
    if (!revision) return { success: false as const, error: "Ny revisjon må ha revisjonsnummer" };
    if (!(file instanceof File)) return { success: false as const, error: "Velg en PDF eller et bilde" };

    const duplicate = await prisma.projectDrawingRevision.findFirst({
      where: { drawingId, revision },
      select: { id: true },
    });
    if (duplicate) {
      return { success: false as const, error: "Revisjonen finnes allerede. Tidligere revisjoner overskrives ikke." };
    }

    const size = validateFileSize(file.size, MAX_DRAWING_MB);
    if (!size.isValid) return { success: false as const, error: size.error ?? "Filen er for stor" };
    const buffer = Buffer.from(await file.arrayBuffer());
    const image = await validateImageFile(buffer);
    const pdf = image.isValid ? null : await validatePdfFile(buffer);
    if (!image.isValid && !pdf?.isValid) {
      return { success: false as const, error: "Bare PDF eller bilde kan lastes opp" };
    }
    const mimeType = image.detectedType ?? pdf?.detectedType ?? "application/octet-stream";
    const fileKey = generateFileKey(
      access.auth.tenantId,
      `projects/${projectId}/drawings`,
      file.name || "tegning",
    );
    await getStorage().upload(fileKey, buffer);
    const previews = await createDrawingPreviews({
      tenantId: access.auth.tenantId,
      projectId,
      fileKey,
      mimeType,
      buffer,
    });

    const createdRevision = await prisma.projectDrawingRevision.create({
      data: {
        drawingId,
        tenantId: access.auth.tenantId,
        revision,
        revisionDate: revisionDateRaw ? new Date(revisionDateRaw) : new Date(),
        fileKey,
        mimeType,
        previewKeys: previews.previewKeys,
        pageCount: previews.pageCount,
        uploadedById: access.auth.userId,
      },
    });
    await prisma.projectDrawing.update({
      where: { id: drawingId },
      data: { currentRevisionId: createdRevision.id },
    });

    revalidatePath(`/dashboard/projects/${projectId}`);
    revalidatePath(`/dashboard/projects/${projectId}/drawings/${drawingId}`);
    return { success: true as const, revisionId: createdRevision.id };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke laste opp revisjonen";
    return { success: false as const, error: message };
  }
}

export async function saveRiskDrawingPin(input: {
  riskId: string;
  revisionId: string;
  pageNumber: number;
  x: number;
  y: number;
}) {
  try {
    const auth = await getAuthContext();
    if (!auth) return { success: false as const, error: "Ikke innlogget" };
    if (!auth.permissions.canCreateRisks) {
      return { success: false as const, error: "Du kan ikke merke risikopunkt" };
    }
    const point = normalizePoint(input.x, input.y);
    const risk = await prisma.risk.findFirst({
      where: { id: input.riskId, tenantId: auth.tenantId },
      select: { id: true, riskAssessment: { select: { projectId: true } } },
    });
    if (!risk?.riskAssessment?.projectId) {
      return { success: false as const, error: "Risikoen er ikke knyttet til et prosjekt" };
    }
    const revision = await prisma.projectDrawingRevision.findFirst({
      where: {
        id: input.revisionId,
        tenantId: auth.tenantId,
        drawing: { projectId: risk.riskAssessment.projectId },
      },
      select: { id: true, pageCount: true },
    });
    if (!revision) return { success: false as const, error: "Tegningen finnes ikke på prosjektet" };

    const pageNumber = Math.min(Math.max(1, input.pageNumber || 1), revision.pageCount);
    const existing = await prisma.drawingPin.findFirst({
      where: { tenantId: auth.tenantId, sourceType: "RISK", sourceId: risk.id },
      select: { id: true },
    });
    if (existing) {
      await prisma.drawingPin.update({
        where: { id: existing.id },
        data: { revisionId: revision.id, pageNumber, x: point.x, y: point.y },
      });
    } else {
      await prisma.drawingPin.create({
        data: {
          tenantId: auth.tenantId,
          revisionId: revision.id,
          pageNumber,
          x: point.x,
          y: point.y,
          sourceType: "RISK",
          sourceId: risk.id,
        },
      });
    }
    revalidatePath(`/dashboard/projects/${risk.riskAssessment.projectId}`);
    return { success: true as const };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke lagre markeringen";
    return { success: false as const, error: message };
  }
}
