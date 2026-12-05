export type RoutineDepartmentNode = {
  id: string;
  parentId: string | null;
  leaderId: string | null;
  safetyRepresentativeId: string | null;
};

/** Valgte avdelinger pluss alle avdelinger under dem. */
export function departmentIdsWithDescendants(
  departments: ReadonlyArray<{ id: string; parentId: string | null }>,
  roots: readonly string[],
): Set<string> {
  const children = new Map<string, string[]>();
  for (const department of departments) {
    if (!department.parentId) continue;
    const list = children.get(department.parentId) ?? [];
    list.push(department.id);
    children.set(department.parentId, list);
  }

  const seen = new Set<string>();
  const stack = [...roots];
  while (stack.length > 0) {
    const id = stack.pop();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    for (const child of children.get(id) ?? []) stack.push(child);
  }
  return seen;
}

/**
 * IK-HMS § 5 og AML § 3-1: uten avdeling gjelder rutinen hele virksomheten.
 * Med avdeling gjelder den den avdelingen og underavdelingene.
 * Leder i linjen og verneombud for området ser rutinene som gjelder der.
 */
export function routineAppliesToMember(input: {
  linkedDepartmentIds: readonly string[];
  departments: readonly RoutineDepartmentNode[];
  userId: string;
  ownDepartmentId: string | null;
  seesAll: boolean;
}): boolean {
  if (input.seesAll) return true;
  if (input.linkedDepartmentIds.length === 0) return true;

  const audience = departmentIdsWithDescendants(input.departments, input.linkedDepartmentIds);
  const coverage = new Set<string>();
  if (input.ownDepartmentId) coverage.add(input.ownDepartmentId);

  const ledRoots = input.departments
    .filter((department) => department.leaderId === input.userId)
    .map((department) => department.id);
  for (const id of departmentIdsWithDescendants(input.departments, ledRoots)) {
    coverage.add(id);
  }

  const safetyRoots = input.departments
    .filter((department) => department.safetyRepresentativeId === input.userId)
    .map((department) => department.id);
  for (const id of departmentIdsWithDescendants(input.departments, safetyRoots)) {
    coverage.add(id);
  }

  for (const id of audience) {
    if (coverage.has(id)) return true;
  }
  return false;
}

/** Filter i rutineoversikten: fellesrutiner og rutiner som gjelder avdelingen. */
export function routineAppliesToDepartment(
  linkedDepartmentIds: readonly string[],
  departments: ReadonlyArray<{ id: string; parentId: string | null }>,
  departmentId: string,
): boolean {
  if (linkedDepartmentIds.length === 0) return true;
  return departmentIdsWithDescendants(departments, linkedDepartmentIds).has(departmentId);
}
