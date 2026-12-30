"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VoiceTextarea } from "@/components/ai/voice-textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MapPin, Calendar, CheckCircle2, Edit, Trash2, ExternalLink, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { enUS, nb } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { displayedFindingStatus } from "@/lib/inspection-finding-status";
import { imagesFromInspectionFindings } from "@/lib/inspection-image-keys";
import { moveInspectionFindingCheckpoint } from "@/server/actions/inspection.actions";
import { resolveCheckpointFieldId } from "@/features/inspections/lib/move-checkpoint";
import { ImageGallery } from "@/components/shared/image-gallery";

async function refreshInspectionFindings(
  queryClient: ReturnType<typeof useQueryClient>,
  router: ReturnType<typeof useRouter>,
  inspectionId: string,
) {
  await queryClient.invalidateQueries({ queryKey: ["inspections", inspectionId] });
  router.refresh();
}

interface Finding {
  id: string;
  title: string;
  description: string;
  severity: number;
  location: string | null;
  status: string;
  dueDate: Date | null;
  resolvedAt: Date | null;
  resolutionNotes: string | null;
  imageKeys: string | null;
  inspectionId: string;
  linkedMeasureId: string | null;
  linkedMeasure: { id: string; title: string; status: string } | null;
  linkedIncidentId: string | null;
  linkedIncident: {
    id: string;
    avviksnummer: string | null;
    status: string;
    stage: string;
    description: string;
  } | null;
  checklistFieldId: string | null;
}

interface CheckpointOption {
  id: string;
  label: string;
}

interface InspectionFindingListProps {
  findings: Finding[];
  inspectionId: string;
  checkpoints?: CheckpointOption[];
}

function getSeverityBadge(severity: number, t: ReturnType<typeof useTranslations>) {
  const config: Record<number, { className: string; label: string }> = {
    1: { className: "bg-blue-100 text-blue-900 border-blue-200", label: t("severity.low") },
    2: { className: "bg-green-100 text-green-900 border-green-200", label: t("severity.moderate") },
    3: { className: "bg-yellow-100 text-yellow-900 border-yellow-200", label: t("severity.significant") },
    4: { className: "bg-orange-100 text-orange-900 border-orange-200", label: t("severity.serious") },
    5: { className: "bg-red-100 text-red-900 border-red-200", label: t("severity.critical") },
  };
  const severityConfig = config[severity] || config[1];
  return <Badge className={severityConfig.className}>{severityConfig.label}</Badge>;
}

function getStatusBadge(status: string, t: ReturnType<typeof useTranslations>) {
  const config: Record<string, { className: string; label: string }> = {
    OPEN: { className: "bg-red-100 text-red-900 border-red-200", label: t("status.open") },
    IN_PROGRESS: { className: "bg-yellow-100 text-yellow-900 border-yellow-200", label: t("status.inProgress") },
    RESOLVED: { className: "bg-green-100 text-green-900 border-green-200", label: t("status.resolved") },
    CLOSED: { className: "bg-gray-100 text-gray-900 border-gray-200", label: t("status.closed") },
  };
  return <Badge className={config[status]?.className || config.OPEN.className}>
    {config[status]?.label || status}
  </Badge>;
}

function getMeasureStatusBadge(status: string) {
  const config: Record<string, { className: string; label: string }> = {
    PENDING: { className: "bg-yellow-100 text-yellow-900 border-yellow-200", label: "Venter" },
    IN_PROGRESS: { className: "bg-blue-100 text-blue-900 border-blue-200", label: "Pågår" },
    COMPLETED: { className: "bg-green-100 text-green-900 border-green-200", label: "Fullført" },
    CANCELLED: { className: "bg-gray-100 text-gray-900 border-gray-200", label: "Avbrutt" },
  };
  const c = config[status] || config.PENDING;
  return <Badge className={c.className}>{c.label}</Badge>;
}


function ReportFindingAsIncidentButton({ finding }: { finding: Finding }) {
  const t = useTranslations("dashboardInspectionComponents.findingList");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/inspections/findings/${finding.id}/incident`, {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || t("errors.reportIncident"));
      }
      toast({
        title: t("toasts.reportedIncident.title"),
        description: t("toasts.reportedIncident.description"),
      });
      await refreshInspectionFindings(queryClient, router, finding.inspectionId);
    } catch (error: unknown) {
      toast({
        title: t("toasts.error.title"),
        description: error instanceof Error ? error.message : t("errors.reportIncident"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={() => void handleClick()} disabled={loading}>
      <AlertTriangle className="mr-2 h-4 w-4" />
      {loading ? t("actions.reportingIncident") : t("actions.reportIncident")}
    </Button>
  );
}

function UpdateFindingStatusDialog({ finding }: { finding: Finding }) {
  const t = useTranslations("dashboardInspectionComponents.findingList");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = {
      status: formData.get("status") as string,
      resolutionNotes: formData.get("resolutionNotes") as string,
    };
    const closingWithoutIncident =
      !finding.linkedIncidentId && (data.status === "RESOLVED" || data.status === "CLOSED");
    if (closingWithoutIncident && !data.resolutionNotes.trim()) {
      toast({
        title: t("toasts.error.title"),
        description: t("errors.resolutionRequired"),
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/inspections/findings/${finding.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || t("errors.update"));
      }

      toast({
        title: t("toasts.updated.title"),
        description: t("toasts.updated.description"),
      });

      setOpen(false);
      await refreshInspectionFindings(queryClient, router, finding.inspectionId);
    } catch (error: any) {
      toast({
        title: t("toasts.error.title"),
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Edit className="mr-2 h-4 w-4" />
          {t("actions.update")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("updateDialog.title")}</DialogTitle>
          <DialogDescription>{t("updateDialog.description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="status">{t("labels.status")}</Label>
            <Select name="status" defaultValue={displayedFindingStatus(finding.status, finding.linkedIncident?.status)} required>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="OPEN">{t("status.open")}</SelectItem>
                <SelectItem value="IN_PROGRESS">{t("status.inProgress")}</SelectItem>
                <SelectItem value="RESOLVED">{t("status.resolved")}</SelectItem>
                <SelectItem value="CLOSED">{t("status.closed")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="resolutionNotes">{t("labels.resolutionNotes")}</Label>
            <VoiceTextarea
              id="resolutionNotes"
              name="resolutionNotes"
              defaultValue={finding.resolutionNotes || ""}
              placeholder={t("placeholders.resolutionNotes")}
              rows={4}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              {t("actions.cancel")}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t("actions.saving") : t("actions.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InspectionFindingList({
  findings,
  inspectionId,
  checkpoints = [],
}: InspectionFindingListProps) {
  const t = useTranslations("dashboardInspectionComponents.findingList");
  const locale = useLocale();
  const dateLocale = locale === "en" ? enUS : nb;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  async function handleCheckpointChange(finding: Finding, fieldId: string) {
    setMovingId(finding.id);
    try {
      const result = await moveInspectionFindingCheckpoint(finding.id, fieldId);
      if (!result.success) {
        throw new Error(result.error);
      }
      toast({
        title: "Sjekkpunkt endret",
        description: "Avviket er knyttet til det valgte punktet. Vernerunden er fortsatt ferdig.",
      });
      await refreshInspectionFindings(queryClient, router, inspectionId);
    } catch (error: unknown) {
      toast({
        title: "Kunne ikke endre sjekkpunkt",
        description: error instanceof Error ? error.message : "Prøv igjen.",
        variant: "destructive",
      });
    } finally {
      setMovingId(null);
    }
  }

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(t("confirmDelete", { title }))) {
      return;
    }

    setDeletingId(id);

    try {
      const response = await fetch(`/api/inspections/findings/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(t("errors.delete"));
      }

      toast({
        title: t("toasts.deleted.title"),
      });

      await refreshInspectionFindings(queryClient, router, inspectionId);
    } catch (error: any) {
      toast({
        title: t("toasts.error.title"),
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (findings.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {findings.map((finding) => {
        const images = imagesFromInspectionFindings([finding]);
        const shownStatus = displayedFindingStatus(finding.status, finding.linkedIncident?.status);
        
        return (
          <Card key={finding.id} className={`border-l-4 ${shownStatus === "CLOSED" || shownStatus === "RESOLVED" ? "border-l-gray-300" : "border-l-orange-500"}`}>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <CardTitle className="text-lg">{finding.title}</CardTitle>
                  {finding.location && (
                    <p className="text-sm text-muted-foreground mt-1">
                      <MapPin className="inline h-3 w-3 mr-1" />
                      {finding.location}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-2 items-end">
                  {getSeverityBadge(finding.severity, t)}
                  {getStatusBadge(shownStatus, t)}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">{t("labels.description")}</p>
                <p className="text-sm whitespace-pre-wrap">{finding.description}</p>
              </div>

              {checkpoints.length > 0 && (
                <div className="space-y-1">
                  <Label htmlFor={`checkpoint-${finding.id}`}>Sjekkpunkt</Label>
                  <Select
                    value={
                      resolveCheckpointFieldId({
                        storedFieldId: finding.checklistFieldId,
                        incidentDescription: finding.linkedIncident?.description,
                        fields: checkpoints,
                      }) ?? undefined
                    }
                    disabled={movingId === finding.id}
                    onValueChange={(value) => void handleCheckpointChange(finding, value)}
                  >
                    <SelectTrigger id={`checkpoint-${finding.id}`}>
                      <SelectValue placeholder="Velg sjekkpunkt" />
                    </SelectTrigger>
                    <SelectContent>
                      {checkpoints.map((checkpoint) => (
                        <SelectItem key={checkpoint.id} value={checkpoint.id}>
                          {checkpoint.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Vernerunden er ferdig. Her flytter du avviket til riktig punkt.
                  </p>
                </div>
              )}

              {images.length > 0 && (
                <ImageGallery
                  images={images.map((image) => ({ ...image, alt: t("imageAlt") }))}
                />
              )}

              {finding.resolutionNotes && (
                <div className="pt-3 border-t">
                  <p className="text-sm font-medium text-muted-foreground mb-1">{t("labels.solution")}</p>
                  <p className="text-sm whitespace-pre-wrap text-green-800">
                    {finding.resolutionNotes}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t">
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {finding.dueDate && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>{t("deadline", { date: format(new Date(finding.dueDate), "d. MMM yyyy", { locale: dateLocale }) })}</span>
                    </div>
                  )}

                  {finding.resolvedAt && (
                    <div className="flex items-center gap-2 text-green-600">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t("resolved", { date: format(new Date(finding.resolvedAt), "d. MMM yyyy", { locale: dateLocale }) })}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {finding.linkedIncident ? (
                    <Link href={`/dashboard/incidents/${finding.linkedIncident.id}`}>
                      <Button variant="outline" size="sm" className="gap-2">
                        <AlertTriangle className="h-4 w-4" />
                        {t("actions.goToIncident")}
                        {finding.linkedIncident.avviksnummer && (
                          <Badge variant="outline" className="font-mono text-xs">
                            {finding.linkedIncident.avviksnummer}
                          </Badge>
                        )}
                        {getStatusBadge(finding.linkedIncident.status === "CLOSED" ? "CLOSED" : finding.linkedIncident.status === "ACTION_TAKEN" ? "IN_PROGRESS" : "OPEN", t)}
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Badge variant="outline">{t("badges.remediation")}</Badge>
                      <ReportFindingAsIncidentButton finding={finding} />
                    </>
                  )}
                  {!finding.linkedIncident && finding.linkedMeasure ? (
                    <Link href={`/dashboard/measures/${finding.linkedMeasure.id}`}>
                      <Button variant="outline" size="sm" className="gap-2">
                        <ExternalLink className="h-4 w-4" />
                        {finding.linkedMeasure.title}
                        {getMeasureStatusBadge(finding.linkedMeasure.status)}
                      </Button>
                    </Link>
                  ) : null}
                  <UpdateFindingStatusDialog finding={finding} />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(finding.id, finding.title)}
                    disabled={deletingId === finding.id}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {t("actions.delete")}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

