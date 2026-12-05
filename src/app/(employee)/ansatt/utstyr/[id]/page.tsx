import Link from "next/link";
import { notFound } from "next/navigation";
import { EquipmentPreUsePanel } from "@/features/equipment-approval/components/equipment-pre-use-panel";
import { equipmentCategoryLabel } from "@/lib/equipment-approval";
import { getEquipmentPreUse } from "@/server/queries/equipment-approval.queries";

export default async function EmployeeEquipmentCheckPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const equipment = await getEquipmentPreUse(id);
  if (!equipment) notFound();

  return (
    <div className="container mx-auto space-y-4 px-4 py-6">
      <Link href="/ansatt/utstyr" className="text-sm text-muted-foreground">
        Tilbake til utstyr
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{equipment.name}</h1>
        <p className="text-sm text-muted-foreground">
          {equipmentCategoryLabel(equipment.category)}
          {equipment.location ? ` · ${equipment.location}` : ""}
        </p>
      </div>
      <EquipmentPreUsePanel
        equipmentId={equipment.id}
        operationalStatus={equipment.operationalStatus}
        todayStatus={equipment.todayStatus}
        items={equipment.preUseItems}
        history={equipment.preUseHistory}
        incidentHref={`/ansatt/avvik/ny?equipmentId=${equipment.id}`}
      />
    </div>
  );
}
