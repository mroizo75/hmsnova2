import { getServerSession } from "next-auth/next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  inspectionHasSubmittedReport,
  parseInspectionParticipantIds,
  userCanViewEmployeeInspection,
} from "@/lib/employee-inspection-access";
import { EmployeeInspectionReport } from "@/features/inspections/components/employee-inspection-report";

export const dynamic = "force-dynamic";

export default async function EmployeeInspectionReportPage({
  params,
}: {
  params: Promise<{ inspectionId: string }>;
}) {
  const { inspectionId } = await params;
  const session = await getServerSession(authOptions);
  const t = await getTranslations("employeeInspectionsPage");
  const locale = await getLocale();

  if (!session?.user?.tenantId || !session.user.id) {
    redirect("/login");
  }

  const inspection = await prisma.inspection.findFirst({
    where: { id: inspectionId, tenantId: session.user.tenantId },
    include: {
      findings: {
        orderBy: { createdAt: "desc" },
        include: {
          linkedIncident: { select: { id: true, avviksnummer: true, status: true } },
        },
      },
      formTemplate: {
        include: { fields: { orderBy: { order: "asc" } } },
      },
      formSubmission: {
        include: { fieldValues: true },
      },
    },
  });

  if (!inspection || !userCanViewEmployeeInspection(inspection, session.user.id)) {
    notFound();
  }

  const submitted = inspectionHasSubmittedReport(inspection.formSubmission?.status);
  if (!submitted && inspection.conductedBy === session.user.id && inspection.formTemplate) {
    redirect(`/ansatt/vernerunder/${inspection.id}/fill`);
  }

  const participantIds = parseInspectionParticipantIds(inspection.participants);
  const userIds = [...new Set([inspection.conductedBy, ...participantIds])];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true },
  });
  const nameById = new Map(users.map((user) => [user.id, user.name?.trim() || user.email || t("labels.unknown")]));

  return (
    <EmployeeInspectionReport
      locale={locale}
      data={{
        title: inspection.title,
        status: inspection.status,
        scheduledDate: inspection.scheduledDate,
        completedDate: inspection.completedDate,
        location: inspection.location,
        description: inspection.description,
        conductedByName: nameById.get(inspection.conductedBy) || t("labels.unknown"),
        participantNames: participantIds
          .map((id) => nameById.get(id))
          .filter((name): name is string => Boolean(name)),
        formTemplate: inspection.formTemplate
          ? {
              id: inspection.formTemplate.id,
              title: inspection.formTemplate.title,
              description: inspection.formTemplate.description,
              fields: inspection.formTemplate.fields.map((field) => ({
                id: field.id,
                label: field.label,
                fieldType: field.fieldType,
              })),
            }
          : null,
        formSubmission: inspection.formSubmission
          ? {
              id: inspection.formSubmission.id,
              status: inspection.formSubmission.status,
              metadata: inspection.formSubmission.metadata,
              fieldValues: inspection.formSubmission.fieldValues.map((value) => ({
                fieldId: value.fieldId,
                value: value.value,
                fileKey: value.fileKey,
              })),
            }
          : null,
        findings: inspection.findings.map((finding) => ({
          id: finding.id,
          title: finding.title,
          description: finding.description,
          status: finding.status,
          location: finding.location,
          resolutionNotes: finding.resolutionNotes,
          linkedIncident: finding.linkedIncident,
        })),
      }}
      labels={{
        back: t("report.back"),
        completed: t("status.completed"),
        cancelled: t("status.cancelled"),
        downloadPdf: t("report.downloadPdf"),
        unanswered: t("report.unanswered"),
        comment: t("report.comment"),
        images: t("report.images"),
        findings: t("report.findings"),
        noFindings: t("report.noFindings"),
        location: t("report.location"),
        responsible: t("labels.responsible"),
        participants: t("report.participants"),
        scheduledDate: t("report.date"),
        notCompleted: t("report.notCompleted"),
        openFinding: t("report.openFinding"),
        remediation: t("report.remediation"),
        findingOpen: t("report.findingOpen"),
        findingInProgress: t("report.findingInProgress"),
        findingResolved: t("report.findingResolved"),
        findingClosed: t("report.findingClosed"),
      }}
    />
  );
}
