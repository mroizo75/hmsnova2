import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Shield, Bell, Heart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { prisma } from "@/lib/db";
import {
  EMPLOYEE_WIDGET_REGISTRY,
  EMPLOYEE_HR_WIDGET_IDS,
  getEmployeeWidgetsFromLockedConfig,
  type EmployeeWidgetDefinition,
} from "@/features/dashboard/lib/employee-widget-registry";
import { filterEmployeeWidgetsForAccounting } from "@/lib/accounting/widgets";
import { applyEquipmentEmployeeWidget } from "@/lib/equipment-approval";
import { PendingReadConfirmations } from "@/features/documents/components/pending-read-confirmations";

export default async function AnsattDashboard() {
  const session = await getServerSession(authOptions);
  const t = await getTranslations("employeeDashboard");

  if (!session?.user?.tenantId) {
    redirect("/login");
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: session.user.tenantId },
    select: {
      hmsContactName: true,
      hmsContactPhone: true,
      hmsContactEmail: true,
      timeRegistrationEnabled: true,
      timeRegistrationVisibleToEmployees: true,
      industry: true,
      dashboardLocked: true,
      lockedDashboardConfig: true,
      ruhModuleEnabled: true,
      mocModuleEnabled: true,
      accountingProvider: true,
    },
  });
  const isAgricultureTenant = tenant?.industry?.toLowerCase() === "agriculture";
  const isDashboardLocked = tenant?.dashboardLocked === true && Boolean(tenant.lockedDashboardConfig);
  const tenantName = session.user.tenantName;

  let visibleWidgets: EmployeeWidgetDefinition[];
  if (isDashboardLocked) {
    const lockedConfig = tenant?.lockedDashboardConfig as Array<{ id: string }>;
    visibleWidgets = getEmployeeWidgetsFromLockedConfig(lockedConfig);
  } else {
    visibleWidgets = [...EMPLOYEE_WIDGET_REGISTRY];
  }

  visibleWidgets = filterEmployeeWidgetsForAccounting(visibleWidgets, {
    timeRegistrationEnabled: tenant?.timeRegistrationEnabled,
    accountingProvider: tenant?.accountingProvider,
    visibleToEmployees: tenant?.timeRegistrationVisibleToEmployees,
  });

  if (tenant && !tenant.ruhModuleEnabled) {
    visibleWidgets = visibleWidgets.filter((w) => w.id !== "emp-ruh");
  }

  if (tenant && !tenant.mocModuleEnabled) {
    visibleWidgets = visibleWidgets.filter((w) => w.id !== "emp-moc");
  }

  visibleWidgets = applyEquipmentEmployeeWidget(visibleWidgets, tenant?.industry, EMPLOYEE_WIDGET_REGISTRY);

  const myMeasures = await prisma.measure.findMany({
    where: {
      tenantId: session.user.tenantId,
      responsibleId: session.user.id,
      status: { in: ["PENDING", "IN_PROGRESS", "OVERDUE"] },
    },
    orderBy: { dueAt: "asc" },
    take: 8,
    select: { id: true, title: true, dueAt: true, status: true },
  });

  const pendingSurveys = await prisma.wellbeingRoundRecipient.findMany({
    where: {
      userId: session.user.id,
      status: "PENDING",
      round: { tenantId: session.user.tenantId, status: "ACTIVE" },
    },
    include: {
      round: {
        select: {
          id: true,
          title: true,
          dueDate: true,
          formTemplateId: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const hrWidgets = visibleWidgets.filter((widget) => EMPLOYEE_HR_WIDGET_IDS.has(widget.id));
  const otherWidgets = visibleWidgets.filter((widget) => !EMPLOYEE_HR_WIDGET_IDS.has(widget.id));

  function renderWidgetGrid(widgets: EmployeeWidgetDefinition[]) {
    return (
      <div className="grid grid-cols-2 gap-4">
        {widgets.map((widget) => (
          <Link key={widget.id} href={widget.href}>
            <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer border-2 hover:border-primary">
              <CardContent className="flex flex-col items-center justify-center p-6 text-center">
                <div className={`h-16 w-16 rounded-full ${widget.bgColor} flex items-center justify-center mb-3`}>
                  <widget.icon className={`h-8 w-8 ${widget.color}`} />
                </div>
                <h3 className="font-semibold text-lg mb-1">{widget.label}</h3>
                <p className="text-xs text-muted-foreground">
                  {widget.description}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {t("welcome.title", { name: session.user.name?.split(" ")[0] ?? "" })}
        </h2>
        <p className="text-gray-600">
          {t("welcome.subtitle")}
        </p>
        {tenantName && (
          <div className="mt-3 pt-3 border-t border-gray-200 lg:hidden">
            <p className="text-sm text-gray-500">
              <span className="font-medium">{tenantName}</span>
            </p>
          </div>
        )}
      </div>

      <PendingReadConfirmations hrefBase="/ansatt/dokumenter" />

      {pendingSurveys.length > 0 && (
        <Card className="border-l-4 border-l-rose-500">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-rose-600" />
              <CardTitle className="text-lg">Kartlegging venter på deg</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingSurveys.map((item) => (
              <Link
                key={item.id}
                href={`/ansatt/psykososialt/${item.round.formTemplateId}/fill?runde=${item.round.id}`}
                className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 p-3"
              >
                <div>
                  <p className="text-sm font-medium">{item.round.title}</p>
                  {item.round.dueDate && (
                    <p className="text-xs text-muted-foreground">
                      Svar innen {item.round.dueDate.toLocaleDateString("nb-NO")}
                    </p>
                  )}
                </div>
                <Badge variant="outline" className="bg-white">
                  Svar
                </Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="border-l-4 border-l-yellow-500">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-yellow-600" />
            <CardTitle className="text-lg">{t("alerts.title")}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {isAgricultureTenant
              ? t("alerts.agricultureMessage")
              : t("alerts.defaultMessage")}
          </p>
        </CardContent>
      </Card>

      {isAgricultureTenant && (
        <Card className="border-l-4 border-l-green-600">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">{t("agricultureQuickStart.title")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link href="/ansatt/avvik/ny" className="rounded-lg border p-3 hover:bg-muted">
              <p className="font-medium">{t("agricultureQuickStart.cards.incident.title")}</p>
              <p className="text-xs text-muted-foreground">{t("agricultureQuickStart.cards.incident.description")}</p>
            </Link>
            <Link href="/ansatt/vernerunder" className="rounded-lg border p-3 hover:bg-muted">
              <p className="font-medium">{t("agricultureQuickStart.cards.inspection.title")}</p>
              <p className="text-xs text-muted-foreground">{t("agricultureQuickStart.cards.inspection.description")}</p>
            </Link>
            <Link href="/ansatt/sja" className="rounded-lg border p-3 hover:bg-muted">
              <p className="font-medium">{t("agricultureQuickStart.cards.sja.title")}</p>
              <p className="text-xs text-muted-foreground">{t("agricultureQuickStart.cards.sja.description")}</p>
            </Link>
          </CardContent>
        </Card>
      )}

      {isDashboardLocked ? (
        visibleWidgets.length > 0 && renderWidgetGrid(visibleWidgets)
      ) : (
        <>
          {hrWidgets.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground">HR – profil, fravær, onboarding og samtaler</h3>
              {renderWidgetGrid(hrWidgets)}
            </div>
          )}

          {otherWidgets.length > 0 && (
            <div className="space-y-3">
              {hrWidgets.length > 0 && (
                <h3 className="text-sm font-medium text-muted-foreground">HMS og arbeid</h3>
              )}
              {renderWidgetGrid(otherWidgets)}
            </div>
          )}
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            {t("tasks.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {myMeasures.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">{t("tasks.empty")}</p>
          ) : (
            <div className="space-y-3">
              {myMeasures.map((measure) => (
                <Link
                  key={measure.id}
                  href={`/ansatt/tiltak/${measure.id}`}
                  className="flex items-center justify-between rounded-lg border border-yellow-200 bg-yellow-50 p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{measure.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Frist {new Date(measure.dueAt).toLocaleDateString("nb-NO")}
                    </p>
                  </div>
                  <Badge variant="outline" className="bg-white">
                    {measure.status === "IN_PROGRESS" ? "Under arbeid" : "Ikke startet"}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-l-4 border-l-red-500">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-red-600">{t("emergency.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="font-medium">{t("emergency.fire")}</span>
            <a href="tel:110" className="text-red-600 font-bold text-lg">110</a>
          </div>
          <div className="flex justify-between items-center">
            <span className="font-medium">{t("emergency.police")}</span>
            <a href="tel:112" className="text-red-600 font-bold text-lg">112</a>
          </div>
          <div className="flex justify-between items-center">
            <span className="font-medium">{t("emergency.ambulance")}</span>
            <a href="tel:113" className="text-red-600 font-bold text-lg">113</a>
          </div>
          {tenant?.hmsContactName && (
            <div className="border-t pt-2 mt-2 space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-medium">{t("emergency.hmsResponsible")}</span>
                <span className="text-primary font-medium">{tenant.hmsContactName}</span>
              </div>
              {tenant.hmsContactPhone && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{t("emergency.phone")}</span>
                  <a href={`tel:${tenant.hmsContactPhone}`} className="text-primary font-bold">
                    {tenant.hmsContactPhone}
                  </a>
                </div>
              )}
              {tenant.hmsContactEmail && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{t("emergency.email")}</span>
                  <a href={`mailto:${tenant.hmsContactEmail}`} className="text-primary text-sm">
                    {tenant.hmsContactEmail}
                  </a>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
