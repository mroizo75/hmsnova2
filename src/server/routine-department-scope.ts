import { prisma } from "@/lib/db";
import {
  routineAppliesToMember,
  type RoutineDepartmentNode,
} from "@/lib/routine-department-scope";

export type MemberRoutineAccess = {
  seesAll: boolean;
  userId: string;
  ownDepartmentId: string | null;
  departments: RoutineDepartmentNode[];
};

export async function loadMemberRoutineAccess(
  tenantId: string,
  userId: string,
  canManageRoutines: boolean,
): Promise<MemberRoutineAccess> {
  const [membership, departments] = await Promise.all([
    prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      select: { departmentId: true, isChiefSafetyRep: true },
    }),
    prisma.department.findMany({
      where: { tenantId },
      select: { id: true, parentId: true, leaderId: true, safetyRepresentativeId: true },
    }),
  ]);

  return {
    seesAll: canManageRoutines || membership?.isChiefSafetyRep === true,
    userId,
    ownDepartmentId: membership?.departmentId ?? null,
    departments,
  };
}

export function memberCanReadRoutine(
  access: MemberRoutineAccess,
  linkedDepartmentIds: readonly string[],
): boolean {
  return routineAppliesToMember({
    linkedDepartmentIds,
    departments: access.departments,
    userId: access.userId,
    ownDepartmentId: access.ownDepartmentId,
    seesAll: access.seesAll,
  });
}
