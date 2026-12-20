import { notFound, redirect } from "next/navigation";
import { ChecklistFill } from "@/features/checklists/components/checklist-fill";
import { fetchChecklistFill } from "@/server/queries/checklist.queries";

export default async function EmployeeFillChecklistPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ projectId?: string }>;
}) {
  const { id } = await params;
  const { projectId } = await searchParams;
  const checklist = await fetchChecklistFill(id);
  if (checklist === "denied") redirect("/ansatt/sjekklister");
  if (!checklist) notFound();

  return (
    <ChecklistFill
      checklist={checklist}
      resultPath={`/ansatt/sjekklister/${id}/resultat`}
      initialProjectId={projectId ?? ""}
    />
  );
}
