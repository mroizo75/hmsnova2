"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { reindexSingleSource } from "@/lib/ai-knowledge-base";
import { collectAndStoreIndustryPatterns } from "@/features/intelligence/lib/pattern-snapshot";

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) throw new Error("Unauthorized");

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, isSuperAdmin: true },
  });
  if (!user?.isSuperAdmin) throw new Error("Forbidden");
  return user;
}

export async function listIndustryPlaybooks() {
  await requireSuperAdmin();
  return prisma.industryPlaybook.findMany({
    orderBy: [{ status: "asc" }, { industry: "asc" }, { eventCount: "desc" }],
  });
}

export async function refreshIndustryPatterns() {
  await requireSuperAdmin();
  const result = await collectAndStoreIndustryPatterns();
  revalidatePath("/admin/intelligence");
  revalidatePath("/admin/intelligence/playbooks");
  return { success: true as const, ...result };
}

export async function updateIndustryPlaybookContent(input: {
  id: string;
  title: string;
  content: string;
}) {
  await requireSuperAdmin();
  const title = input.title.trim();
  const content = input.content.trim();
  if (!title || !content) {
    return { success: false as const, error: "Tittel og innhold må fylles ut" };
  }

  await prisma.industryPlaybook.update({
    where: { id: input.id },
    data: { title, content, status: "DRAFT", approvedAt: null, approvedById: null },
  });
  revalidatePath("/admin/intelligence/playbooks");
  return { success: true as const };
}

export async function approveIndustryPlaybook(id: string) {
  const user = await requireSuperAdmin();
  const playbook = await prisma.industryPlaybook.update({
    where: { id },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      approvedById: user.id,
    },
  });
  await reindexSingleSource("INDUSTRY_PLAYBOOK", playbook.id);
  revalidatePath("/admin/intelligence/playbooks");
  return { success: true as const };
}

export async function rejectIndustryPlaybook(id: string) {
  await requireSuperAdmin();
  await prisma.industryPlaybook.update({
    where: { id },
    data: { status: "REJECTED", approvedAt: null, approvedById: null },
  });
  await prisma.aiKnowledgeChunk.deleteMany({
    where: { sourceType: "INDUSTRY_PLAYBOOK", sourceId: id },
  });
  revalidatePath("/admin/intelligence/playbooks");
  return { success: true as const };
}
