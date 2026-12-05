import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";
import { PageHelpDialog } from "@/components/dashboard/page-help-dialog";
import { helpContent } from "@/lib/help-content";
import { getPermissions } from "@/lib/permissions";
import { AiRiskSuggestionsCard } from "@/features/risks/components/ai-risk-suggestions-card";
import { IndustryRiskTemplateCard } from "@/features/risks/components/industry-risk-template-card";
import { RisksContent } from "@/features/risks/components/risks-content";
import { CategoryFormsSection } from "@/features/forms/components/category-forms-section";
import { getTranslations } from "next-intl/server";
import { fetchRisks, fetchRiskAssessments } from "@/server/queries/risk.queries";
import { getIndustryLabel, getIndustryPackage } from "@/lib/industry-packages";
import { RiskAssessmentImportCard } from "@/features/risks/components/risk-assessment-import-card";

export const maxDuration = 60;

export default async function RisksPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const t = await getTranslations("dashboardRisksPage");
  const { level } = await searchParams;
  const criticalOnly = level === "critical";
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { tenants: true },
  });

  if (!user || user.tenants.length === 0) {
    return <div>{t("noTenantAccess")}</div>;
  }

  const selectedMembership = user.tenants.find(
    (membership) => membership.tenantId === session.user.tenantId,
  );
  if (!selectedMembership) {
    return <div>{t("noTenantAccess")}</div>;
  }

  const tenantRole = selectedMembership.role;
  const permissions = getPermissions(tenantRole, selectedMembership.extraRoles);
  const canUseAiSuggestions = permissions.canCreateRisks;
  const canDeleteRiskAssessments = permissions.canDeleteRisks;

  const [initialRisks, initialAssessments, tenant, memberships] = await Promise.all([
    fetchRisks(),
    fetchRiskAssessments(),
    prisma.tenant.findUnique({
      where: { id: selectedMembership.tenantId },
      select: { industry: true, aiEnabled: true },
    }),
    prisma.userTenant.findMany({
      where: { tenantId: selectedMembership.tenantId },
      select: {
        userId: true,
        displayName: true,
        user: { select: { name: true, email: true } },
      },
      orderBy: { displayName: "asc" },
    }),
  ]);

  const industry = tenant?.industry ?? null;
  const hasIndustryTemplate = Boolean(getIndustryPackage(industry));
  const industryLabel = industry ? getIndustryLabel(industry) : "deres bransje";
  const showAiSuggestions = canUseAiSuggestions && Boolean(tenant?.aiEnabled) && Boolean(process.env.OPENAI_API_KEY);

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex min-w-0 items-start gap-3">
          <div>
            <h1 className="text-3xl font-bold">{t("title")}</h1>
            <p className="text-muted-foreground">
              {t("description")}
            </p>
          </div>
          <PageHelpDialog content={helpContent.risks} />
        </div>
        <Button asChild>
          <Link href="/dashboard/risks/new">
            <Plus className="mr-2 h-4 w-4" />
            {t("actions.newRisk")}
          </Link>
        </Button>
      </div>

      {showAiSuggestions ? (
        <AiRiskSuggestionsCard />
      ) : (
        hasIndustryTemplate && (
          <IndustryRiskTemplateCard
            industryLabel={industryLabel}
            isEmpty={initialAssessments.length === 0 && initialRisks.length === 0}
          />
        )
      )}

      {canUseAiSuggestions && (
        <RiskAssessmentImportCard
          currentUserId={user.id}
          users={memberships.map((membership) => ({
            id: membership.userId,
            name:
              membership.displayName ||
              membership.user.name ||
              membership.user.email,
          }))}
        />
      )}

      <RisksContent
        initialRisks={initialRisks}
        initialAssessments={initialAssessments}
        canDeleteRiskAssessments={canDeleteRiskAssessments}
        criticalOnly={criticalOnly}
      />

      <CategoryFormsSection category="RISK" />
    </div>
  );
}
