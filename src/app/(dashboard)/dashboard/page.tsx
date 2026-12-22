import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getPermissions } from "@/lib/permissions";
import { DashboardContent } from "@/features/dashboard/components/dashboard-content";
import { fetchDashboardData } from "@/server/queries/dashboard.queries";
import { getMessagesForTenant } from "@/server/actions/corporate-group-messages.actions";
import { KonsernMessagesBanner } from "@/features/konsern/components/konsern-messages-banner";
import { evaluateTenantAlerts } from "@/lib/tenant-alerts";
import { DashboardInsightBar } from "@/features/dashboard/components/dashboard-insight-bar";
import { ConsultantAccessBanner } from "@/features/dashboard/components/consultant-access-banner";
import { getPendingConsultantAccessRequest } from "@/server/actions/consultant-access.actions";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      tenants: {
        include: {
          tenant: true,
        },
      },
    },
  });

  if (!user || user.tenants.length === 0) {
    return <div>Du er ikke tilknyttet en tenant.</div>;
  }

  const selectedMembership = user.tenants.find(
    (membership) => membership.tenantId === session.user.tenantId,
  );
  if (!selectedMembership) {
    return <div>Du har ikke tilgang til valgt tenant.</div>;
  }

  if (selectedMembership.tenant.isTavleOnly) {
    redirect("/dashboard/hms-tavle");
  }

  const permissions = getPermissions(selectedMembership.role, selectedMembership.extraRoles);
  const tenant = selectedMembership.tenant as typeof selectedMembership.tenant & {
    startpakkeCompleted?: boolean;
    onboardingStatus?: string;
    createdAt?: Date;
    aiEnabled?: boolean;
  };

  if (
    permissions.canUpdateSettings &&
    !tenant.startpakkeCompleted &&
    tenant.onboardingStatus !== "COMPLETED"
  ) {
    redirect("/dashboard/welcome");
  }

  await prisma.$executeRawUnsafe(`
    UPDATE Incident
    SET status = 'OPEN'
    WHERE status NOT IN ('OPEN','INVESTIGATING','ACTION_TAKEN','CLOSED')
       OR status IS NULL
       OR status = ''
  `);

  const initialData = await fetchDashboardData();

  if (!initialData) {
    return <div>Kunne ikke laste dashboard-data.</div>;
  }

  const konsernMessages = await getMessagesForTenant();
  const unreadKonsernMessages = konsernMessages.filter((m) => !m.isRead);
  const pendingConsultantAccess =
    selectedMembership.role === "ADMIN" ? await getPendingConsultantAccessRequest() : null;

  // Systematiske HMS-varsler er kun relevant for roller med oppfølgingsansvar
  const tenantAlerts =
    selectedMembership.role !== "ANSATT"
      ? await evaluateTenantAlerts(selectedMembership.tenantId)
      : [];

  return (
    <div className="space-y-4">
      {unreadKonsernMessages.length > 0 && (
        <KonsernMessagesBanner messages={unreadKonsernMessages} />
      )}
      {pendingConsultantAccess ? (
        <ConsultantAccessBanner
          requestId={pendingConsultantAccess.id}
          consultantName={pendingConsultantAccess.group.name}
        />
      ) : null}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Velkommen, {initialData.userName}
        </h1>
        <p className="text-muted-foreground">Her er ditt dashboard for i dag.</p>
      </div>
      {selectedMembership.role !== "ANSATT" && (
        <DashboardInsightBar
          alerts={tenantAlerts}
          aiEnabled={!!tenant.aiEnabled && !!process.env.OPENAI_API_KEY}
        />
      )}
      <DashboardContent initialData={initialData} />
    </div>
  );
}
