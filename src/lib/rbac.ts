import { Role } from "@prisma/client";

export const roleHierarchy: Record<Role, number> = {
  ADMIN: 100,
  HMS: 90,
  HMS_KOORDINATOR: 90,
  HR: 75,
  LEDER: 70,
  VARSLINGSANSVARLIG: 60,
  VERNEOMBUD: 50,
  BHT: 40,
  ANSATT: 20,
  REVISOR: 10,
};

export function hasRole(userRole: Role, requiredRole: Role): boolean {
  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}

/** HMS-ansvarlig og HMS-koordinator har samme operative tilgang (IK-HMS § 5, AML § 3-1). */
export function isHmsOperationalRole(role: string | null | undefined): boolean {
  return role === "HMS" || role === "HMS_KOORDINATOR";
}

export const roleLabels: Record<Role, string> = {
  ADMIN: "Administrator",
  HMS: "HMS-ansvarlig",
  HMS_KOORDINATOR: "HMS-koordinator",
  LEDER: "Leder",
  HR: "HR",
  VARSLINGSANSVARLIG: "Varslingsansvarlig",
  VERNEOMBUD: "Verneombud",
  ANSATT: "Ansatt",
  BHT: "Bedriftshelsetjeneste",
  REVISOR: "Revisor",
};

