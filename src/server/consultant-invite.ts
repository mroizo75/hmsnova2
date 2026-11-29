import { randomBytes } from "crypto";

import { prisma } from "@/lib/db";
import { isUsableConsultantInvite } from "@/lib/consultant-invite";

export function newConsultantInviteCode() {
  return randomBytes(9).toString("base64url");
}

export async function findConsultantInvite(code: string) {
  const trimmed = code.trim();
  if (!trimmed) return null;
  const group = await prisma.corporateGroup.findUnique({
    where: { inviteCode: trimmed },
    select: {
      id: true,
      name: true,
      kind: true,
      consultantApproved: true,
      inviteCode: true,
    },
  });
  if (!isUsableConsultantInvite(group, trimmed)) return null;
  return group;
}

export async function ensureConsultantInviteCode(groupId: string) {
  const group = await prisma.corporateGroup.findUnique({
    where: { id: groupId },
    select: { kind: true, consultantApproved: true, inviteCode: true },
  });
  if (!group || group.kind !== "CONSULTANT" || !group.consultantApproved) return null;
  if (group.inviteCode) return group.inviteCode;

  const inviteCode = newConsultantInviteCode();
  try {
    await prisma.corporateGroup.update({
      where: { id: groupId },
      data: { inviteCode },
    });
    return inviteCode;
  } catch {
    const current = await prisma.corporateGroup.findUnique({
      where: { id: groupId },
      select: { inviteCode: true },
    });
    return current?.inviteCode ?? null;
  }
}
