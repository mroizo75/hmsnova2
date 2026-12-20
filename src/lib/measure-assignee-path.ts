import { employeePortalRedirect } from "@/lib/employee-portal-path";

/** Ansatt uten dashboard skal åpne tiltaket i ansattportalen, ikke bli sendt til hjem. */
export function employeeMeasureRedirect(
  pathname: string,
  role: string | null | undefined,
  extraRoles: readonly string[],
): string | null {
  return employeePortalRedirect(pathname, "", role, extraRoles);
}

export function assigneeMeasurePath(measureId: string): string {
  return `/ansatt/tiltak/${measureId}`;
}
