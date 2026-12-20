import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NewInspectionForm } from "@/features/inspections/components/new-inspection-form";

export default async function NewInspectionPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    redirect("/login");
  }

  const { projectId } = await searchParams;
  const requestedProjectId = projectId?.trim() ?? "";
  const project = requestedProjectId
    ? await prisma.project.findFirst({
        where: {
          id: requestedProjectId,
          tenantId: session.user.tenantId,
        },
        select: {
          id: true,
          name: true,
          location: true,
          projectManagerId: true,
        },
      })
    : null;

  return (
    <NewInspectionForm
      project={project}
      requestedProjectId={requestedProjectId}
    />
  );
}
