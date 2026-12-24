"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IncidentTabs } from "@/features/incidents/components/incident-tabs";
import {
  AlertCircle,
  Clock,
  CheckCircle,
  ShieldAlert,
  FileWarning,
  Search,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { fetchIncidents } from "@/server/queries/incident.queries";
import { useServerQuery } from "@/hooks/use-server-query";
import {
  matchesIncidentStatus,
  summarizeIncidentOverview,
  type IncidentCategoryFilter,
  type IncidentStatusFilter,
} from "@/lib/follow-up-filters";
import { FollowUpFilterNotice } from "@/features/dashboard/components/follow-up-filter-notice";
import { cn } from "@/lib/utils";

type IncidentData = Awaited<ReturnType<typeof fetchIncidents>>;

interface IncidentsContentProps {
  initialData: IncidentData;
  kilde?: string;
  assignmentId?: string;
  statusFilter?: IncidentStatusFilter;
  categoryFilter?: IncidentCategoryFilter;
}

export function IncidentsContent({
  initialData,
  kilde,
  assignmentId,
  statusFilter,
  categoryFilter,
}: IncidentsContentProps) {
  const t = useTranslations("dashboardIncidentsPage");

  const { data: incidents } = useServerQuery({
    queryKey: ["incidents", kilde ?? "alle", assignmentId ?? "alle"],
    queryFn: () => fetchIncidents({ kilde, assignmentId }),
    initialData,
  });

  const stats = summarizeIncidentOverview(incidents, categoryFilter);
  const visibleIncidents = incidents.filter((incident) =>
    matchesIncidentStatus(incident, statusFilter),
  );
  const listHref = (status?: IncidentStatusFilter, kategori?: IncidentCategoryFilter) => {
    const params = new URLSearchParams();
    if (kilde) params.set("kilde", kilde);
    if (assignmentId) params.set("oppdrag", assignmentId);
    if (status) params.set("status", status);
    if (kategori) params.set("kategori", kategori);
    const query = params.toString();
    return query ? `/dashboard/incidents?${query}` : "/dashboard/incidents";
  };
  const clearHref = listHref();
  const statusButtons: Array<{ key?: IncidentStatusFilter; label: string }> = [
    { label: t("filters.all") },
    { key: "open", label: t("filters.followUp") },
    { key: "registered", label: t("filters.open") },
    { key: "investigating", label: t("filters.investigating") },
    { key: "action", label: t("filters.action") },
    { key: "closed", label: t("filters.closed") },
  ];

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {statusButtons.map((filter) => (
          <Button
            key={filter.label}
            asChild
            variant={statusFilter === filter.key ? "default" : "outline"}
            size="sm"
            className={cn(statusFilter === filter.key ? "" : "bg-transparent")}
          >
            <Link href={listHref(filter.key, categoryFilter)}>{filter.label}</Link>
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <OverviewCard
          href={clearHref}
          active={!statusFilter && !categoryFilter}
          title={t("stats.total.title")}
          description={t("stats.total.description")}
          value={stats.total}
          icon={AlertCircle}
        />
        <OverviewCard
          href={listHref(statusFilter, "avvik")}
          active={categoryFilter === "avvik"}
          title={t("stats.avvik.title")}
          description={t("stats.avvik.description")}
          value={stats.avvik}
          icon={FileWarning}
          valueClassName="text-blue-600"
          iconClassName="text-blue-600"
          borderClassName="border-l-4 border-l-blue-400"
        />
        <OverviewCard
          href={listHref(statusFilter, "ruh")}
          active={categoryFilter === "ruh"}
          title={t("stats.ruh.title")}
          description={t("stats.ruh.description")}
          value={stats.ruh}
          icon={ShieldAlert}
          valueClassName="text-orange-600"
          iconClassName="text-orange-600"
          borderClassName="border-l-4 border-l-orange-400"
        />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <OverviewCard
          href={listHref("registered", categoryFilter)}
          active={statusFilter === "registered"}
          title={t("stats.open.title")}
          description={t("stats.open.description")}
          value={stats.open}
          icon={Clock}
          valueClassName="text-red-600"
          iconClassName="text-red-600"
        />
        <OverviewCard
          href={listHref("investigating", categoryFilter)}
          active={statusFilter === "investigating"}
          title={t("stats.investigating.title")}
          description={t("stats.investigating.description")}
          value={stats.investigating}
          icon={Search}
          valueClassName="text-amber-600"
          iconClassName="text-amber-600"
        />
        <OverviewCard
          href={listHref("action", categoryFilter)}
          active={statusFilter === "action"}
          title={t("stats.actionTaken.title")}
          description={t("stats.actionTaken.description")}
          value={stats.actionTaken}
          icon={Wrench}
          valueClassName="text-blue-600"
          iconClassName="text-blue-600"
        />
        <OverviewCard
          href={listHref("closed", categoryFilter)}
          active={statusFilter === "closed"}
          title={t("stats.closed.title")}
          description={t("stats.closed.description")}
          value={stats.closed}
          icon={CheckCircle}
          valueClassName="text-green-600"
          iconClassName="text-green-600"
        />
      </div>

      {statusFilter === "open" ? (
        <FollowUpFilterNotice message={t("followUp.open")} clearHref={clearHref} clearLabel={t("followUp.showAll")} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{statusFilter === "open" ? t("followUp.listTitle") : t("allIncidents")}</CardTitle>
        </CardHeader>
        <CardContent>
          {visibleIncidents.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">{t("filters.empty")}</p>
          ) : (
            <IncidentTabs incidents={visibleIncidents} category={categoryFilter} />
          )}
        </CardContent>
      </Card>
    </>
  );
}

function OverviewCard({
  href,
  active,
  title,
  description,
  value,
  icon: Icon,
  valueClassName,
  iconClassName,
  borderClassName,
}: {
  href: string;
  active: boolean;
  title: string;
  description: string;
  value: number;
  icon: LucideIcon;
  valueClassName?: string;
  iconClassName?: string;
  borderClassName?: string;
}) {
  return (
    <Link href={href} className={cn("rounded-xl", active && "ring-2 ring-primary")}>
      <Card className={borderClassName}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
          <Icon className={cn("h-4 w-4 text-muted-foreground", iconClassName)} />
        </CardHeader>
        <CardContent>
          <div className={cn("text-2xl font-bold", valueClassName)}>{value}</div>
          <p className="text-xs text-muted-foreground">{description}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
