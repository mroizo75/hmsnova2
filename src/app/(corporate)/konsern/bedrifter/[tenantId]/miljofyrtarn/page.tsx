import { notFound } from "next/navigation";
import { getGroupTenantInfo } from "@/server/actions/corporate-group-read.actions";
import { getEcoBoard } from "@/server/eco-lighthouse-data";
import { EcoLighthouseBoard } from "@/features/environment/components/eco-lighthouse-board";
import { EcoLighthouseFormPack } from "@/features/environment/components/eco-lighthouse-form-pack";
import { requireCorporateGroupContext, hasGroupPermission } from "@/lib/corporate-group-context";
import { listEcoFormsForTenant } from "@/server/eco-lighthouse-forms";

export default async function KonsernEcoLighthousePage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const tenant = await getGroupTenantInfo(tenantId);
  if (!tenant) notFound();

  const [board, forms, context] = await Promise.all([
    getEcoBoard(tenantId),
    listEcoFormsForTenant(tenantId),
    requireCorporateGroupContext(),
  ]);

  return (
    <div className="space-y-4">
      <EcoLighthouseFormPack
        forms={forms}
        canGive={hasGroupPermission(context.groupRole, "canDistributeContent")}
        tenantId={tenantId}
        fillLinks={false}
      />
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
