import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLocale, getTranslations } from "next-intl/server";
import { fetchIncidentDetail } from "@/server/queries/incident-detail.queries";
import { getPermissions } from "@/lib/permissions";
import { IncidentDetailContent } from "@/features/incidents/components/incident-detail-content";
import { fetchDrawingPinForIncident } from "@/server/queries/drawing.queries";
import { IncidentDrawingPin } from "@/features/incidents/components/incident-drawing-pin";

export default async function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("dashboardIncidentDetailPage");
  const locale = await getLocale();
  const { id } = await params;
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { tenants: true },
  });

  if (!user || user.tenants.length === 0) {
    return <div>{t("errors.noTenantAccess")}</div>;
  }

  const selectedMembership = user.tenants.find(
    (membership) => membership.tenantId === session.user.tenantId,
  );
  if (!selectedMembership) {
    return <div>{t("errors.noTenantAccess")}</div>;
  }

  const initialData = await fetchIncidentDetail(id);

  if (!initialData) {
    return <div>{t("errors.notFound")}</div>;
  }

  const drawingPin = await fetchDrawingPinForIncident(id);

  return (
    <div className="space-y-6">
      {drawingPin && (
        <IncidentDrawingPin
          previewUrl={drawingPin.previewUrl}
          x={drawingPin.x}
          y={drawingPin.y}
          drawingNumber={drawingPin.drawingNumber}
          title={drawingPin.title}
          projectId={drawingPin.projectId}
          drawingId={drawingPin.drawingId}
        />
      )}
      <IncidentDetailContent
        initialData={initialData}
        incidentId={id}
        userId={user.id}
        locale={locale}
        canReopen={getPermissions(selectedMembership.role, selectedMembership.extraRoles).canCloseIncidents}
      />
    </div>
  );
}
