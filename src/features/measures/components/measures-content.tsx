"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useServerQuery } from "@/hooks/use-server-query";
import { MeasureList } from "@/features/measures/components/measure-list";
import { ListTodo, Clock, CheckCircle, AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { fetchMeasures } from "@/server/queries/measure.queries";
import { isOverdueMeasure } from "@/lib/follow-up-filters";
import { FollowUpFilterNotice } from "@/features/dashboard/components/follow-up-filter-notice";
import { PostponeOverdueMeasures } from "@/features/measures/components/postpone-overdue-measures";

type MeasureData = NonNullable<Awaited<ReturnType<typeof fetchMeasures>>>;

interface MeasuresContentProps {
  initialData: MeasureData;
  source?: string;
  overdueOnly?: boolean;
}

export function MeasuresContent({ initialData, source, overdueOnly = false }: MeasuresContentProps) {
  const t = useTranslations("dashboardActionsPage");

  const { data } = useServerQuery({
    queryKey: ["measures", source],
    queryFn: () => fetchMeasures(source),
    initialData,
  });

  if (!data) return null;

  const { measures, stats } = data;
  const visibleMeasures = overdueOnly ? measures.filter((measure) => isOverdueMeasure(measure)) : measures;
  const overdueCount = overdueOnly ? visibleMeasures.length : measures.filter((measure) => isOverdueMeasure(measure)).length;
  const clearHref = source ? `/dashboard/actions?source=${source}` : "/dashboard/actions";

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("stats.total.title")}</CardTitle>
            <ListTodo className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">{t("stats.total.description")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("stats.inProgress.title")}</CardTitle>
            <Clock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {stats.pending + stats.inProgress}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("stats.inProgress.description", {
                pending: stats.pending,
                inProgress: stats.inProgress,
              })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("stats.done.title")}</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.done}</div>
            <p className="text-xs text-muted-foreground">{t("stats.done.description")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("stats.overdue.title")}</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.overdue}</div>
            <p className="text-xs text-muted-foreground">{t("stats.overdue.description")}</p>
          </CardContent>
        </Card>
      </div>

      {overdueOnly ? (
        <FollowUpFilterNotice message={t("followUp.overdue")} clearHref={clearHref} clearLabel={t("followUp.showAll")} />
      ) : null}

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle>{overdueOnly ? t("followUp.listTitle") : t("list.title")}</CardTitle>
          <PostponeOverdueMeasures count={overdueCount} source={source} />
        </CardHeader>
        <CardContent>
          {overdueOnly && visibleMeasures.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">{t("followUp.empty")}</p>
          ) : (
            <MeasureList measures={visibleMeasures} showSourceBadges />
          )}
        </CardContent>
      </Card>
    </>
  );
}
