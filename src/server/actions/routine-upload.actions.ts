"use server";

import { revalidatePath } from "next/cache";
import { RoutineDocumentKind, RoutineStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getStorage, generateFileKey } from "@/lib/storage";
import { requirePermission, getAuthContext } from "@/lib/server-authorization";
import { generateChangeNumber } from "@/lib/change-number";
import {
  emptyRoutineContent,
  withRoutineAttachments,
  withRoutineFigures,
} from "@/lib/routine-content-model";
import {
  isRoutineImageMime,
  routineMediaPublicUrl,
  validateRoutineDocumentFile,
} from "@/lib/routine-media-upload";

function sanitizeTitle(raw: string | null | undefined): string {
  const t = (raw ?? "").trim();
  if (!t) {
    throw new Error("Tittel er påkrevd");
  }
  if (t.length > 200) {
    throw new Error("Tittel er for lang (maks 200 tegn)");
  }
  return t;
}

function sanitizeOptionalText(raw: string | null | undefined, max: number): string | null {
  const t = (raw ?? "").trim();
  if (!t) return null;
  if (t.length > max) {
    throw new Error(`Tekst er for lang (maks ${max} tegn)`);
  }
  return t;
}

async function createDigitalRoutineFromUpload(params: {
  tenantId: string;
  userId: string;
  title: string;
  description: string | null;
  documentType: string;
  file: File;
}) {
  const documentKind =
    params.documentType === "INSTRUKS" ? RoutineDocumentKind.PROSEDYRE : RoutineDocumentKind.RUTINE;
  const mime = params.file.type || "application/octet-stream";
  const storage = getStorage();
  const fileKey = generateFileKey(params.tenantId, "routines/uploads", params.file.name);
  await storage.upload(fileKey, params.file);
  const src = routineMediaPublicUrl(fileKey);

  let content = emptyRoutineContent();
  if (isRoutineImageMime(mime)) {
    content = withRoutineFigures(content, [
      {
        src,
        alt: params.title,
        caption: params.description ?? "",
      },
    ]);
  } else {
    content = withRoutineAttachments(content, [
      {
        src,
        name: params.file.name,
        mime,
      },
    ]);
  }

  const routine = await prisma.routine.create({
    data: {
      tenantId: params.tenantId,
      title: params.title,
      description: params.description,
      documentKind,
      content,
      status: RoutineStatus.DRAFT,
      createdBy: params.userId,
    },
  });

  const changeNumber = await generateChangeNumber(params.tenantId);
  await prisma.routineVersion.create({
    data: {
      routineId: routine.id,
      versionNumber: 1,
      changeNumber,
      changeSummary: "Rutine opprettet fra opplastet fil",
      content,
      changedById: params.userId,
    },
  });

  return routine;
}

export async function listRoutineUploadedDocumentsForDashboard() {
  try {
    const context = await requirePermission("canReadDocuments");
    const rows = await prisma.routineUploadedDocument.findMany({
      where: { tenantId: context.tenantId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        createdBy: { select: { name: true, email: true } },
      },
    });
    return { success: true as const, data: rows };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke hente opplastede rutiner";
    return { success: false as const, error: message };
  }
}

export async function listRoutineUploadedDocumentsForEmployee() {
  try {
    const context = await getAuthContext();
    if (!context) {
      return { success: false as const, error: "Ikke innlogget" };
    }
    if (!context.permissions.canReadDocuments) {
      return { success: false as const, error: "Ingen tilgang" };
    }
    const rows = await prisma.routineUploadedDocument.findMany({
      where: { tenantId: context.tenantId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        description: true,
        documentType: true,
        fileKey: true,
        mime: true,
        originalFileName: true,
        createdAt: true,
      },
    });
    return { success: true as const, data: rows };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke hente opplastede rutiner";
    return { success: false as const, error: message };
  }
}

export async function createRoutineUploadedDocument(formData: FormData) {
  try {
    const context = await requirePermission("canCreateRoutines");
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { success: false as const, error: { code: "MISSING_FILE", message: "Velg en fil." } };
    }
    const valErr = validateRoutineDocumentFile(file);
    if (valErr) {
      return { success: false as const, error: valErr };
    }
    const title = sanitizeTitle(String(formData.get("title") ?? ""));
    const description = sanitizeOptionalText(String(formData.get("description") ?? ""), 4000);
    const rawType = String(formData.get("documentType") ?? "RUTINE").trim();
    const documentType = rawType === "INSTRUKS" ? "INSTRUKS" : "RUTINE";

    const routine = await createDigitalRoutineFromUpload({
      tenantId: context.tenantId,
      userId: context.userId,
      title,
      description,
      documentType,
      file,
    });

    revalidatePath("/dashboard/rutiner");
    revalidatePath("/ansatt/rutiner");
    return { success: true as const, data: { routineId: routine.id } };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke lagre dokumentet";
    return { success: false as const, error: { code: "CREATE_FAILED", message } };
  }
}

export async function convertRoutineUploadedDocument(id: string) {
  try {
    const context = await requirePermission("canCreateRoutines");
    const row = await prisma.routineUploadedDocument.findFirst({
      where: { id, tenantId: context.tenantId },
    });
    if (!row) {
      return { success: false as const, error: { code: "NOT_FOUND", message: "Fant ikke dokumentet." } };
    }

    const documentKind =
      row.documentType === "INSTRUKS" ? RoutineDocumentKind.PROSEDYRE : RoutineDocumentKind.RUTINE;
    const src = routineMediaPublicUrl(row.fileKey);
    let content = emptyRoutineContent();
    if (isRoutineImageMime(row.mime)) {
      content = withRoutineFigures(content, [
        { src, alt: row.title, caption: row.description ?? "" },
      ]);
    } else {
      content = withRoutineAttachments(content, [
        { src, name: row.originalFileName, mime: row.mime },
      ]);
    }

    const routine = await prisma.routine.create({
      data: {
        tenantId: context.tenantId,
        title: row.title,
        description: row.description,
        documentKind,
        content,
        status: RoutineStatus.DRAFT,
        createdBy: context.userId,
      },
    });

    const changeNumber = await generateChangeNumber(context.tenantId);
    await prisma.routineVersion.create({
      data: {
        routineId: routine.id,
        versionNumber: 1,
        changeNumber,
        changeSummary: "Rutine opprettet fra tidligere opplastet dokument",
        content,
        changedById: context.userId,
      },
    });

    await prisma.routineUploadedDocument.delete({ where: { id: row.id } });

    revalidatePath("/dashboard/rutiner");
    revalidatePath("/ansatt/rutiner");
    return { success: true as const, data: { routineId: routine.id } };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke gjøre om dokumentet";
    return { success: false as const, error: { code: "CONVERT_FAILED", message } };
  }
}

export async function deleteRoutineUploadedDocument(id: string) {
  try {
    const context = await requirePermission("canReadRoutines");
    const row = await prisma.routineUploadedDocument.findFirst({
      where: { id, tenantId: context.tenantId },
    });
    if (!row) {
      return { success: false as const, error: { code: "NOT_FOUND", message: "Fant ikke dokumentet." } };
    }
    const mayDelete =
      context.permissions.canManageRoutines ||
      (context.permissions.canCreateRoutines && row.createdById === context.userId);
    if (!mayDelete) {
      return {
        success: false as const,
        error: { code: "FORBIDDEN", message: "Du har ikke tilgang til å slette dette dokumentet." },
      };
    }
    await prisma.routineUploadedDocument.delete({ where: { id: row.id } });
    try {
      const storage = getStorage();
      await storage.delete(row.fileKey);
    } catch {
      // Filen kan allerede være borte.
    }
    revalidatePath("/dashboard/rutiner");
    revalidatePath("/ansatt/rutiner");
    return { success: true as const };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke slette";
    return { success: false as const, error: { code: "DELETE_FAILED", message } };
  }
}
