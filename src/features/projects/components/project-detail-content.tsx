"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { ProjectTabs } from "@/features/projects/components/project-tabs";
import { useLocale, useTranslations } from "next-intl";
import { fetchProjectDetail } from "@/server/queries/project.queries";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { projectShortcutHref } from "@/features/projects/lib/project-shortcuts";
import type { ProjectDrawingListItem } from "@/server/queries/drawing.queries";

type ProjectDetailData = NonNullable<Awaited<ReturnType<typeof fetchProjectDetail>>>;

interface ProjectDetailContentProps {
  initialData: ProjectDetailData;
  drawings: ProjectDrawingListItem[];
  canReadRisks: boolean;
  canManageRisks: boolean;
}

export function ProjectDetailContent({
  initialData,
  drawings,
  canReadRisks,
  canManageRisks,
}: ProjectDetailContentProps) {
  const t = useTranslations("dashboardProjectDetailPage");
  const locale = useLocale();

  const { data } = useQuery({
    queryKey: ["projects", initialData.project.id],
    queryFn: () => fetchProjectDetail(initialData.project.id),
    initialData,
  });

  if (!data) return null;

  const { project, attachments, unlinkedRiskAssessments } = data;
  const openIncidents = project.incidents.filter((incident: { status: string }) => incident.status !== "CLOSED").length;
  const lastChecklist = project.checklistRuns[0] ?? null;
  const openRiskPoints = project.riskAssessments.reduce(
    (sum: number, assessment: { risks: Array<{ status: string }> }) =>
      sum + assessment.risks.filter((risk) => risk.status !== "CLOSED").length,
    0,
  );
  const riskRows = project.riskAssessments.map(
    (assessment: {
      id: string;
      title: string;
      assessmentYear: number;
      approvedAt: string | null;
      risks: Array<{ status: string; score: number }>;
    }) => ({
      id: assessment.id,
      title: assessment.title,
      assessmentYear: assessment.assessmentYear,
      approvedAt: assessment.approvedAt,
      openCount: assessment.risks.filter((risk) => risk.status !== "CLOSED").length,
      highScore: assessment.risks.reduce<number | null>(
        (max, risk) => (max == null || risk.score > max ? risk.score : max),
        null,
      ),
    }),
  );

  const manHours = project.timeEntries.reduce((s: number, e: any) => s + e.hours, 0);

  const hseIncidents = project.incidents.filter((i: any) =>
    ["ULYKKE", "NESTEN", "YRKESSYKDOM"].includes(i.type)
  );
  const fatalities = hseIncidents.filter((i: any) => i.isFatal).length;
  const lti = hseIncidents.filter((i: any) => i.isLostTimeIncident).length;
  const restricted = hseIncidents.filter((i: any) => i.isRestrictedWork).length;
  const medical = hseIncidents.filter((i: any) => i.medicalAttentionRequired).length;
  const totalRecordable = fatalities + lti + restricted + medical;
  const trir =
    manHours > 0
      ? Math.round(((totalRecordable * 200000) / manHours) * 100) / 100
      : null;

  const openMeasures = project.measures.filter(
    (m: any) => !["DONE", "CANCELLED"].includes(m.status)
  ).length;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <Link href={projectShortcutHref("checklist", project.id)}>Ny sjekkliste</Link>
        </Button>
        <Button size="sm" variant="outline" className="bg-transparent" asChild>
          <Link href={projectShortcutHref("inspection", project.id)}>Ny vernerunde</Link>
        </Button>
        <Button size="sm" variant="outline" className="bg-transparent" asChild>
          <Link href={projectShortcutHref("sja", project.id)}>Ny SJA</Link>
        </Button>
        {canManageRisks && (
          <Button size="sm" variant="outline" className="bg-transparent" asChild>
            <Link href={projectShortcutHref("risk", project.id)}>Ny risikovurdering</Link>
          </Button>
        )}
        <Button size="sm" variant="outline" className="bg-transparent" asChild>
          <Link href={projectShortcutHref("drawing", project.id)}>Last opp tegning</Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link href={`/dashboard/projects/${project.id}`}>
          <Card>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Åpne avvik</p>
              <p className="text-2xl font-bold text-red-600 mt-0.5">{openIncidents}</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/dashboard/projects/${project.id}`}>
          <Card>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Siste sjekkliste</p>
              <p className="text-lg font-semibold mt-0.5 truncate">
                {lastChecklist ? lastChecklist.checklist.title : "Ingen"}
              </p>
            </CardContent>
          </Card>
        </Link>
        {canReadRisks && (
          <Link href={`/dashboard/projects/${project.id}`}>
            <Card>
              <CardContent className="pt-4 pb-3">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Åpne risikopunkt</p>
                <p className="text-2xl font-bold mt-0.5">{openRiskPoints}</p>
              </CardContent>
            </Card>
          </Link>
        )}
        <Link href={projectShortcutHref("drawing", project.id)}>
          <Card>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Tegninger</p>
              <p className="text-2xl font-bold mt-0.5">{drawings.length}</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <Card className="lg:col-span-1">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("cards.incidents.title")}</p>
            <p className="text-2xl font-bold text-red-600 mt-0.5">{project.incidents.length}</p>
            <p className="text-xs text-muted-foreground">{t("cards.incidents.description")}</p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">SJA</p>
            <p className="text-2xl font-bold text-amber-600 mt-0.5">{project.sjaAnalyses.length}</p>
            <p className="text-xs text-muted-foreground">analyser</p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("cards.inspections.title")}</p>
            <p className="text-2xl font-bold text-blue-600 mt-0.5">{project.inspections.length}</p>
            <p className="text-xs text-muted-foreground">{t("cards.inspections.description")}</p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("cards.openMeasures.title")}</p>
            <p className={`text-2xl font-bold mt-0.5 ${openMeasures > 0 ? "text-orange-600" : "text-green-600"}`}>
              {openMeasures}
            </p>
            <p className="text-xs text-muted-foreground">{t("cards.openMeasures.description", { total: project.measures.length })}</p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("cards.hours.title")}</p>
            <p className="text-2xl font-bold mt-0.5">
              {manHours > 0 ? Math.round(manHours).toLocaleString(locale === "en" ? "en-US" : "nb-NO") : "—"}
            </p>
            <p className="text-xs text-muted-foreground">{t("cards.hours.description")}</p>
          </CardContent>
        </Card>
        <Card className={`lg:col-span-1 ${trir !== null && trir > 5 ? "border-red-200 bg-red-50/30" : ""}`}>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">{t("cards.trir.title")}</p>
            <p className={`text-2xl font-bold mt-0.5 ${
              trir === null ? "text-muted-foreground" :
              trir === 0 ? "text-green-600" :
              trir < 3 ? "text-blue-600" :
              trir < 5 ? "text-amber-600" : "text-red-600"
            }`}>
              {trir !== null ? trir.toFixed(2) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {trir === null ? t("cards.trir.requiresHours") : t("cards.trir.perHours")}
            </p>
          </CardContent>
        </Card>
      </div>

      {project.children?.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          {project.children.map((child: { id: string; name: string }) => (
            <Link
              key={child.id}
              href={`/dashboard/projects/${child.id}`}
              className="rounded-md border px-2 py-1 hover:bg-muted"
            >
              {child.name}
            </Link>
          ))}
        </div>
      )}

      <ProjectTabs
        projectId={project.id}
        incidents={project.incidents as any}
        sjaAnalyses={project.sjaAnalyses as any}
        inspections={project.inspections as any}
        measures={project.measures as any}
        timeEntries={project.timeEntries as any}
        attachments={attachments}
        formSubmissions={project.formSubmissions as any}
        checklistRuns={project.checklistRuns as any}
        drawings={drawings}
        riskAssessments={riskRows}
        unlinkedRiskAssessments={unlinkedRiskAssessments}
        canManageRisks={canManageRisks}
        canReadRisks={canReadRisks}
      />
    </>
  );
}
