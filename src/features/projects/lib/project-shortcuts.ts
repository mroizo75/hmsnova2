export function projectShortcutHref(
  kind: "checklist" | "inspection" | "sja" | "risk" | "drawing",
  projectId: string,
): string {
  const query = `projectId=${encodeURIComponent(projectId)}`;
  if (kind === "checklist") return `/dashboard/sjekklister?${query}`;
  if (kind === "inspection") return `/dashboard/inspections/new?${query}`;
  if (kind === "sja") return `/dashboard/sja/new?${query}`;
  if (kind === "risk") return `/dashboard/risks/new?${query}`;
  return `/dashboard/projects/${encodeURIComponent(projectId)}?tab=drawings#project-tabs`;
}

export function checklistFillHref(
  basePath: "/dashboard/sjekklister" | "/ansatt/sjekklister",
  checklistId: string,
  projectId?: string,
): string {
  const path =
    basePath === "/dashboard/sjekklister"
      ? `${basePath}/${checklistId}/fyll`
      : `${basePath}/${checklistId}`;
  if (!projectId) return path;
  return `${path}?projectId=${encodeURIComponent(projectId)}`;
}
