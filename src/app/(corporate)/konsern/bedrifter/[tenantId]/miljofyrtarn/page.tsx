import { notFound } from "next/navigation";
import { getGroupTenantInfo } from "@/server/actions/corporate-group-read.actions";
import { getEcoBoard } from "@/server/eco-lighthouse-data";
import { EcoLighthouseBoard } from "@/features/environment/components/eco-lighthouse-board";

export default async function KonsernEcoLighthousePage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const tenant = await getGroupTenantInfo(tenantId);
  if (!tenant) notFound();

  const board = await getEcoBoard(tenantId);

  return (
    <div className="space-y-4">
      <EcoLighthouseBoard
        rows={board.rows}
        percent={board.progress.percent}
        documented={board.progress.documented}
        relevant={board.progress.relevant}
        canUpdate={false}
        showModuleLinks={false}
        evidenceOptions={board.evidenceOptions}
        readOnlyNote={
          board.goalsWithoutMeasurement > 0
            ? `${board.goalsWithoutMeasurement} miljømål mangler måling.`
            : "Konsulenten ser punktene. Bedriften oppdaterer dem i sin miljøstyring."
        }
      />
    </div>
  );
}
