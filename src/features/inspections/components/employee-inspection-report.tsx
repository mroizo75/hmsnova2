import Link from "next/link";
import { format } from "date-fns";
import { enUS, nb } from "date-fns/locale";
import { ArrowLeft, Calendar, Download, MapPin, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageGallery } from "@/components/shared/image-gallery";
import { displayedFindingStatus } from "@/lib/inspection-finding-status";
import { inspectionImageSrc, isInspectionImageKey } from "@/lib/inspection-image-keys";
import { isFormImageKey, parseFormFileKeys } from "@/lib/form-file-keys";

type ReportField = {
  id: string;
  label: string;
  fieldType: string;
};

type ReportFieldValue = {
  fieldId: string;
  value: string | null;
  fileKey: string | null;
};

type ReportFinding = {
  id: string;
  title: string;
  description: string;
  status: string;
  location: string | null;
  resolutionNotes: string | null;
  linkedIncident: { id: string; avviksnummer: string | null; status: string } | null;
};

export type EmployeeInspectionReportData = {
  title: string;
  status: string;
  scheduledDate: Date;
  completedDate: Date | null;
  location: string | null;
  description: string | null;
  conductedByName: string;
  participantNames: string[];
  formTemplate: {
    id: string;
    title: string;
    description: string | null;
    fields: ReportField[];
  } | null;
  formSubmission: {
    id: string;
    status: string;
    metadata: string | null;
    fieldValues: ReportFieldValue[];
  } | null;
  findings: ReportFinding[];
};

function parseFieldComments(metadata: string | null): Record<string, string> {
  if (!metadata) return {};
  try {
    const parsed = JSON.parse(metadata) as { fieldComments?: unknown };
    if (!parsed.fieldComments || typeof parsed.fieldComments !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed.fieldComments as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim().length > 0,
      ),
    );
  } catch {
    return {};
  }
}

function parseInspectionImageKeys(metadata: string | null): string[] {
  if (!metadata) return [];
  try {
    const parsed = JSON.parse(metadata) as { inspectionImageKeys?: unknown };
    if (!Array.isArray(parsed.inspectionImageKeys)) return [];
    return parsed.inspectionImageKeys.filter(isInspectionImageKey);
  } catch {
    return [];
  }
}

export function EmployeeInspectionReport({
  data,
  locale,
  labels,
}: {
  data: EmployeeInspectionReportData;
  locale: string;
  labels: {
    back: string;
    completed: string;
    cancelled: string;
    downloadPdf: string;
    unanswered: string;
    comment: string;
    images: string;
    findings: string;
    noFindings: string;
    location: string;
    responsible: string;
    participants: string;
    scheduledDate: string;
    notCompleted: string;
    openFinding: string;
    remediation: string;
    findingOpen: string;
    findingInProgress: string;
    findingResolved: string;
    findingClosed: string;
  };
}) {
  const dateLocale = locale === "en" ? enUS : nb;
  const comments = parseFieldComments(data.formSubmission?.metadata ?? null);
  const imageKeys = parseInspectionImageKeys(data.formSubmission?.metadata ?? null);
  const submitted = Boolean(data.formSubmission && data.formSubmission.status !== "DRAFT");
  const statusLabel = data.status === "CANCELLED" ? labels.cancelled : labels.completed;

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" asChild className="mb-4 bg-transparent">
          <Link href="/ansatt/vernerunder">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {labels.back}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{data.title}</h1>
            {data.formTemplate?.title ? (
              <p className="text-sm text-muted-foreground">{data.formTemplate.title}</p>
            ) : null}
          </div>
          <Badge className={data.status === "CANCELLED" ? "bg-gray-100 text-gray-600" : "bg-green-100 text-green-800"}>
            {statusLabel}
          </Badge>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4 text-sm">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span>
              {labels.scheduledDate}:{" "}
              {format(data.completedDate ?? data.scheduledDate, "d. MMMM yyyy", { locale: dateLocale })}
            </span>
          </div>
          {data.location ? (
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span>
                {labels.location}: {data.location}
              </span>
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <span>
              {labels.responsible}: {data.conductedByName}
            </span>
          </div>
          {data.participantNames.length > 0 ? (
            <p>
              {labels.participants}: {data.participantNames.join(", ")}
            </p>
          ) : null}
          {data.description ? <p className="whitespace-pre-wrap text-muted-foreground">{data.description}</p> : null}
        </CardContent>
      </Card>

      {!submitted ? (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">{labels.notCompleted}</CardContent>
        </Card>
      ) : (
        <>
          {data.formTemplate ? (
            <Card>
              <CardHeader>
                <CardTitle>{data.formTemplate.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.formTemplate.fields
                  .filter((field) => field.fieldType !== "SECTION_HEADER" && field.fieldType !== "IMAGE")
                  .map((field) => {
                    const value = data.formSubmission?.fieldValues.find((item) => item.fieldId === field.id);
                    const fileKeys = parseFormFileKeys(value?.fileKey);
                    return (
                      <div key={field.id} className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">{field.label}</p>
                        {fileKeys.length > 0 ? (
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {fileKeys.map((fileKey) =>
                              isFormImageKey(fileKey) ? (
                                <a key={fileKey} href={`/api/files/${fileKey}`} target="_blank" rel="noopener noreferrer">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={`/api/files/${fileKey}`}
                                    alt={field.label}
                                    className="h-24 w-full rounded border object-cover"
                                  />
                                </a>
                              ) : (
                                <a
                                  key={fileKey}
                                  href={`/api/files/${fileKey}`}
                                  className="text-sm text-primary underline"
                                >
                                  {fileKey.split("/").pop()}
                                </a>
                              ),
                            )}
                          </div>
                        ) : (
                          <p className="text-sm">{value?.value || labels.unanswered}</p>
                        )}
                        {comments[field.id] ? (
                          <p className="text-sm text-muted-foreground">
                            {labels.comment}: {comments[field.id]}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                {imageKeys.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{labels.images}</p>
                    <ImageGallery
                      images={imageKeys.map((key) => ({
                        key,
                        src: inspectionImageSrc(key),
                        alt: labels.images,
                      }))}
                    />
                  </div>
                ) : null}
                {data.formTemplate && data.formSubmission ? (
                  <Button variant="outline" size="sm" asChild className="bg-transparent">
                    <a
                      href={`/api/forms/${data.formTemplate.id}/submissions/${data.formSubmission.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      {labels.downloadPdf}
                    </a>
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>{labels.findings}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.findings.length === 0 ? (
                <p className="text-sm text-muted-foreground">{labels.noFindings}</p>
              ) : (
                data.findings.map((finding) => {
                  const status = displayedFindingStatus(finding.status, finding.linkedIncident?.status);
                  const statusLabel =
                    status === "IN_PROGRESS"
                      ? labels.findingInProgress
                      : status === "RESOLVED"
                        ? labels.findingResolved
                        : status === "CLOSED"
                          ? labels.findingClosed
                          : labels.findingOpen;
                  return (
                    <div key={finding.id} className="rounded-md border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{finding.title}</p>
                        <Badge variant="outline">{statusLabel}</Badge>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm">{finding.description}</p>
                      {finding.location ? (
                        <p className="mt-1 text-sm text-muted-foreground">{finding.location}</p>
                      ) : null}
                      {finding.linkedIncident ? (
                        <Link
                          href={`/ansatt/avvik/${finding.linkedIncident.id}`}
                          className="mt-2 inline-block text-sm underline"
                        >
                          {labels.openFinding}
                          {finding.linkedIncident.avviksnummer ? ` ${finding.linkedIncident.avviksnummer}` : ""}
                        </Link>
                      ) : (
                        <p className="mt-2 text-sm text-muted-foreground">{labels.remediation}</p>
                      )}
                      {finding.resolutionNotes ? (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-green-800">
                          {finding.resolutionNotes}
                        </p>
                      ) : null}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
