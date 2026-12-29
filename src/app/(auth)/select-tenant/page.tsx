import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { TenantSelector } from "@/components/auth/tenant-selector";
import { ConsultantTotpGate } from "@/components/auth/consultant-totp-gate";
import { consultantRequiresTotp } from "@/lib/consultant-access-policy";
import {
  syncConsultantFirmCustomerAccess,
  userIsApprovedConsultant,
} from "@/lib/consultant-tenant-access";

export default async function SelectTenantPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  const account = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });

  if (!account) {
    redirect("/login");
  }

  await syncConsultantFirmCustomerAccess(account.id);

  const user = await prisma.user.findUnique({
    where: { id: account.id },
    include: {
      tenants: {
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
              slug: true,
              status: true,
              employeeCount: true,
              industry: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    redirect("/login");
  }

  const isApprovedConsultant = await userIsApprovedConsultant(user.id);
  const isConsultant =
    isApprovedConsultant || user.tenants.some((membership) => membership.isExternalConsultant);
  const externalCount = user.tenants.filter((membership) => membership.isExternalConsultant).length;
  const selectableTenants = user.tenants.filter(
    (membership) => membership.tenant.status === "ACTIVE" || membership.tenant.status === "TRIAL",
  );

  if (!isConsultant && user.tenants.length === 1) {
    redirect("/dashboard");
  }

  if (user.tenants.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-6">
          <h1 className="text-2xl font-bold text-center mb-4">
            {isConsultant ? "Ingen kundetilgang" : "Ingen tilgang"}
          </h1>
          <p className="text-center text-muted-foreground">
            {isConsultant
              ? "Du har ingen bedrifter å jobbe i før kunden eller HMS Nova har gitt HMS-tilgang."
              : "Du har ikke tilgang til noen bedrifter. Kontakt support for hjelp."}
          </p>
        </div>
      </div>
    );
  }

  if (isConsultant && selectableTenants.filter((row) => row.isExternalConsultant).length === 0 && selectableTenants.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-6">
          <h1 className="text-2xl font-bold text-center mb-4">Ingen kundetilgang</h1>
          <p className="text-center text-muted-foreground">
            Du har ingen bedrifter å jobbe i før kunden eller HMS Nova har gitt HMS-tilgang.
          </p>
        </div>
      </div>
    );
  }

  const needsTotp = isConsultant && consultantRequiresTotp(externalCount) && !user.totpEnabledAt;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-3xl space-y-4">
        {needsTotp ? <ConsultantTotpGate /> : null}
        <TenantSelector
          userId={user.id}
          tenants={selectableTenants.map((membership) => ({
            id: membership.tenant.id,
            name: membership.tenant.name,
            slug: membership.tenant.slug,
            status: membership.tenant.status,
            role: membership.role,
            employeeCount: membership.tenant.employeeCount,
            industry: membership.tenant.industry,
            isExternalConsultant: membership.isExternalConsultant,
          }))}
          lastTenantId={user.lastTenantId}
          requireTotp={needsTotp}
        />
      </div>
    </div>
  );
}
