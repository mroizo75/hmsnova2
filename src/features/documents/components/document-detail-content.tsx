"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Clock, CheckCircle2, Calendar, User, Tag, Download, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { getPermissions } from "@/lib/permissions";
import { ownerDisplayName } from "@/lib/document-approvals";
import { DocumentSignatureSection } from "@/features/documents/components/document-signature-section";
import { DocumentConfirmReadButton } from "@/features/documents/components/document-confirm-read-button";
import { fetchDocumentDetail } from "@/server/queries/document.queries";
import { approveDocument } from "@/server/actions/document.actions";
import { SourceRiskAssessmentCard } from "@/features/risks/components/source-risk-assessment-card";

type DocumentDetailData = NonNullable<Awaited<ReturnType<typeof fetchDocumentDetail>>>;

function formatDate(date: string | Date | null | undefined, locale: string, fallback: string) {
  if (!date) return fallback;
  return new Date(date).toLocaleDateString(locale === "en" ? "en-US" : "nb-NO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function getStatusColor(status: string) {
  switch (status) {
    case "DRAFT":
      return "bg-gray-100 text-gray-800";
    case "UNDER_REVIEW":
      return "bg-yellow-100 text-yellow-800";
    case "APPROVED":
      return "bg-green-100 text-green-800";
    case "OBSOLETE":
      return "bg-red-100 text-red-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

interface DocumentDetailContentProps {
  initialData: DocumentDetailData;
  locale: string;
  kindLabels: Record<string, string>;
}

export function DocumentDetailContent({ initialData, locale, kindLabels }: DocumentDetailContentProps) {
  const t = useTranslations("dashboardDocumentDetailPage");

  const { data } = useQuery({
    queryKey: ["documents", initialData.document.id],
    queryFn: () => fetchDocumentDetail(initialData.document.id),
    initialData,
  });

  if (!data) return null;

  const { document, currentUserId, userRole, confirmationStatus, myConfirmation } = data;
  const permissions = getPermissions(userRole as any);
  const router = useRouter();
  const { toast } = useToast();
  const [approving, setApproving] = useState(false);
  const ownerName = ownerDisplayName(document.owner);
  const waitingOnYou = document.owner?.id === currentUserId;
  const mayApprove = permissions.canApproveDocuments || waitingOnYou;

  const statusLabels: Record<string, string> = {
    DRAFT: t("status.draft"),
    UNDER_REVIEW: t("status.underReview"),
    APPROVED: t("status.approved"),
    OBSOLETE: t("status.obsolete"),
  };

  const handleApprove = async () => {
    setApproving(true);
    const result = await approveDocument({ id: document.id, approvedBy: currentUserId });
    if (result.success) {
      toast({ title: "Dokument godkjent", description: `«${document.title}» er nå aktivert.` });
      router.refresh();
    } else {
      toast({ variant: "destructive", title: "Godkjenning feilet", description: result.error || "Kunne ikke godkjenne" });
    }
    setApproving(false);
  };

  return (
    <>
      {document.status === "DRAFT" && (
        <Card className="border-amber-300 bg-amber-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t("pending.title")}</CardTitle>
            <CardDescription>
              {waitingOnYou
                ? t("pending.waitingOnYou")
                : ownerName
                  ? t("pending.waitingOn", { name: ownerName })
                  : t("pending.unassigned")}
            </CardDescription>
          </CardHeader>
          {mayApprove && (
            <CardContent>
              <Button onClick={handleApprove} disabled={approving}>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                {t("pending.approve")}
              </Button>
            </CardContent>
          )}
        </Card>
      )}

      <section id="versjonshistorikk">
        <Card>
          <CardHeader>
            <CardTitle>{t("history.title")}</CardTitle>
            <CardDescription>{t("history.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            {document.versions && document.versions.length > 0 ? (
              <div className="space-y-3">
                {document.versions.map((version: any) => {
                  const isCurrent = version.version === document.version;
                  return (
                    <div
                      key={version.id}
                      className="flex flex-col gap-3 border rounded-lg p-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{t("version", { version: version.version })}</p>
                          {isCurrent && <Badge>{t("history.current")}</Badge>}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(version.createdAt, locale, t("dash"))}
                          {version.uploadedBy
                            ? ` · ${t("history.uploadedBy", { name: version.uploadedBy })}`
                            : ""}
                        </p>
                        {version.changeComment && (
                          <p className="text-sm">
                            <span className="font-medium">{t("history.comment")}: </span>
                            {version.changeComment}
                          </p>
                        )}
                      </div>
                      <Button variant="outline" size="sm" className="shrink-0 bg-transparent" asChild>
                        <a href={`/api/documents/versions/${version.id}/download`} download>
                          <Download className="h-4 w-4 mr-2" />
                          {t("history.download")}
                        </a>
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t("history.empty")}</p>
            )}
          </CardContent>
        </Card>
      </section>

      <SourceRiskAssessmentCard
        sourceType="DOCUMENT"
        sourceId={document.id}
        heading="Risikovurdering"
        description="Dokumentet kan tas inn i risikovurderingen når det er relevant for kartleggingen, jf. internkontrollforskriften § 5 nr. 6."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{t("status.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge className={getStatusColor(document.status)}>
              {statusLabels[document.status] || document.status}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{t("documentType.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-muted-foreground" />
              <span>{document.template?.name || kindLabels[document.kind] || document.kind || t("document")}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{t("category.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="outline">{document.template?.category || "GENERAL"}</Badge>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("details.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-start gap-3">
              <User className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm font-medium">{t("details.owner")}</p>
                <p className="text-sm text-muted-foreground">
                  {document.owner?.name || document.owner?.email || t("dash")}
                </p>
                <p className="text-xs text-muted-foreground">{t("details.created", { date: formatDate(document.createdAt, locale, t("dash")) })}</p>
              </div>
            </div>

            {document.approvedBy && (
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium">{t("details.approvedBy")}</p>
                  <p className="text-sm text-muted-foreground">
                    {document.approvedByUser?.name || document.approvedByUser?.email || t("dash")}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDate(document.approvedAt, locale, t("dash"))}</p>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm font-medium">{t("details.lastUpdated")}</p>
                <p className="text-sm text-muted-foreground">{formatDate(document.updatedAt, locale, t("dash"))}</p>
              </div>
            </div>

            {document.nextReviewDate && (
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">{t("details.nextReview")}</p>
                  <p className="text-sm text-muted-foreground">{formatDate(document.nextReviewDate, locale, t("dash"))}</p>
                  {document.reviewIntervalMonths && (
                    <p className="text-xs text-muted-foreground">
                      {t("details.everyMonths", { months: document.reviewIntervalMonths })}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {document.requiresReadConfirmation && document.status === "APPROVED" && (
        <Card className="border-amber-300 bg-amber-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Din lesebekreftelse</CardTitle>
            <CardDescription>
              Kvitter for at du har lest denne versjonen, eller at du vet hvor dokumentet ligger.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DocumentConfirmReadButton
              documentId={document.id}
              initialConfirmed={!!myConfirmation}
              initialConfirmedAt={myConfirmation?.confirmedAt ?? null}
              labels={{
                confirm: "Jeg har lest den, eller vet hvor den ligger",
                confirmed: "Du har kvittert for denne versjonen",
                confirmedAt: "Kvittert",
              }}
            />
          </CardContent>
        </Card>
      )}

      {document.requiresReadConfirmation && document.status === "APPROVED" && confirmationStatus && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              {t("confirmation.title")}
            </CardTitle>
            <CardDescription>{t("confirmation.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {t("confirmation.count", {
                confirmed: confirmationStatus.confirmedCount,
                total: confirmationStatus.totalUsers,
              })}
            </p>
          </CardContent>
        </Card>
      )}

      {/* IK-HMS § 5 */}
      <DocumentSignatureSection
        documentId={document.id}
        signatures={document.signatures.map((s: any) => ({
          ...s,
          signedAt: typeof s.signedAt === "string" ? s.signedAt : new Date(s.signedAt).toISOString(),
        }))}
        canSign={permissions.canReadDocuments}
        canApprove={permissions.canApproveDocuments}
        currentUserId={currentUserId}
      />

    </>
  );
}
