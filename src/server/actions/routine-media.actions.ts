"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getStorage, generateFileKey } from "@/lib/storage";
import { requirePermission } from "@/lib/server-authorization";
import {
  routineFigures,
  withRoutineFigures,
  type RoutineFigure,
} from "@/lib/routine-content-model";
import {
  routineMediaPublicUrl,
  validateRoutineImageFile,
} from "@/lib/routine-media-upload";

function revalidateRoutine(routineId: string) {
  revalidatePath(`/dashboard/rutiner/${routineId}`);
  revalidatePath(`/dashboard/rutiner/${routineId}/edit`);
  revalidatePath("/dashboard/rutiner");
  revalidatePath("/ansatt/rutiner");
  revalidatePath(`/ansatt/rutiner/${routineId}`);
}

export async function uploadRoutineFigure(routineId: string, formData: FormData) {
  try {
    const context = await requirePermission("canCreateDocuments");
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { success: false as const, error: { code: "MISSING_FILE", message: "Velg et bilde." } };
    }
    const valErr = validateRoutineImageFile(file);
    if (valErr) {
      return { success: false as const, error: valErr };
    }

    const routine = await prisma.routine.findFirst({
      where: { id: routineId, tenantId: context.tenantId },
      select: { id: true, content: true, isLockedByGroup: true },
    });
    if (!routine) {
      return { success: false as const, error: { code: "NOT_FOUND", message: "Fant ikke rutinen." } };
    }
    if (routine.isLockedByGroup) {
      return {
        success: false as const,
        error: { code: "LOCKED", message: "Denne rutinen er styrt av konsernet og kan ikke redigeres lokalt." },
      };
    }

    const caption = String(formData.get("caption") ?? "").trim();
    const alt = String(formData.get("alt") ?? "").trim() || caption || file.name;
    const storage = getStorage();
    const fileKey = generateFileKey(context.tenantId, `routines/${routine.id}/figures`, file.name);
    await storage.upload(fileKey, file);

    const figures = [
      ...routineFigures(routine.content),
      { src: routineMediaPublicUrl(fileKey), alt, caption },
    ];

    await prisma.routine.update({
      where: { id: routine.id },
      data: { content: withRoutineFigures(routine.content, figures), updatedBy: context.userId },
    });

    revalidateRoutine(routine.id);
    return { success: true as const, data: figures };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke lagre bildet";
    return { success: false as const, error: { code: "UPLOAD_FAILED", message } };
  }
}

export async function updateRoutineFigure(
  routineId: string,
  src: string,
  input: { alt: string; caption: string },
) {
  try {
    const context = await requirePermission("canCreateDocuments");
    const routine = await prisma.routine.findFirst({
      where: { id: routineId, tenantId: context.tenantId },
      select: { id: true, content: true, isLockedByGroup: true },
    });
    if (!routine) {
      return { success: false as const, error: { code: "NOT_FOUND", message: "Fant ikke rutinen." } };
    }
    if (routine.isLockedByGroup) {
      return {
        success: false as const,
        error: { code: "LOCKED", message: "Denne rutinen er styrt av konsernet og kan ikke redigeres lokalt." },
      };
    }

    const figures = routineFigures(routine.content).map((figure) =>
      figure.src === src
        ? {
            src: figure.src,
            alt: input.alt.trim() || input.caption.trim() || figure.alt,
            caption: input.caption.trim(),
          }
        : figure,
    );

    await prisma.routine.update({
      where: { id: routine.id },
      data: { content: withRoutineFigures(routine.content, figures), updatedBy: context.userId },
    });
    revalidateRoutine(routine.id);
    return { success: true as const, data: figures };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke oppdatere bildet";
    return { success: false as const, error: { code: "UPDATE_FAILED", message } };
  }
}

export async function removeRoutineFigure(routineId: string, src: string) {
  try {
    const context = await requirePermission("canCreateDocuments");
    const routine = await prisma.routine.findFirst({
      where: { id: routineId, tenantId: context.tenantId },
      select: { id: true, content: true, isLockedByGroup: true },
    });
    if (!routine) {
      return { success: false as const, error: { code: "NOT_FOUND", message: "Fant ikke rutinen." } };
    }
    if (routine.isLockedByGroup) {
      return {
        success: false as const,
        error: { code: "LOCKED", message: "Denne rutinen er styrt av konsernet og kan ikke redigeres lokalt." },
      };
    }

    const figures: RoutineFigure[] = routineFigures(routine.content).filter((figure) => figure.src !== src);
    await prisma.routine.update({
      where: { id: routine.id },
      data: { content: withRoutineFigures(routine.content, figures), updatedBy: context.userId },
    });

    if (src.startsWith("/api/files/")) {
      const fileKey = src.slice("/api/files/".length);
      if (fileKey.startsWith(`${context.tenantId}/`)) {
        try {
          await getStorage().delete(fileKey);
        } catch {
          // Filen kan allerede være borte.
        }
      }
    }

    revalidateRoutine(routine.id);
    return { success: true as const, data: figures };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke fjerne bildet";
    return { success: false as const, error: { code: "DELETE_FAILED", message } };
  }
}
