import { notFound, redirect } from "next/navigation";
import { ChecklistFill } from "@/features/checklists/components/checklist-fill";
import { fetchChecklistFill } from "@/server/queries/checklist.queries";

export default async function FillChecklistPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ projectId?: string }>;
}) {
  const { id } = await params;
  const { projectId } = await searchParams;
  const checklist = await fetchChecklistFill(id);
  if (checklist === "denied") redirect("/dashboard/sjekklister");
  if (!checklist) notFound();

  return (
    <ChecklistFill
      checklist={checklist}
      resultPath={`/dashboard/sjekklister/${id}/innsendinger`}
      initialProjectId={projectId ?? ""}
    />
  );
}
