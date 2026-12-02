import { Prisma, Role } from "@prisma/client";

const ASSIGNABLE: Role[] = [
  "HMS",
  "HMS_KOORDINATOR",
  "LEDER",
  "HR",
  "VERNEOMBUD",
  "ANSATT",
  "BHT",
  "REVISOR",
  "VARSLINGSANSVARLIG",
];

const ROLE_SET = new Set<string>(ASSIGNABLE);

export function parseExtraRoles(
  value: string | readonly string[] | null | undefined,
  primary?: string | null,
): Role[] {
  const raw = typeof value === "string" ? value.split(",") : [...(value ?? [])];
  const roles: Role[] = [];
  for (const item of raw) {
    const role = item.trim();
    if (!ROLE_SET.has(role) || role === primary) continue;
    if (!roles.includes(role as Role)) roles.push(role as Role);
  }
  return roles;
}

export function serializeExtraRoles(
  value: readonly string[] | string | null | undefined,
  primary?: string | null,
): string | null {
  const roles = parseExtraRoles(value, primary);
  return roles.length > 0 ? roles.join(",") : null;
}

/** Eier (admin) kan legge HMS på seg selv uten å bytte hovedrolle. */
export function extraRolesWithSelfHms(
  existing: string | readonly string[] | null | undefined,
  primary: string | null | undefined,
  wantsHms: boolean,
): Role[] {
  const next: Role[] = parseExtraRoles(existing, primary).filter((role) => role !== "HMS");
  if (wantsHms && primary !== "HMS") next.push("HMS");
  return next;
}

export function membershipRoles(primary: Role | null | undefined, extra?: string | readonly string[] | null): Role[] {
  const roles: Role[] = [];
  if (primary) roles.push(primary);
  for (const role of parseExtraRoles(extra, primary)) {
    if (!roles.includes(role)) roles.push(role);
  }
  return roles;
}

/** Prisma-filter: treffer hovedrolle eller tilleggsrolle. */
export function roleMatchFilter(roles: readonly string[]): Prisma.UserTenantWhereInput {
  const unique = [...new Set(roles.map((role) => role.trim()).filter(Boolean))] as Role[];
  if (unique.includes("HMS") && !unique.includes("HMS_KOORDINATOR")) {
    unique.push("HMS_KOORDINATOR");
  }
  return {
    OR: [
      { role: { in: unique } },
      ...unique.map((role) => ({ extraRoles: { contains: role } })),
    ],
  };
}
