import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPermissions } from "@/lib/permissions";
import { getEcoBoard } from "@/server/eco-lighthouse-data";
import { EcoLighthouseBoard } from "@/features/environment/components/eco-lighthouse-board";
import { EcoLighthouseFormPack } from "@/features/environment/components/eco-lighthouse-form-pack";
import { listEcoFormsForTenant } from "@/server/eco-lighthouse-forms";

export default async function EcoLighthousePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !session.user.tenantId) redirect("/login");

  const membership = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId: session.user.id, tenantId: session.user.tenantId } },
    select: { role: true, extraRoles: true },
  });
  if (!membership) return <div>Ingen tilgang</div>;

  const permissions = getPermissions(membership.role, membership.extraRoles);
  if (!permissions.canReadEnvironment) return <div>Ingen tilgang til miljøstyring</div>;

  const [board, forms] = await Promise.all([
    getEcoBoard(session.user.tenantId),
    listEcoFormsForTenant(session.user.tenantId),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Miljøfyrtårn, felleskriterier for privat og statlig</p>
          <h1 className="text-3xl font-bold">Miljøfyrtårn</h1>
          <p className="text-muted-foreground">
            Arbeidet dere gjør her er grunnlaget konsulenten følger. Innlevering til sertifisering skjer i LUMA.
          </p>
        </div>
        <Link href="/dashboard/environment" className="text-sm underline">Til miljøstyring og rapport</Link>
      </div>
      {board.progress.annualReportMissing ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
          Fjorårets klima- og miljødata mangler. Kriterium 2161 skal være registrert innen 1. april.
          {board.goalsWithoutMeasurement > 0
            ? ` ${board.goalsWithoutMeasurement} miljømål har ingen måling.`
            : ""}
        </p>
      ) : null}
      <EcoLighthouseFormPack
        forms={forms}
        canGive={permissions.canUpdateEnvironment}
        fillLinks
      />
      <EcoLighthouseBoard
        rows={board.rows}
        percent={board.progress.percent}
        documented={board.progress.documented}
        relevant={board.progress.relevant}
        canUpdate={permissions.canUpdateEnvironment}
        evidenceOptions={board.evidenceOptions}
      />
    </div>
  );
}
