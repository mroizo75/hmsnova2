"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateFileKey, getStorage } from "@/lib/storage";
import { toIndustryScopeJson } from "@/lib/industry-scope";
import {
  emptyRoutineContent,
  mergeRoutineContentFromForm,
  routineFigures,
  withRoutineFigures,
} from "@/lib/routine-content-model";
import { routineMediaPublicUrl, validateRoutineImageFile } from "@/lib/routine-media-upload";

const ADMIN_LIBRARY_CREATED_BY = "ADMIN_TEMPLATE_LIBRARY";

async function requirePrivilegedAccess() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, isSuperAdmin: true, isSupport: true },
  });
  if (!user || (!user.isSuperAdmin && !user.isSupport)) return null;
  return user;
}

function revalidateLibrary() {
  revalidatePath("/admin/malbibliotek");
  revalidatePath("/admin/malbibliotek/rutiner");
  revalidatePath("/admin/malbibliotek/skjema");
  revalidatePath("/admin/routine-library");
}

export async function listAdminRoutineTemplates() {
  const user = await requirePrivilegedAccess();
  if (!user) return { success: false as const, error: "Ingen tilgang" };
  const templates = await prisma.routineTemplate.findMany({
    where: { tenantId: null, isGlobal: true },
    orderBy: [{ title: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      legalReference: true,
      isActive: true,
      industryScope: true,
      updatedAt: true,
    },
  });
  return { success: true as const, data: templates };
}

export async function getAdminRoutineTemplate(id: string) {
  const user = await requirePrivilegedAccess();
  if (!user) return { success: false as const, error: "Ingen tilgang" };
  const template = await prisma.routineTemplate.findFirst({
    where: { id, tenantId: null, isGlobal: true },
  });
  if (!template) return { success: false as const, error: "Mal ikke funnet" };
  return { success: true as const, data: template };
}

export async function createAdminRoutineTemplate() {
  const user = await requirePrivilegedAccess();
  if (!user) return { success: false as const, error: "Ingen tilgang" };
  const template = await prisma.routineTemplate.create({
    data: {
      tenantId: null,
      title: "Ny rutinemal",
      description: "",
      category: "GENERELL",
      content: emptyRoutineContent(),
      legalReference: "IK-HMS § 5",
      isGlobal: true,
      isActive: true,
      industryScope: toIndustryScopeJson(["all"]),
      createdBy: ADMIN_LIBRARY_CREATED_BY,
    },
  });
  revalidateLibrary();
  return { success: true as const, data: template };
}

export async function updateAdminRoutineTemplate(id: string, formData: FormData) {
  const user = await requirePrivilegedAccess();
  if (!user) return { success: false as const, error: "Ingen tilgang" };

  const existing = await prisma.routineTemplate.findFirst({
    where: { id, tenantId: null, isGlobal: true },
    select: { id: true, content: true },
  });
  if (!existing) return { success: false as const, error: "Mal ikke funnet" };

  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { success: false as const, error: "Tittel er påkrevd" };

  const industryRaw = String(formData.get("industryScope") ?? "all").trim();
  const industryScope = industryRaw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  await prisma.routineTemplate.update({
    where: { id },
    data: {
      title,
      description: String(formData.get("description") ?? "").trim() || null,
      category: String(formData.get("category") ?? "").trim() || null,
      legalReference: String(formData.get("legalReference") ?? "").trim() || null,
      industryScope: toIndustryScopeJson(industryScope.length > 0 ? industryScope : ["all"]),
      isActive: formData.get("isActive") === "on",
      content: mergeRoutineContentFromForm(formData, existing.content) as Prisma.InputJsonValue,
    },
  });

  revalidateLibrary();
  revalidatePath(`/admin/malbibliotek/rutiner/${id}`);
  return { success: true as const };
}

export async function uploadAdminRoutineTemplateFigure(templateId: string, formData: FormData) {
  const user = await requirePrivilegedAccess();
  if (!user) {
    return { success: false as const, error: { code: "FORBIDDEN", message: "Ingen tilgang" } };
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { success: false as const, error: { code: "MISSING_FILE", message: "Velg et bilde." } };
  }
  const valErr = validateRoutineImageFile(file);
  if (valErr) return { success: false as const, error: valErr };

  const template = await prisma.routineTemplate.findFirst({
    where: { id: templateId, tenantId: null, isGlobal: true },
    select: { id: true, content: true },
  });
  if (!template) {
    return { success: false as const, error: { code: "NOT_FOUND", message: "Mal ikke funnet" } };
  }

  const caption = String(formData.get("caption") ?? "").trim();
  const alt = String(formData.get("alt") ?? "").trim() || caption || file.name;
  const fileKey = `library/${generateFileKey("routines", `${template.id}/figures`, file.name)}`;
  await getStorage().upload(fileKey, file);

  const figures = [
    ...routineFigures(template.content),
    { src: routineMediaPublicUrl(fileKey), alt, caption },
  ];
  await prisma.routineTemplate.update({
    where: { id: template.id },
    data: { content: withRoutineFigures(template.content, figures) },
  });
  revalidatePath(`/admin/malbibliotek/rutiner/${template.id}`);
  return { success: true as const, data: figures };
}

export async function removeAdminRoutineTemplateFigure(templateId: string, src: string) {
  const user = await requirePrivilegedAccess();
  if (!user) {
    return { success: false as const, error: { code: "FORBIDDEN", message: "Ingen tilgang" } };
  }
  const template = await prisma.routineTemplate.findFirst({
    where: { id: templateId, tenantId: null, isGlobal: true },
    select: { id: true, content: true },
  });
  if (!template) {
    return { success: false as const, error: { code: "NOT_FOUND", message: "Mal ikke funnet" } };
  }

  const figures = routineFigures(template.content).filter((figure) => figure.src !== src);
  await prisma.routineTemplate.update({
    where: { id: template.id },
    data: { content: withRoutineFigures(template.content, figures) },
  });
  revalidatePath(`/admin/malbibliotek/rutiner/${template.id}`);
  return { success: true as const, data: figures };
}

export async function listAdminFormTemplates() {
  const user = await requirePrivilegedAccess();
  if (!user) return { success: false as const, error: "Ingen tilgang" };
  const templates = await prisma.formTemplate.findMany({
    where: { tenantId: null, isGlobal: true },
    orderBy: [{ title: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      isActive: true,
      updatedAt: true,
    },
  });
  return { success: true as const, data: templates };
}

export async function getAdminFormTemplate(id: string) {
  const user = await requirePrivilegedAccess();
  if (!user) return { success: false as const, error: "Ingen tilgang" };
  const form = await prisma.formTemplate.findFirst({
    where: { id, tenantId: null, isGlobal: true },
    include: { fields: { orderBy: { order: "asc" } } },
  });
  if (!form) return { success: false as const, error: "Skjemamal ikke funnet" };
  return { success: true as const, data: form };
}
