import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { equipmentCategoryLabel } from "@/lib/equipment-approval";
import { TODAY_PRE_USE_LABELS } from "@/lib/equipment-pre-use";
import { listEquipmentPreUse } from "@/server/queries/equipment-approval.queries";

export default async function EmployeeEquipmentPage() {
  const items = await listEquipmentPreUse();
  if (!items) redirect("/ansatt");

  return (
    <div className="container mx-auto space-y-4 px-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">Kontroll før bruk</h1>
        <p className="text-sm text-muted-foreground">
          Utfør kontrollen den dagen utstyret skal brukes. FuA § 12-8.
        </p>
      </div>
      {items.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-sm text-muted-foreground">Ingen utstyr er registrert.</CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/ansatt/utstyr/${item.id}`} className="block rounded-lg border bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {equipmentCategoryLabel(item.category)}
                      {item.location ? ` · ${item.location}` : ""}
                    </p>
                  </div>
                  <Badge variant="outline">{TODAY_PRE_USE_LABELS[item.todayStatus]}</Badge>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
