"use client";

import { Fragment, useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FolderKanban,
  Package,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { assignSegmentClocks, netWorkedHours, parseClockToHours } from "@/lib/time/split-day";
import {
  approvalOrderLabel,
  approvalSupplementLabel,
  groupApprovalDays,
  isoWeekNumber,
  matchesApprovalFilter,
  serviceDrivingKm,
  type ApprovalHourFilter,
} from "@/lib/time/approval-groups";
import {
  approveTimesheetEntries,
  listAccountingSyncLog,
  listTimesheetApprovalQueue,
  rejectTimesheetEntry,
  retryAccountingSyncJob,
  retryTimesheetSync,
  reviseApprovalDay,
} from "@/server/actions/timesheet.actions";

type QueuePayload = Awaited<ReturnType<typeof listTimesheetApprovalQueue>>;
type SyncLogItem = Awaited<ReturnType<typeof listAccountingSyncLog>>[number];

const APPROVAL_STATUS_KEY: Record<string, "draft" | "submitted" | "approved" | "rejected" | "synced" | "syncError"> = {
  DRAFT: "draft",
  SUBMITTED: "submitted",
  APPROVED: "approved",
  REJECTED: "rejected",
  SYNCED: "synced",
  SYNC_ERROR: "syncError",
};

const SYNC_ACTIONS = [
  "CREATE_PROJECT",
  "UPDATE_PROJECT",
  "UPSERT_TIME",
  "DELETE_TIME",
  "UPSERT_LINE",
  "CREATE_INVOICE",
  "PULL_MASTER",
  "UPSERT_ABSENCE",
] as const;

type SegmentDraft = {
  timeType: "NORMAL" | "OVERTIME_50" | "OVERTIME_100" | "OVERTIME_40" | "WEEKEND";
  clockFrom: string;
  clockTo: string;
  hours: string;
};

function segmentRows(day: { clockFrom: string | null; clockTo: string | null; lunchMinutes: number; lines: Array<{ timeType: string; hours: number }> }, lunchMinutes: number): SegmentDraft[] {
  return assignSegmentClocks(day.clockFrom ?? "", day.clockTo ?? "", lunchMinutes, day.lines).flatMap((row) => {
    if (
      row.timeType !== "NORMAL" &&
      row.timeType !== "OVERTIME_50" &&
      row.timeType !== "OVERTIME_100" &&
      row.timeType !== "OVERTIME_40" &&
      row.timeType !== "WEEKEND"
    ) {
      return [];
    }
    return [{ timeType: row.timeType, clockFrom: row.clockFrom, clockTo: row.clockTo, hours: String(row.hours) }];
  });
}

function ApprovalDayEditor({
  day,
  projects,
  activities,
  salaryTypes,
  onSaved,
}: {
  day: ReturnType<typeof groupApprovalDays>[number];
  projects: Array<{ id: string; name: string }>;
  activities: Array<{ externalId: string; name: string }>;
  salaryTypes: Array<{ externalId: string; name: string }>;
  onSaved: () => Promise<void>;
}) {
  const t = useTranslations("timesheet");
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [projectId, setProjectId] = useState(day.projectId);
  const [clockFrom, setClockFrom] = useState(day.clockFrom ?? "");
  const [clockTo, setClockTo] = useState(day.clockTo ?? "");
  const [lunch, setLunch] = useState(String(day.lunchMinutes));
  const [comment, setComment] = useState(day.comment ?? "");
  const [activityId, setActivityId] = useState("");
  const [salaryTypeId, setSalaryTypeId] = useState("");
  const [usage, setUsage] = useState(
    day.usage.map((line) => ({
      id: line.id,
      kind: line.kind,
      productName: line.productName,
      isPrivateCar: Boolean(line.isPrivateCar),
      quantity: String(line.quantity),
      fromAddress: line.fromAddress ?? "",
      toAddress: line.toAddress ?? "",
    }))
  );
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [creditOrdinary, setCreditOrdinary] = useState(false);
  const [segments, setSegments] = useState<SegmentDraft[]>(() => segmentRows(day, day.lunchMinutes));

  function openEditor() {
    setProjectId(day.projectId);
    setClockFrom(day.clockFrom ?? "");
    setClockTo(day.clockTo ?? "");
    setLunch(String(day.lunchMinutes));
    setComment(day.comment ?? "");
    setActivityId("");
    setSalaryTypeId("");
    setUsage(
      day.usage.map((line) => ({
        id: line.id,
        kind: line.kind,
        productName: line.productName,
        isPrivateCar: Boolean(line.isPrivateCar),
        quantity: String(line.quantity),
        fromAddress: line.fromAddress ?? "",
        toAddress: line.toAddress ?? "",
      }))
    );
    setRemovedIds([]);
    setCreditOrdinary(false);
    setSegments(segmentRows(day, day.lunchMinutes));
    setOpen(true);
  }

  function segmentTitle(timeType: SegmentDraft["timeType"]) {
    if (timeType === "OVERTIME_50" || timeType === "OVERTIME_40") return t("colOt50");
    if (timeType === "OVERTIME_100" || timeType === "WEEKEND") return t("colOt100");
    return t("colWork");
  }

  function changeSegment(index: number, patch: Partial<SegmentDraft>) {
    setSegments((rows) => {
      const next = rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row));
      const current = next[index];
      if (!current || (!patch.clockFrom && !patch.clockTo)) return next;
      const from = parseClockToHours(current.clockFrom);
      const to = parseClockToHours(current.clockTo);
      const lunchMinutes = current.timeType === "NORMAL" ? Number(lunch) || 0 : 0;
      if (from != null && to != null) {
        next[index] = { ...current, hours: String(netWorkedHours(from, to, lunchMinutes)) };
      }
      const following = next[index + 1];
      if (patch.clockTo && following) {
        const followFrom = parseClockToHours(patch.clockTo);
        const followTo = parseClockToHours(following.clockTo);
        const followLunch = following.timeType === "NORMAL" ? Number(lunch) || 0 : 0;
        next[index + 1] = {
          ...following,
          clockFrom: patch.clockTo,
          hours:
            followFrom != null && followTo != null
              ? String(netWorkedHours(followFrom, followTo, followLunch))
              : following.hours,
        };
      }
      return next;
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" size="sm" variant="outline" className="bg-transparent" onClick={openEditor}>
        {t("editDay")}
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("editDay")}</DialogTitle>
          <DialogDescription>
            {day.userName} · {day.projectName}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>{t("project")}</Label>
            <select
              className="h-10 rounded-md border bg-transparent px-3 text-sm"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2 sm:max-w-xs">
            <Label>{t("lunch")}</Label>
            <Input
              inputMode="numeric"
              value={lunch}
              onChange={(e) => {
                const value = e.target.value;
                setLunch(value);
                setSegments((rows) =>
                  rows.map((row) => {
                    if (row.timeType !== "NORMAL") return row;
                    const from = parseClockToHours(row.clockFrom);
                    const to = parseClockToHours(row.clockTo);
                    if (from == null || to == null) return row;
                    return { ...row, hours: String(netWorkedHours(from, to, Number(value) || 0)) };
                  })
                );
              }}
            />
          </div>
          {segments.length > 0 ? (
            <div className="grid gap-3">
              {segments.map((segment, index) => (
                <div key={segment.timeType} className="grid gap-3 rounded-md border p-3">
                  <p className="text-sm font-medium">{segmentTitle(segment.timeType)}</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="grid gap-2">
                      <Label>{t("from")}</Label>
                      <Input type="time" value={segment.clockFrom} onChange={(e) => changeSegment(index, { clockFrom: e.target.value })} />
                    </div>
                    <div className="grid gap-2">
                      <Label>{t("to")}</Label>
                      <Input type="time" value={segment.clockTo} onChange={(e) => changeSegment(index, { clockTo: e.target.value })} />
                    </div>
                    <div className="grid gap-2">
                      <Label>{t("segmentHours")}</Label>
                      <Input
                        inputMode="decimal"
                        value={segment.hours}
                        onChange={(e) => changeSegment(index, { hours: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>{t("from")}</Label>
                <Input type="time" value={clockFrom} onChange={(e) => setClockFrom(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label>{t("to")}</Label>
                <Input type="time" value={clockTo} onChange={(e) => setClockTo(e.target.value)} />
              </div>
            </div>
          )}
          <div className="grid gap-2">
            <Label>{t("comment")}</Label>
            <Input value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>{t("activity")}</Label>
              <select
                className="h-10 rounded-md border bg-transparent px-3 text-sm"
                value={activityId}
                onChange={(e) => setActivityId(e.target.value)}
              >
                <option value="">{t("activity")}</option>
                {activities.map((activity) => (
                  <option key={activity.externalId} value={activity.externalId}>
                    {activity.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>{t("salaryType")}</Label>
              <select
                className="h-10 rounded-md border bg-transparent px-3 text-sm"
                value={salaryTypeId}
                onChange={(e) => setSalaryTypeId(e.target.value)}
              >
                <option value="">{t("salaryType")}</option>
                {salaryTypes.map((salary) => (
                  <option key={salary.externalId} value={salary.externalId}>
                    {salary.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={creditOrdinary}
              onChange={(e) => setCreditOrdinary(e.target.checked)}
            />
            <span>
              <span className="font-medium">{t("creditOrdinary")}</span>
              <span className="block text-xs text-muted-foreground">{t("creditOrdinaryHelp")}</span>
            </span>
          </label>
          {usage.length > 0 && (
            <div className="grid gap-3">
              <p className="text-sm font-medium">{t("usage")}</p>
              {usage
                .filter((line) => !removedIds.includes(line.id))
                .map((line) => (
                <div key={line.id} className="grid gap-3 rounded-md border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{line.productName}</p>
                      <p className="text-xs text-muted-foreground">
                        {line.kind === "KM"
                          ? line.isPrivateCar
                            ? t("drivingPrivate")
                            : t("drivingService")
                          : line.kind === "MACHINE"
                            ? t("kind.MACHINE")
                            : t("kind.PRODUCT")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="bg-transparent"
                      onClick={() => setRemovedIds((ids) => [...ids, line.id])}
                    >
                      {t("removeLine")}
                    </Button>
                  </div>
                  <div className={line.kind === "KM" ? "grid gap-3 sm:grid-cols-3" : "grid gap-3 sm:max-w-xs"}>
                    <div className="grid gap-2">
                      <Label>{line.kind === "KM" ? t("kilometers") : t("unit")}</Label>
                      <Input
                        inputMode="decimal"
                        value={line.quantity}
                        onChange={(e) =>
                          setUsage((rows) =>
                            rows.map((row) => (row.id === line.id ? { ...row, quantity: e.target.value } : row))
                          )
                        }
                      />
                    </div>
                    {line.kind === "KM" && (
                      <>
                        <div className="grid gap-2">
                          <Label>{t("fromAddress")}</Label>
                          <Input
                            value={line.fromAddress}
                            onChange={(e) =>
                              setUsage((rows) =>
                                rows.map((row) => (row.id === line.id ? { ...row, fromAddress: e.target.value } : row))
                              )
                            }
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>{t("toAddress")}</Label>
                          <Input
                            value={line.toAddress}
                            onChange={(e) =>
                              setUsage((rows) =>
                                rows.map((row) => (row.id === line.id ? { ...row, toAddress: e.target.value } : row))
                              )
                            }
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" className="bg-transparent" onClick={() => setOpen(false)}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              const res = await reviseApprovalDay({
                entryIds: day.entryIds,
                projectId,
                clockFrom: segments[0]?.clockFrom || clockFrom,
                clockTo: segments[segments.length - 1]?.clockTo || clockTo,
                lunchMinutes: Number(lunch),
                segments: segments.map((segment) => ({
                  timeType: segment.timeType,
                  hours: Number(segment.hours.replace(",", ".")),
                  clockFrom: segment.clockFrom,
                  clockTo: segment.clockTo,
                })),
                comment,
                billingActivityId: activityId || null,
                salaryTypeId: salaryTypeId || null,
                usage: usage
                  .filter((line) => !removedIds.includes(line.id))
                  .map((line) => ({
                    id: line.id,
                    quantity: Number(line.quantity.replace(",", ".")),
                    fromAddress: line.fromAddress,
                    toAddress: line.toAddress,
                  })),
                removeUsageIds: removedIds,
                creditOrdinarySurplus: creditOrdinary,
              });
              setSaving(false);
              toast({
                title: res.success ? t("saved") : res.error,
                variant: res.success ? "default" : "destructive",
              });
              if (res.success) {
                setOpen(false);
                await onSaved();
              }
            }}
          >
            {t("saveComment")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function localIso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthStartIso() {
  const date = new Date();
  return localIso(new Date(date.getFullYear(), date.getMonth(), 1));
}

function hoursLabel(value: number, locale: string) {
  return value.toLocaleString(locale === "en" ? "en-GB" : "nb-NO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}


function formatDay(value: string | Date, locale: string) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale === "en" ? "en-GB" : "nb-NO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function SyncIcon({ action, className }: { action: string; className?: string }) {
  if (action === "UPSERT_TIME" || action === "UPSERT_ABSENCE" || action === "DELETE_TIME") {
    return <Clock className={className} />;
  }
  if (action === "UPSERT_LINE" || action === "CREATE_INVOICE") {
    return <Package className={className} />;
  }
  if (action === "CREATE_PROJECT" || action === "UPDATE_PROJECT") {
    return <FolderKanban className={className} />;
  }
  return <RefreshCw className={className} />;
}

export function TimesheetApprovalQueue() {
  const t = useTranslations("timesheet");
  const locale = useLocale();
  const { toast } = useToast();
  const [data, setData] = useState<QueuePayload | null>(null);
  const [jobs, setJobs] = useState<SyncLogItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [from, setFrom] = useState(monthStartIso);
  const [to, setTo] = useState(() => localIso(new Date()));
  const [query, setQuery] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [hideApproved, setHideApproved] = useState(true);
  const [hourFilter, setHourFilter] = useState<ApprovalHourFilter>("all");
  const [activityFilter, setActivityFilter] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const pageSize = 50;

  async function reload() {
    const [queue, log] = await Promise.all([
      listTimesheetApprovalQueue({ from, to }),
      listAccountingSyncLog(),
    ]);
    setData(queue);
    setJobs(log);
    setSelected([]);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([listTimesheetApprovalQueue({ from, to }), listAccountingSyncLog()]).then(([queue, log]) => {
      if (cancelled) return;
      setData(queue);
      setJobs(log);
      setSelected([]);
      setPage(0);
    });
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  if (!data) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;

  const days = groupApprovalDays(data.entries, data.usage ?? []);
  const employees = [...new Map(days.map((day) => [day.userId, day.userName])).entries()];
  const filtered = days.filter((day) => {
    if (hideApproved && (day.status === "APPROVED" || day.status === "SYNCED")) return false;
    if (employeeId && day.userId !== employeeId) return false;
    if (projectFilter && day.projectId !== projectFilter) return false;
    if (!matchesApprovalFilter(day, hourFilter, activityFilter)) return false;
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return true;
    const main = day.parentName ?? day.projectName;
    const sub = day.parentName ? day.projectName : "";
    const hay = [day.userName, main, sub, day.comment ?? "", day.date].join(" ").toLowerCase();
    return words.every((word) => hay.includes(word));
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const totalHours = filtered.reduce((sum, day) => {
    if (hourFilter === "work") return sum + day.normal;
    if (hourFilter === "overtime") return sum + day.ot50 + day.ot100;
    return sum + day.normal + day.ot50 + day.ot100;
  }, 0);
  const pauseHours = filtered.reduce((sum, day) => sum + day.lunchMinutes, 0) / 60;
  const waiting = filtered.filter((day) => day.status === "SUBMITTED" || day.status === "SYNC_ERROR").length;
  const selectedDays = filtered.filter((day) => selected.includes(day.key));
  const selectedIds = selectedDays
    .filter((day) => day.status === "SUBMITTED" || day.status === "SYNC_ERROR")
    .flatMap((day) => day.entryIds);
  const allVisibleSelected = visible.length > 0 && visible.every((day) => selected.includes(day.key));

  const okCount = jobs.filter((job) => job.status === "SYNCED").length;
  const pendingCount = jobs.filter((job) => job.status === "PENDING").length;
  const errorCount = jobs.filter((job) => job.status === "ERROR").length;

  function actionLabel(action: string) {
    return SYNC_ACTIONS.includes(action as (typeof SYNC_ACTIONS)[number])
      ? t(`syncActions.${action as (typeof SYNC_ACTIONS)[number]}`)
      : action;
  }

  function actionHelp(action: string) {
    return SYNC_ACTIONS.includes(action as (typeof SYNC_ACTIONS)[number])
      ? t(`syncActionHelp.${action as (typeof SYNC_ACTIONS)[number]}`)
      : "";
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("tabs.approval")}</CardTitle>
          <CardDescription>{t("approvalHelp")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-xs">{t("approvalFrom")}</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("approvalTo")}</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
            </div>
            <div className="relative min-w-[16rem] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder={t("approvalSearch")}
                className="pl-9"
              />
            </div>
            <select
              className="h-10 rounded-md border bg-transparent px-2 text-sm"
              value={employeeId}
              onChange={(e) => {
                setEmployeeId(e.target.value);
                setPage(0);
              }}
            >
              <option value="">{t("approvalAllEmployees")}</option>
              {employees.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border bg-transparent px-2 text-sm"
              value={projectFilter}
              onChange={(e) => {
                setProjectFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">{t("approvalAllProjects")}</option>
              {(data.projects ?? []).map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border bg-transparent px-2 text-sm"
              value={hourFilter}
              onChange={(e) => {
                setHourFilter(e.target.value as ApprovalHourFilter);
                setPage(0);
              }}
            >
              <option value="all">{t("approvalAllHours")}</option>
              <option value="work">{t("colWork")}</option>
              <option value="overtime">{t("approvalOvertime")}</option>
              <option value="allowance">{t("colExtra")}</option>
              <option value="order">{t("approvalOrder")}</option>
            </select>
            <select
              className="h-10 rounded-md border bg-transparent px-2 text-sm"
              value={activityFilter}
              onChange={(e) => {
                setActivityFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">{t("approvalAllActivities")}</option>
              {(data.activities ?? []).map((activity) => (
                <option key={activity.externalId} value={activity.externalId}>{activity.name}</option>
              ))}
            </select>
            <label className="flex h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={hideApproved}
                onChange={(e) => {
                  setHideApproved(e.target.checked);
                  setPage(0);
                }}
              />
              {t("hideApproved")}
            </label>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("approvalSummary", {
              hours: hoursLabel(totalHours, locale),
              pause: hoursLabel(pauseHours, locale),
              projects: new Set(filtered.map((day) => day.projectId)).size,
              employees: new Set(filtered.map((day) => day.userId)).size,
              waiting,
            })}
          </p>
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("emptyQueue")}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {t("approvalShowing", {
                    shown: visible.length,
                    total: filtered.length,
                  })}
                </p>
                <Button
                  size="sm"
                  disabled={selectedIds.length === 0 || busyId === "selected"}
                  onClick={async () => {
                    setBusyId("selected");
                    const res = await approveTimesheetEntries(selectedIds);
                    toast({ title: res.success ? t("approved") : res.error });
                    await reload();
                    setBusyId(null);
                  }}
                >
                  {t("approveSelected")}
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="w-8 py-2 pr-2">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={(e) => {
                            const keys = visible.map((day) => day.key);
                            setSelected((current) =>
                              e.target.checked
                                ? [...new Set([...current, ...keys])]
                                : current.filter((key) => !keys.includes(key))
                            );
                          }}
                        />
                      </th>
                      <th className="py-2 pr-3">{t("colDate")}</th>
                      <th className="py-2 pr-3">{t("colName")}</th>
                      <th className="py-2 pr-3">{t("project")}</th>
                      <th className="py-2 pr-3">{t("colSubproject")}</th>
                      <th className="py-2 pr-3">{t("colTime")}</th>
                      <th className="py-2 pr-3">{t("colWork")}</th>
                      <th className="py-2 pr-3">{t("colPause")}</th>
                      <th className="py-2 pr-3">{t("colOt50")}</th>
                      <th className="py-2 pr-3">{t("colOt100")}</th>
                      <th className="py-2 pr-3">{t("colPayCategory")}</th>
                      <th className="py-2 pr-3">{t("colExtra")}</th>
                      <th className="py-2 pr-3">{t("colComment")}</th>
                      <th className="py-2 pr-3">{t("colStatus")}</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((day, index) => {
                      const main = day.parentName ?? day.projectName;
                      const sub = day.parentName ? day.projectName : "";
                      const order = approvalOrderLabel(day.usage);
                      const canAct = day.status === "SUBMITTED" || day.status === "SYNC_ERROR";
                      const week = isoWeekNumber(day.date);
                      const previousWeek = index > 0 ? isoWeekNumber(visible[index - 1]?.date ?? day.date) : 0;
                      return (
                        <Fragment key={day.key}>
                        {week !== previousWeek && (
                          <tr className="bg-muted/50">
                            <td colSpan={15} className="py-2 pr-3 font-medium">{t("weekLabel", { week })}</td>
                          </tr>
                        )}
                        <tr className="border-b align-top">
                          <td className="py-2 pr-2">
                            <input
                              type="checkbox"
                              checked={selected.includes(day.key)}
                              onChange={(e) =>
                                setSelected((current) =>
                                  e.target.checked ? [...current, day.key] : current.filter((key) => key !== day.key)
                                )
                              }
                            />
                          </td>
                          <td className="py-2 pr-3 whitespace-nowrap">{formatDay(day.date, locale)}</td>
                          <td className="py-2 pr-3">{day.userName}</td>
                          <td className="py-2 pr-3">
                            {main}
                            {order && (
                              <p className="text-xs text-muted-foreground" title={order}>
                                {t("productCount", {
                                  count: day.usage.filter((line) => line.kind === "PRODUCT" || line.kind === "MACHINE").length,
                                })}
                              </p>
                            )}
                          </td>
                          <td className="py-2 pr-3">{sub}</td>
                          <td className="py-2 pr-3 whitespace-nowrap">
                            {day.clockFrom ? `${day.clockFrom}–${day.clockTo}` : ""}
                            {serviceDrivingKm(day.usage) > 0 && (
                              <p className="text-xs text-muted-foreground">
                                {t("serviceDriving", { km: hoursLabel(serviceDrivingKm(day.usage), locale) })}
                              </p>
                            )}
                          </td>
                          <td className="py-2 pr-3">{hoursLabel(day.normal, locale)}</td>
                          <td className="py-2 pr-3">{day.lunchMinutes ? hoursLabel(day.lunchMinutes / 60, locale) : ""}</td>
                          <td className="py-2 pr-3">{day.ot50 ? hoursLabel(day.ot50, locale) : ""}</td>
                          <td className="py-2 pr-3">{day.ot100 ? hoursLabel(day.ot100, locale) : ""}</td>
                          <td className="py-2 pr-3">{day.payCategoryLabel}</td>
                          <td className="py-2 pr-3">{approvalSupplementLabel(day.usage)}</td>
                          <td className="max-w-[16rem] py-2 pr-3">{day.comment}</td>
                          <td className="py-2 pr-3">
                            <Badge variant="outline" className="bg-transparent">
                              {t(`status.${APPROVAL_STATUS_KEY[day.status] ?? "submitted"}`)}
                            </Badge>
                          </td>
                          <td className="py-2">
                            {canAct && (
                              <div className="flex flex-col items-start gap-2">
                                <ApprovalDayEditor
                                  day={day}
                                  projects={data.projects ?? []}
                                  activities={data.activities ?? []}
                                  salaryTypes={data.salaryTypes ?? []}
                                  onSaved={reload}
                                />
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="bg-transparent"
                                  disabled={busyId === day.key}
                                  onClick={async () => {
                                    const reason = window.prompt(t("rejectReason")) ?? "";
                                    if (!reason) return;
                                    setBusyId(day.key);
                                    for (const id of day.entryIds) await rejectTimesheetEntry(id, reason);
                                    await reload();
                                    setBusyId(null);
                                  }}
                                >
                                  {t("reject")}
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="bg-transparent"
                  disabled={safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  {t("pagePrev")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="bg-transparent"
                  disabled={safePage >= pageCount - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  {t("pageNext")}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("syncLog")}</CardTitle>
          <CardDescription>{t("syncHelp")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {jobs.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("syncEmpty")}</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {t("syncCounts", { ok: okCount, pending: pendingCount, error: errorCount })}
              </p>
              <ul className="space-y-2">
                {jobs.map((job) => {
                  const statusKey =
                    job.status === "SYNCED" || job.status === "PENDING" || job.status === "ERROR"
                      ? job.status
                      : "IDLE";
                  return (
                    <li
                      key={job.id}
                      className="flex items-start justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border",
                            job.status === "ERROR" && "border-destructive/40 text-destructive",
                            job.status === "SYNCED" && "border-emerald-500/30 text-emerald-700 dark:text-emerald-400",
                            job.status === "PENDING" && "border-border text-muted-foreground"
                          )}
                          aria-hidden
                        >
                          {job.status === "ERROR" ? (
                            <AlertCircle className="h-4 w-4" />
                          ) : job.status === "SYNCED" ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <SyncIcon action={job.action} className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium leading-none">{actionLabel(job.action)}</p>
                            <Badge
                              variant="outline"
                              className={cn(
                                "bg-transparent",
                                job.status === "ERROR" && "border-destructive/40 text-destructive",
                                job.status === "SYNCED" && "border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                              )}
                            >
                              {t(`syncStatus.${statusKey}`)}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {job.subject || actionHelp(job.action)}
                          </p>
                          {job.errorTitle && (
                            <p className="text-sm text-destructive">{job.errorTitle}</p>
                          )}
                          {job.errorHint && (
                            <p className="text-xs text-muted-foreground">{job.errorHint}</p>
                          )}
                          <p className="text-xs text-muted-foreground">{formatDay(job.createdAt, locale)}</p>
                        </div>
                      </div>
                      {job.canRetry && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-transparent shrink-0"
                          disabled={busyId === job.id}
                          onClick={async () => {
                            setBusyId(job.id);
                            const res = await retryAccountingSyncJob(job.id);
                            if (!res.success) toast({ title: res.error });
                            await reload();
                            setBusyId(null);
                          }}
                        >
                          {busyId === job.id ? t("syncRetrying") : t("retry")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
