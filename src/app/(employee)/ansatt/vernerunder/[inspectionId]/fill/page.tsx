import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { FormFiller } from "@/components/shared/form-filler";
import { loadInspectionFormDraft } from "@/features/inspections/lib/load-inspection-form-draft";
import { fetchProjectDrawingOptions } from "@/server/queries/drawing.queries";
import { fetchPreviousOpenInspectionFindings } from "@/server/queries/inspection.queries";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ inspectionId: string }>;
}

export default async function FillInspectionFormPage({ params }: PageProps) {
  const { inspectionId } = await params;
  const session = await getServerSession(authOptions);
  const t = await getTranslations("employeeInspectionsPage");

  if (!session?.user?.tenantId) {
    redirect("/login");
  }

  const userId = session.user.id;
  const tenantId = session.user.tenantId;

  const inspection = await prisma.inspection.findFirst({
    where: {
      id: inspectionId,
      tenantId,
    },
    include: {
      formTemplate: {
        include: {
          fields: {
            orderBy: { order: "asc" },
          },
        },
      },
      formSubmission: { select: { status: true } },
    },
  });

  if (!inspection) {
    notFound();
  }

  if (inspection.formSubmission && inspection.formSubmission.status !== "DRAFT") {
    redirect(`/ansatt/vernerunder/${inspection.id}`);
  }

  if (!inspection.formTemplate) {
    redirect("/ansatt/vernerunder");
  }

  const { formTemplate } = inspection;
  const draft = await loadInspectionFormDraft(inspection.id, tenantId, formTemplate.id);
  const drawings = inspection.projectId ? await fetchProjectDrawingOptions(inspection.projectId) : [];
  const previousOpenFindings = await fetchPreviousOpenInspectionFindings(inspection.id);

  const form = {
    id: formTemplate.id,
    title: formTemplate.title,
    description: formTemplate.description ?? undefined,
    requiresSignature: formTemplate.requiresSignature,
    requiresApproval: formTemplate.requiresApproval,
    isAnonymous: formTemplate.allowAnonymousResponses,
    fields: formTemplate.fields.map((field) => ({
      id: field.id,
      type: field.fieldType,
      label: field.label,
      placeholder: field.placeholder ?? undefined,
      helpText: field.helpText ?? undefined,
      illustrationUrl: field.illustrationUrl ?? undefined,
      isRequired: field.isRequired,
      options: field.options ? JSON.parse(field.options as string) : undefined,
    })),
  };

  return (
    <FormFiller
      form={form}
      userId={userId}
      tenantId={tenantId}
      inspectionId={inspection.id}
      returnUrl="/ansatt/vernerunder"
      initialValues={draft?.values}
      initialComments={draft?.comments}
      initialSignature={draft?.signature}
      initialFindings={draft?.findings}
      initialFileKeys={draft?.fileKeys}
      initialInspectionImageKeys={draft?.inspectionImageKeys}
      drawings={drawings}
      initialDrawingId={inspection.drawingId ?? ""}
      previousOpenFindings={previousOpenFindings}
    />
  );
}
