import { parseExtraRoles } from "@/lib/extra-roles";

/** Ansatt uten leder-, verneombuds- eller varslingsansvarligrolle bruker ansattportalen. */
export function employeeUsesPortalOnly(
  role: string | null | undefined,
  extraRoles: readonly string[],
): boolean {
  return (
    role === "ANSATT" &&
    !extraRoles.includes("LEDER") &&
    !extraRoles.includes("VERNEOMBUD") &&
    !extraRoles.includes("VARSLINGSANSVARLIG")
  );
}

export function pathForMember(
  member: { role: string; extraRoles?: string | readonly string[] | null },
  dashboardPath: string,
  employeePath: string,
): string {
  const extraRoles = Array.isArray(member.extraRoles)
    ? member.extraRoles
    : parseExtraRoles(member.extraRoles, member.role);
  return employeeUsesPortalOnly(member.role, extraRoles) ? employeePath : dashboardPath;
}

export function wellbeingFillPath(formId: string, roundId: string, employeePortal: boolean): string {
  const base = employeePortal
    ? `/ansatt/psykososialt/${formId}/fill`
    : `/dashboard/wellbeing/${formId}/fill`;
  return `${base}?runde=${encodeURIComponent(roundId)}`;
}

export function inspectionFillPath(inspectionId: string, employeePortal: boolean): string {
  return employeePortal
    ? `/ansatt/vernerunder/${inspectionId}/fill`
    : `/dashboard/inspections/${inspectionId}`;
}

export function inspectionReportPath(inspectionId: string, employeePortal: boolean): string {
  return employeePortal
    ? `/ansatt/vernerunder/${inspectionId}`
    : `/dashboard/inspections/${inspectionId}`;
}

/**
 * Ansatt som åpner en dashboard-lenke fra et varsel skal inn i tjenesten,
 * ikke bli sendt til ansatt-hjem.
 */
export function employeePortalRedirect(
  pathname: string,
  search: string,
  role: string | null | undefined,
  extraRoles: readonly string[],
): string | null {
  if (!employeeUsesPortalOnly(role, extraRoles)) return null;

  if (pathname === "/dashboard/actions") return "/ansatt/tiltak";
  const measureMatch = pathname.match(/^\/dashboard\/measures\/([^/]+)$/);
  if (measureMatch?.[1]) return `/ansatt/tiltak/${measureMatch[1]}`;

  if (pathname === "/dashboard/wellbeing") return "/ansatt/psykososialt";
  const wellbeingFill = pathname.match(/^\/dashboard\/wellbeing\/([^/]+)\/fill$/);
  if (wellbeingFill?.[1]) return `/ansatt/psykososialt/${wellbeingFill[1]}/fill${search}`;

  if (pathname === "/dashboard/inspections") return "/ansatt/vernerunder";
  const inspectionFill = pathname.match(/^\/dashboard\/inspections\/([^/]+)(?:\/fill)?$/);
  if (
    inspectionFill?.[1] &&
    inspectionFill[1] !== "new" &&
    inspectionFill[1] !== "rapport"
  ) {
    return `/ansatt/vernerunder/${inspectionFill[1]}`;
  }

  return null;
}
