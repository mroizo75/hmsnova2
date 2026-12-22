import type { ConsultantAccessSource, Role } from "@prisma/client";

export const CONSULTANT_DASHBOARD_ROLES = ["HMS", "HMS_KOORDINATOR"] as const;

export type ConsultantDashboardRole = (typeof CONSULTANT_DASHBOARD_ROLES)[number];

export function isConsultantDashboardRole(role: string): role is ConsultantDashboardRole {
  return role === "HMS" || role === "HMS_KOORDINATOR";
}

export function consultantRequiresTotp(externalCustomerCount: number): boolean {
  return externalCustomerCount > 1;
}

export function consultantMustPickTenant(input: {
  hasExternalConsultantAccess: boolean;
  tenantId: string | null | undefined;
}): boolean {
  return input.hasExternalConsultantAccess && !input.tenantId;
}

export function canUseConsultantDashboardRole(role: Role | string): boolean {
  return isConsultantDashboardRole(role);
}

export function formatConsultantGrantDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getUTCFullYear()}`;
}

export function consultantAccessSourceLabel(source: ConsultantAccessSource | null | undefined): string {
  if (source === "CUSTOMER_ADMIN") return "Invitert av kundens administrator";
  if (source === "SUPERADMIN") return "Lagt inn av HMS Nova";
  if (source === "CUSTOMER_REGISTRATION") return "Bekreftet ved registrering";
  return "Ekstern HMS-konsulent";
}
