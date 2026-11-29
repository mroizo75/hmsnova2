import Link from "next/link";
import { formatCommissionKr } from "@/lib/consultant-commission";
import { consultantInviteUrl } from "@/lib/consultant-invite";
import { settlementForGroup } from "@/server/consultant-settlement";
import { ensureConsultantInviteCode } from "@/server/consultant-invite";
import { getEcoSummaries } from "@/server/eco-lighthouse-data";
import { prisma } from "@/lib/db";
import { ConsultantInviteLink } from "./consultant-invite-link";

export async function ConsultantFollowUp({ groupId }: { groupId: string }) {
  const links = await prisma.corporateGroupTenant.findMany({
    where: { groupId, status: "ACTIVE" },
    select: { tenant: { select: { id: true, name: true } } },
    orderBy: { tenant: { name: "asc" } },
  });
  const tenantIds = links.map((link) => link.tenant.id);
  const inviteCode = await ensureConsultantInviteCode(groupId);
  const [summaries, settlement] = await Promise.all([
    getEcoSummaries(tenantIds),
    settlementForGroup(groupId),
  ]);

  const rows = links
    .map((link) => {
      const summary = summaries.get(link.tenant.id);
      return {
        id: link.tenant.id,
        name: link.tenant.name,
        percent: summary?.percent ?? 0,
        overdueCount: summary?.overdueCount ?? 0,
        annualReportMissing: summary?.annualReportMissing ?? true,
        goalsWithoutMeasurement: summary?.goalsWithoutMeasurement ?? 0,
      };
    })
    .sort((a, b) => a.percent - b.percent || b.overdueCount - a.overdueCount);

  return (
    <div className="space-y-4">
      {inviteCode ? <ConsultantInviteLink url={consultantInviteUrl(inviteCode)} /> : null}
      {settlement ? (
        <div className="rounded-lg border bg-white p-4">
          <p className="text-sm text-gray-500">Provisjon denne måneden</p>
          <p className="text-2xl font-bold">{formatCommissionKr(settlement.totalOre)}</p>
          <p className="text-sm text-gray-500">
            {settlement.billableCount} betalende bedrifter × {formatCommissionKr(settlement.commissionOrePerTenantMonth)}.
            AI-tillegget inngår ikke. Beløpet er det dere fakturerer HMS Nova.
          </p>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border bg-white">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Miljøstyring hos kundene</h2>
          <p className="text-sm text-gray-500">Bedrifter som henger etter, ligger øverst.</p>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="px-4 py-2 font-medium">Bedrift</th>
              <th className="px-4 py-2 font-medium">Kriterier</th>
              <th className="px-4 py-2 font-medium">Forfalt</th>
              <th className="px-4 py-2 font-medium">Årsdata</th>
              <th className="px-4 py-2 font-medium">Mål uten måling</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-gray-500" colSpan={5}>Ingen bedrifter er koblet til ennå.</td>
              </tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="px-4 py-2">
                  <Link href={`/konsern/bedrifter/${row.id}/miljofyrtarn`} className="font-medium underline">
                    {row.name}
                  </Link>
                </td>
                <td className="px-4 py-2">{row.percent} %</td>
                <td className="px-4 py-2">{row.overdueCount}</td>
                <td className="px-4 py-2">{row.annualReportMissing ? "Mangler" : "Registrert"}</td>
                <td className="px-4 py-2">{row.goalsWithoutMeasurement}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
