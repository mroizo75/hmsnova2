"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IncidentTabs } from "@/features/incidents/components/incident-tabs";
import { AlertCircle, Clock, CheckCircle, ShieldAlert, FileWarning } from "lucide-react";
import { useTranslations } from "next-intl";
import { fetchIncidents } from "@/server/queries/incident.queries";
import { useServerQuery } from "@/hooks/use-server-query";
import {
  matchesIncidentStatus,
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

const RUH_TYPES = new Set(["ULYKKE", "NESTEN", "FARLIG_SITUASJON", "YRKESSYKDOM", "SKADE"]);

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

  const stats = {
    total: incidents.length,
    avvik: incidents.filter((i: any) => !RUH_TYPES.has(i.type)).length,
    ruh: incidents.filter((i: any) => RUH_TYPES.has(i.type)).length,
    open: incidents.filter((i: any) => i.status === "OPEN").length,
    investigating: incidents.filter((i: any) => i.status === "INVESTIGATING").length,
    actionTaken: incidents.filter((i: any) => i.status === "ACTION_TAKEN").length,
    closed: incidents.filter((i: any) => i.status === "CLOSED").length,
  };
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

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Link href={clearHref} className={cn("rounded-xl", !statusFilter && !categoryFilter && "ring-2 ring-primary")}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("stats.total.title")}</CardTitle>
              <AlertCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">{t("stats.total.description")}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href={listHref(statusFilter, "avvik")} className={cn("rounded-xl", categoryFilter === "avvik" && "ring-2 ring-primary")}>
          <Card className="border-l-4 border-l-blue-400">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("stats.avvik.title")}</CardTitle>
              <FileWarning className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.avvik}</div>
              <p className="text-xs text-muted-foreground">{t("stats.avvik.description")}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href={listHref(statusFilter, "ruh")} className={cn("rounded-xl", categoryFilter === "ruh" && "ring-2 ring-primary")}>
          <Card className="border-l-4 border-l-orange-400">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("stats.ruh.title")}</CardTitle>
              <ShieldAlert className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{stats.ruh}</div>
              <p className="text-xs text-muted-foreground">{t("stats.ruh.description")}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href={listHref("registered", categoryFilter)} className={cn("rounded-xl", statusFilter === "registered" && "ring-2 ring-primary")}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("stats.open.title")}</CardTitle>
              <Clock className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats.open}</div>
              <p className="text-xs text-muted-foreground">{t("stats.open.description")}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href={listHref("closed", categoryFilter)} className={cn("rounded-xl", statusFilter === "closed" && "ring-2 ring-primary")}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("stats.closed.title")}</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.closed}</div>
              <p className="text-xs text-muted-foreground">{t("stats.closed.description")}</p>
            </CardContent>
          </Card>
        </Link>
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
