"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TenantSettingsForm } from "@/features/settings/components/tenant-settings-form";
import { HrProfileForm } from "@/features/personnel/components/hr-profile-form";
import { UserProfileForm } from "@/features/settings/components/user-profile-form";
import { TotpSetup } from "@/features/whistleblowing/components/totp-setup";
import { SubscriptionInfo } from "@/features/settings/components/subscription-info";
import { AzureAdIntegration } from "@/features/settings/components/azure-ad-integration";
import { TripletexIntegration } from "@/features/settings/components/tripletex-integration";
import { FikenConnectCard } from "@/features/settings/components/fiken-integration";
import { CompanyTimePayrollSettings } from "@/features/settings/components/company-time-payroll-settings";
import { NotificationSettings } from "@/features/settings/components/notification-settings";
import { SimpleMenuSettings } from "@/features/settings/components/simple-menu-settings";
import { ModuleVisibilitySettings } from "@/features/settings/components/module-visibility-settings";
import { RuhModuleSettings } from "@/features/settings/components/ruh-module-settings";
import { isHmsOperationalRole } from "@/lib/rbac";
import { SjaApprovalSettings } from "@/features/settings/components/sja-approval-settings";
import { MocModuleSettings } from "@/features/settings/components/moc-module-settings";
import { AiSettings } from "@/features/settings/components/ai-settings";
import { DataExportCard } from "@/features/settings/components/data-export-card";
import { TenantLogoUpload } from "@/features/settings/components/tenant-logo-upload";
import { isMocHighlightedIndustry } from "@/lib/moc-industry";
import { parseModuleVisibilityConfig } from "@/lib/module-visibility";
import { aliasDashboardMenuHrefs } from "@/lib/legal-link-repair";
import { Building2, User, CreditCard, Cloud, Bell, PanelLeft, Lock, BarChart3, Monitor, Sparkles, Receipt } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getAccountingSettings } from "@/server/actions/accounting.actions";
import { IntelligenceConsentToggle } from "@/features/intelligence/components/consent-toggle";
import { SetupGuideToggle } from "@/features/settings/components/setup-guide-toggle";
import { HmsServiceRequestCard } from "@/features/settings/components/hms-service-request-card";
import { TavleSettingsPane } from "@/features/hms-tavle/components/tavle-settings-pane";
import { SjaPendingApprovalsClient } from "@/features/sja/components/sja-pending-approvals-client";
import { fetchSettingsData } from "@/server/queries/settings.queries";
import type { MicrosoftConsentResult } from "@/lib/microsoft-admin-consent";

type SettingsData = NonNullable<Awaited<ReturnType<typeof fetchSettingsData>>>;

interface SettingsContentProps {
  initialData: SettingsData;
  adminConsentUrl: string | null;
  consentResult: MicrosoftConsentResult | null;
  defaultTab?: string;
  fikenNotice?: string | null;
}

export function SettingsContent({
  initialData,
  adminConsentUrl,
  consentResult,
  defaultTab,
  fikenNotice,
}: SettingsContentProps) {
  const t = useTranslations("dashboardSettingsPage");

  const { data } = useQuery({
    queryKey: ["settings"],
    queryFn: () => fetchSettingsData(),
    initialData,
  });

  if (!data) return null;

  const { user, tenant, userTenant, isAdmin, intelligenceConsent, tavleSubscription, tavleCount, tenantId } = data;
  const canRequestHmsService = isAdmin || isHmsOperationalRole(userTenant.role);

  return (
    <Tabs defaultValue={consentResult ? "sso" : defaultTab || "company"} className="space-y-6">
      <TabsList className="flex h-auto w-full min-h-11 justify-start gap-1 overflow-x-auto">
        <TabsTrigger value="company" className="flex shrink-0 items-center gap-2">
          <Building2 className="h-4 w-4" />
          <span>{t("tabs.company")}</span>
        </TabsTrigger>
        <TabsTrigger value="menu" className="flex shrink-0 items-center gap-2">
          <PanelLeft className="h-4 w-4" />
          <span>{t("tabs.menu")}</span>
        </TabsTrigger>
        <TabsTrigger value="visibility" className="flex shrink-0 items-center gap-2">
          <Lock className="h-4 w-4" />
          <span>Tilganger</span>
        </TabsTrigger>
        <TabsTrigger value="ai" className="flex shrink-0 items-center gap-2">
          <Sparkles className="h-4 w-4" />
          <span>AI</span>
        </TabsTrigger>
        <TabsTrigger value="profile" className="flex shrink-0 items-center gap-2">
          <User className="h-4 w-4" />
          <span>{t("tabs.profile")}</span>
        </TabsTrigger>
        <TabsTrigger value="notifications" className="flex shrink-0 items-center gap-2">
          <Bell className="h-4 w-4" />
          <span>{t("tabs.notifications")}</span>
        </TabsTrigger>
        <TabsTrigger value="sso" className="flex shrink-0 items-center gap-2">
          <Cloud className="h-4 w-4" />
          <span>{t("tabs.office365")}</span>
        </TabsTrigger>
        <TabsTrigger value="tripletex" className="flex shrink-0 items-center gap-2">
          <Receipt className="h-4 w-4" />
          <span>{t("tabs.tripletex")}</span>
        </TabsTrigger>
        <TabsTrigger value="subscription" className="flex shrink-0 items-center gap-2">
          <CreditCard className="h-4 w-4" />
          <span>{t("tabs.subscription")}</span>
        </TabsTrigger>
        <TabsTrigger value="intelligence" className="flex shrink-0 items-center gap-2">
          <BarChart3 className="h-4 w-4" />
          <span>Statistikk</span>
        </TabsTrigger>
        <TabsTrigger value="tavle" className="flex shrink-0 items-center gap-2">
          <Monitor className="h-4 w-4" />
          <span>HMS Tavle</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="company" className="space-y-6">
        <TenantLogoUpload currentLogoUrl={(tenant as any).logoUrl} isAdmin={isAdmin} />
        <TenantSettingsForm tenant={tenant} isAdmin={isAdmin} />
        <SetupGuideToggle
          tenantId={tenantId}
          currentlyHidden={(tenant as any).setupGuideHidden ?? false}
          isAdmin={isAdmin}
        />
        {canRequestHmsService && <HmsServiceRequestCard />}
        <DataExportCard isAdmin={isAdmin} />
      </TabsContent>

      <TabsContent value="menu">
        <SimpleMenuSettings
          initialSimpleMenuItems={
            aliasDashboardMenuHrefs((tenant.simpleMenuItems as string[] | null) ?? null)
          }
          isAdmin={isAdmin}
        />
      </TabsContent>

      <TabsContent value="visibility" className="space-y-6">
        <RuhModuleSettings
          initialEnabled={tenant.ruhModuleEnabled}
          isAdmin={isAdmin}
        />
        <SjaApprovalSettings
          initialRequired={Boolean(tenant.sjaApprovalRequired)}
          isAdmin={isAdmin}
        />
        <MocModuleSettings
          initialEnabled={Boolean(tenant.mocModuleEnabled)}
          isAdmin={isAdmin}
          recommended={isMocHighlightedIndustry(
            String(tenant.industry ?? "").toLowerCase(),
          )}
        />
        <ModuleVisibilitySettings
          initialConfig={parseModuleVisibilityConfig(
            (tenant as any).moduleVisibilityConfig ?? null,
          )}
          isAdmin={isAdmin}
        />
      </TabsContent>

      <TabsContent value="ai" className="space-y-6">
        <AiSettings
          initialEnabled={Boolean(tenant.aiEnabled)}
          includedInAgreement={Boolean(tenant.aiIncludedInAgreement)}
          activatedAt={tenant.aiAddonActivatedAt ?? null}
          isAdmin={isAdmin}
        />
      </TabsContent>

      <TabsContent value="profile" className="space-y-6">
        <SjaPendingApprovalsClient />
        <UserProfileForm user={user} />
        <Card>
          <CardHeader>
            <CardTitle>Personalopplysninger</CardTitle>
            <CardDescription>
              Samme opplysninger som ansatte kan legge inn: fødselsdato, pårørende, nasjonalitet og ansatt fra.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HrProfileForm
              userId={user.id}
              profile={data.hrProfile}
              canEditHrFields
              canEditNotes={data.hrProfile.canReadHrNotes}
              canEditKin
              canEditBirthDate
            />
          </CardContent>
        </Card>
        <TotpSetup />
      </TabsContent>

      <TabsContent value="notifications">
        <NotificationSettings user={user as any} userTenant={userTenant} tenant={tenant as any} isAdmin={isAdmin} />
      </TabsContent>

      <TabsContent value="sso">
        <AzureAdIntegration
          tenant={tenant as any}
          isAdmin={isAdmin}
          adminConsentUrl={adminConsentUrl}
          consentResult={consentResult}
        />
      </TabsContent>

      <TabsContent value="tripletex" className="space-y-6">
        <CompanyTimePayrollSettings
          tenantId={tenantId}
          isAdmin={isAdmin}
          config={{
            timeRegistrationEnabled: Boolean(tenant.timeRegistrationEnabled),
            payrollInTripletex: tenant.accountingProvider === "TRIPLETEX" || tenant.accountingProvider === "FIKEN",
            employeesCanCreateProjects: tenant.employeesCanCreateProjects !== false,
            weeklyHoursNorm: tenant.weeklyHoursNorm ?? 37.5,
            lunchBreakMinutes: tenant.lunchBreakMinutes ?? 30,
            dayStartHour: tenant.dayStartHour ?? 7,
            dayEndHour: tenant.dayEndHour ?? 15.5,
            overtime50CapHours: tenant.overtime50CapHours ?? 4.5,
            saturdayOt50UntilHour: tenant.saturdayOt50UntilHour ?? 12,
            useOvertime40Percent: Boolean(tenant.useOvertime40Percent),
            defaultKmRate: tenant.defaultKmRate ?? 5.3,
            kmAllowanceTaxable: Boolean(tenant.kmAllowanceTaxable),
            defaultHourlyRate: tenant.defaultHourlyRate ?? null,
            approximateTaxPercent: tenant.approximateTaxPercent ?? null,
          }}
        />
        <TripletexSettingsPane isAdmin={isAdmin} fikenNotice={fikenNotice} />
      </TabsContent>

      <TabsContent value="subscription">
        <SubscriptionInfo tenant={tenant} />
      </TabsContent>

      <TabsContent value="intelligence">
        <IntelligenceConsentToggle
          initialOptedIn={intelligenceConsent?.optedIn ?? true}
          initialPatternLearningOptedIn={intelligenceConsent?.patternLearningOptedIn ?? false}
          isAdmin={isAdmin}
        />
      </TabsContent>

      <TabsContent value="tavle">
        <TavleSettingsPane
          subscription={tavleSubscription}
          tavleCount={tavleCount}
          isAdmin={isAdmin}
        />
      </TabsContent>
    </Tabs>
  );
}

function TripletexSettingsPane({ isAdmin, fikenNotice }: { isAdmin: boolean; fikenNotice?: string | null }) {
  const { toast } = useToast();
  const { data } = useQuery({
    queryKey: ["accounting-settings"],
    queryFn: () => getAccountingSettings(),
  });

  useEffect(() => {
    if (!fikenNotice) return;
    if (fikenNotice === "ok") {
      toast({ title: "Koblet til Fiken" });
      return;
    }
    toast({ title: "Kunne ikke koble til Fiken", description: fikenNotice, variant: "destructive" });
  }, [fikenNotice, toast]);

  if (!data) {
    return <p className="text-sm text-muted-foreground">Laster regnskap…</p>;
  }
  if (!data.success || !data.data) {
    return <p className="text-sm text-muted-foreground">Kunne ikke laste regnskapsinnstillinger.</p>;
  }

  const s = data.data;
  const fiken = s.accountingProvider === "FIKEN";
  const integration = (
    <TripletexIntegration
      isAdmin={isAdmin}
      systemName={fiken ? "Fiken" : "Tripletex"}
      connected={Boolean(s.connected)}
      consumerConfigured={Boolean(s.consumerConfigured)}
      applicationName={s.applicationName}
      companyId={fiken ? s.fikenCompanySlug : s.tripletexCompanyId}
      lastPullAt={s.accountingLastPullAt}
      mapping={{
        activityNormalId: s.tripletexActivityNormalId,
        activityOt50Id: s.tripletexActivityOt50Id,
        activityOt100Id: s.tripletexActivityOt100Id,
        productKmId: s.tripletexProductKmId,
        productKmNonTaxableId: s.tripletexProductKmNonTaxableId,
        productMachineHoursId: s.tripletexProductMachineHoursId,
        salaryNormalId: s.tripletexSalaryNormalId,
        salaryOt50Id: s.tripletexSalaryOt50Id,
        salaryOt100Id: s.tripletexSalaryOt100Id,
        templateProjectExternalId: s.tripletexTemplateProjectExternalId,
        absenceProjectId: s.absenceProjectId,
        absencePayrollTypes: Array.isArray(s.absencePayrollTypes)
          ? s.absencePayrollTypes.filter((v): v is string => typeof v === "string")
          : null,
      }}
      activities={s.activities}
      salaryTypes={s.salaryTypes}
      products={s.products}
      employees={s.employees}
      txEmployees={s.txEmployees}
      projects={s.projects}
      timeRegistrationVisibleToEmployees={s.timeRegistrationVisibleToEmployees !== false}
    />
  );

  if (fiken || s.accountingProvider === "TRIPLETEX") {
    return integration;
  }

  return (
    <div className="space-y-6">
      {integration}
      <FikenConnectCard isAdmin={isAdmin} configured={Boolean(s.fikenConfigured)} />
    </div>
  );
}
