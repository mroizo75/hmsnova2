import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { ReportIncidentForm } from "@/components/ansatt/report-incident-form";
import { prisma } from "@/lib/db";
import { opensIncidentOverview } from "@/server/lib/incident-access";
import { listEquipmentChoices } from "@/server/queries/equipment-approval.queries";

interface PageProps {
  searchParams: Promise<{ projectId?: string; equipmentId?: string }>;
}

export default async function NyttAvvik({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  const t = await getTranslations("employeeIncidentNewPage");

  if (!session?.user?.tenantId) {
    redirect("/login");
  }

  if (
    await opensIncidentOverview({
      role: session.user.role,
      extraRoles: session.user.extraRoles,
      tenantId: session.user.tenantId,
      userId: session.user.id,
    })
  ) {
    redirect("/dashboard/incidents");
  }

  const { projectId, equipmentId } = await searchParams;

  const [projects, departments, membership, tenant] = await Promise.all([
    prisma.project.findMany({
      where: { tenantId: session.user.tenantId, status: { in: ["PLANNING", "ACTIVE"] } },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { tenantId: session.user.tenantId, isActive: true },
      select: { id: true, name: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.userTenant.findUnique({
      where: {
        userId_tenantId: { userId: session.user.id, tenantId: session.user.tenantId },
      },
      select: { departmentId: true },
    }),
    prisma.tenant.findUnique({
      where: { id: session.user.tenantId },
      select: { ruhModuleEnabled: true, industry: true, aiEnabled: true },
    }),
  ]);
  const equipment = await listEquipmentChoices(session.user.tenantId, tenant?.industry);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold mb-2 flex items-center gap-2">
          <AlertCircle className="h-7 w-7 text-red-600" />
          {t("title")}
        </h1>
        <p className="text-muted-foreground">
          {t("description")}
        </p>
      </div>

      {/* Viktig melding */}
      <Card className="border-l-4 border-l-red-500 bg-red-50">
        <CardContent className="p-4">
          <p className="text-sm text-red-900">
            <strong>{t("emergency.title")}</strong> {t("emergency.description")}
          </p>
        </CardContent>
      </Card>

      {/* Skjema */}
      <Card>
        <CardHeader>
          <CardTitle>{t("formTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ReportIncidentForm 
            tenantId={session.user.tenantId}
            reportedBy={session.user.name || session.user.email || t("employeeFallback")}
            projects={projects}
            departments={departments}
            equipment={equipment}
            ruhModuleEnabled={tenant?.ruhModuleEnabled ?? true}
            aiEnabled={Boolean(tenant?.aiEnabled) && Boolean(process.env.OPENAI_API_KEY)}
            defaultValues={{
              ...(membership?.departmentId ? { departmentId: membership.departmentId } : {}),
              ...(projectId ? { projectId } : {}),
              ...(equipmentId ? { equipmentId } : {}),
            }}
          />
        </CardContent>
      </Card>

      {/* Hjelp */}
      <Card className="border-l-4 border-l-blue-500 bg-blue-50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{t("help.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>
            <strong>{t("help.reportAlways")}</strong>
            <ul className="list-disc list-inside mt-1 space-y-1 text-muted-foreground ml-2">
              <li>{t("help.items.i1")}</li>
              <li>{t("help.items.i2")}</li>
              <li>{t("help.items.i3")}</li>
              <li>{t("help.items.i4")}</li>
              <li>{t("help.items.i5")}</li>
              <li>{t("help.items.i6")}</li>
            </ul>
          </div>
          
          <div className="pt-2">
            <strong>{t("help.remember")}</strong>
            <p className="text-muted-foreground mt-1">
              {t("help.rememberDescription")}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

