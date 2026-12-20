"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchRiskAssessmentDetail } from "@/server/queries/risk-register.queries";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, FileDown, FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import { RiskAssessmentItemForm } from "@/features/risks/components/risk-assessment-item-form";
import { ProjectRiskDrafts } from "@/features/risks/components/project-risk-drafts";
import { RiskAssessmentItemList } from "@/features/risks/components/risk-assessment-item-list";
import { RiskAssessmentComplianceCard } from "@/features/risks/components/risk-assessment-compliance-card";
import { RiskAssessmentDeleteButton } from "@/features/risks/components/risk-assessment-delete-button";
import { RiskAssessmentTitleEditor } from "@/features/risks/components/risk-assessment-title-editor";
import { MarkMeasuresInProgressButton } from "@/features/measures/components/mark-measures-in-progress-button";

type AssessmentDetailData = NonNullable<Awaited<ReturnType<typeof fetchRiskAssessmentDetail>>>;

interface RiskAssessmentDetailContentProps {
  initialData: AssessmentDetailData;
  tenantId: string;
  userId: string;
  canDeleteRiskAssessments: boolean;
  canEditAssessmentTitle: boolean;
  canApproveRiskAssessments: boolean;
  openAi: boolean;
  initialAiRiskType?: string;
  initialIndustryContext?: string;
  projectAi?: boolean;
  initialWorkType?: string;
}

export function RiskAssessmentDetailContent({
  initialData,
  tenantId,
  userId,
  canDeleteRiskAssessments,
  canEditAssessmentTitle,
  canApproveRiskAssessments,
  openAi,
  initialAiRiskType,
  initialIndustryContext,
  projectAi = false,
  initialWorkType,
}: RiskAssessmentDetailContentProps) {
  const { data } = useQuery({
    queryKey: ["risks", "assessment", initialData.assessment.id],
    queryFn: () => fetchRiskAssessmentDetail(initialData.assessment.id),
    initialData,
  });

  if (!data) return null;

  const { assessment, userList } = data;

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" asChild className="mb-4">
          <Link href="/dashboard/risks">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Tilbake til risikovurdering
          </Link>
        </Button>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <RiskAssessmentTitleEditor
              assessmentId={assessment.id}
              initialTitle={assessment.title}
              canEdit={canEditAssessmentTitle}
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/risks/assessments/${assessment.id}/export?format=pdf`}>
                <FileDown className="mr-2 h-4 w-4" />
                PDF
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/risks/assessments/${assessment.id}/export?format=xlsx`}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Excel
              </a>
            </Button>
            {canDeleteRiskAssessments && (
              <RiskAssessmentDeleteButton
                assessmentId={assessment.id}
                assessmentTitle={assessment.title}
              />
            )}
          </div>
        </div>
        <p className="text-muted-foreground">
          Systematisk risikovurdering i henhold til IK-HMS § 5 og AML § 3-1.
        </p>
        {assessment.project ? (
          <p className="text-sm text-blue-700 mt-2">
            Knyttet til prosjekt:{" "}
            <Link href={`/dashboard/projects/${assessment.project.id}`} className="font-semibold underline-offset-2 hover:underline">
              {assessment.project.name}
            </Link>
          </p>
        ) : null}
      </div>

      <RiskAssessmentComplianceCard
        assessment={{
          id: assessment.id,
          participants: assessment.participants,
          approvedById: assessment.approvedById,
          approvedAt: assessment.approvedAt,
          reviewedById: assessment.reviewedById,
          reviewedAt: assessment.reviewedAt,
          importedAt: assessment.importedAt,
          importVerifiedAt: assessment.importVerifiedAt,
          importVerifiedById: assessment.importVerifiedById,
          importSourceFileName: assessment.importSourceFileName,
        }}
        users={userList}
        canApprove={canApproveRiskAssessments}
        canEdit={canEditAssessmentTitle}
      />

      {assessment.project && (
        <ProjectRiskDrafts
          riskAssessmentId={assessment.id}
          projectName={assessment.project.name}
          initialWorkType={initialWorkType}
          autoPreview={projectAi}
        />
      )}

      <RiskAssessmentItemForm
        riskAssessmentId={assessment.id}
        tenantId={tenantId}
        ownerId={userId}
        autoGenerateAi={openAi && !assessment.project}
        initialAiRiskType={initialAiRiskType}
        initialIndustryContext={initialIndustryContext}
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Risikopunkter i denne vurderingen</CardTitle>
            {canEditAssessmentTitle && (
              <MarkMeasuresInProgressButton assessmentId={assessment.id} />
            )}
          </div>
        </CardHeader>
        <CardContent>
          <RiskAssessmentItemList risks={assessment.risks} />
        </CardContent>
      </Card>
    </div>
  );
}
