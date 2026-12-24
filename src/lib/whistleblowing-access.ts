import { Role } from "@prisma/client";
import { getPermissions } from "@/lib/permissions";

type ExtraRoles = string | readonly Role[] | null | undefined;

export function canViewWhistleblowingInbox(
  role?: string | null,
  extraRoles?: ExtraRoles,
): boolean {
  if (!role) return false;
  return getPermissions(role as Role, extraRoles).canViewWhistleblowing;
}

export function canViewWhistleblowingContent(
  role?: string | null,
  extraRoles?: ExtraRoles,
): boolean {
  if (!role) return false;
  return getPermissions(role as Role, extraRoles).canViewWhistleblowingContent;
}

export function canHandleWhistleblowingCases(
  role?: string | null,
  extraRoles?: ExtraRoles,
): boolean {
  if (!role) return false;
  return getPermissions(role as Role, extraRoles).canHandleWhistleblowing;
}

export type WhistleblowingInboxRow = {
  id: string;
  caseNumber: string;
  status: string;
  receivedAt: Date;
  closedAt: Date | null;
  isAnonymous: boolean;
};

export function toWhistleblowingInboxView<T extends WhistleblowingInboxRow>(
  report: T
): WhistleblowingInboxRow {
  return {
    id: report.id,
    caseNumber: report.caseNumber,
    status: report.status,
    receivedAt: report.receivedAt,
    closedAt: report.closedAt,
    isAnonymous: report.isAnonymous,
  };
}
