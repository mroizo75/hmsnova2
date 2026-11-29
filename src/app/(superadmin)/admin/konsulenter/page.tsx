import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { formatCommissionKr } from "@/lib/consultant-commission";
import { listConsultantSettlements } from "@/server/consultant-settlement";

export default async function AdminConsultantsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isSuperAdmin) {
    return <div className="p-8">Ingen tilgang</div>;
  }

  const rows = await listConsultantSettlements();
  const totalOre = rows.reduce((sum, row) => sum + row.totalOre, 0);
  const monthLabel = new Date().toLocaleDateString("nb-NO", { month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Konsulentoppgjør</h1>
        <p className="mt-1 text-sm text-gray-500">
          {monthLabel}. Dette er beløpet vi skal betale, sjekket mot fakturaen konsulenten sender.
          Grunnlaget er aktive abonnement med pris over 0 kr. Prøveperiode, oppsagte og AI-tillegg teller ikke.
        </p>
      </div>

      <div className="rounded-lg border bg-white p-4">
        <p className="text-sm text-gray-500">Sum denne måneden</p>
        <p className="text-3xl font-bold">{formatCommissionKr(totalOre)}</p>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-gray-500">Ingen konsern er merket som konsulent ennå.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <details key={row.groupId} className="rounded-lg border bg-white">
              <summary className="cursor-pointer list-none px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{row.name}</p>
                    <p className="text-sm text-gray-500">
                      {row.orgNumber ? `Org.nr ${row.orgNumber} · ` : ""}
                      {formatCommissionKr(row.commissionOrePerTenantMonth)} per bedrift
                      {row.approved ? "" : " · ikke godkjent partner"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatCommissionKr(row.totalOre)}</p>
                    <p className="text-sm text-gray-500">{row.billableCount} bedrifter</p>
                  </div>
                </div>
              </summary>
              <div className="border-t px-4 py-3">
                <Link href={`/admin/konsern/${row.groupId}`} className="text-sm underline">
                  Endre sats
                </Link>
                {row.lines.length === 0 ? (
                  <p className="mt-2 text-sm text-gray-500">Ingen tellende bedrifter.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm">
                    {row.lines.map((line) => (
                      <li key={line.tenantId}>
                        {line.name}
                        {line.orgNumber ? ` · ${line.orgNumber}` : ""}
                        {` · ${formatCommissionKr(row.commissionOrePerTenantMonth)}`}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
