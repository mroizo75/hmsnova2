/** Vernerunde skjer i et verneområde (AML § 6-2). Når den startes fra et prosjekt, hentes arbeidssted og ansvar derfra. */

export interface ProjectInspectionSource {
  id: string;
  name: string;
  location: string | null;
  projectManagerId: string | null;
}

export interface ProjectInspectionPrefill {
  title: string;
  location: string;
  scheduledDate: string;
  followUpById: string | null;
}

export function toDatetimeLocalValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function buildProjectInspectionPrefill(
  project: ProjectInspectionSource,
  titlePrefix: string,
  now: Date = new Date(),
): ProjectInspectionPrefill {
  const name = project.name.trim();
  const prefix = titlePrefix.trim();
  return {
    title: name ? `${prefix} ${name}`.trim() : prefix,
    location: project.location?.trim() ?? "",
    scheduledDate: toDatetimeLocalValue(now),
    followUpById: project.projectManagerId,
  };
}

export function inspectionFormBackHref(projectId: string | null | undefined): string {
  if (!projectId) {
    return "/dashboard/inspections";
  }
  return `/dashboard/projects/${encodeURIComponent(projectId)}?tab=inspections#project-tabs`;
}
