"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { compressIncidentImage } from "@/lib/compress-incident-image";
import { PRE_USE_PHOTO_MAX, TODAY_PRE_USE_LABELS, type PreUseItem, type PreUseResult, type TodayPreUseStatus } from "@/lib/equipment-pre-use";
import { recordEquipmentPreUseCheck } from "@/server/actions/equipment-approval.actions";

const STATUS_CLASS: Record<TodayPreUseStatus, string> = {
  MANGLER: "border-amber-300 bg-amber-100 text-amber-950",
  OK: "border-green-300 bg-green-100 text-green-900",
  AVVIK: "border-red-300 bg-red-100 text-red-900",
  UTE: "border-slate-300 bg-slate-100 text-slate-800",
};

type HistoryRow = {
  id: string;
  checkedOn: string;
  result: PreUseResult;
  note: string | null;
  performedBy: string;
  photos: Array<{ id: string; fileKey: string; name: string }>;
};

export function EquipmentPreUsePanel({
  equipmentId,
  operationalStatus,
  todayStatus,
  items,
  history,
  incidentHref,
}: {
  equipmentId: string;
  operationalStatus: "IN_USE" | "OUT_OF_SERVICE";
  todayStatus: TodayPreUseStatus;
  items: PreUseItem[];
  history: HistoryRow[];
  incidentHref: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const doneToday = todayStatus === "OK" || todayStatus === "AVVIK";

  function submit(formData: FormData) {
    startTransition(async () => {
      const originals = formData
        .getAll("photos")
        .filter((entry): entry is File => entry instanceof File && entry.size > 0);
      if (originals.length > PRE_USE_PHOTO_MAX) {
        toast({
          variant: "destructive",
          title: "For mange bilder",
          description: `Du kan legge ved maks ${PRE_USE_PHOTO_MAX} bilder.`,
        });
        return;
      }
      formData.delete("photos");
      try {
        for (const file of originals) {
          formData.append("photos", await compressIncidentImage(file));
        }
      } catch (error: unknown) {
        toast({
          variant: "destructive",
          title: "Bildet kunne ikke brukes",
          description: error instanceof Error ? error.message : "Velg bildet på nytt.",
        });
        return;
      }
      const result = await recordEquipmentPreUseCheck(equipmentId, formData);
      if (!result.success) {
        toast({
          variant: "destructive",
          title: "Kontrollen ble ikke lagret",
          description: "error" in result ? result.error.message : "Ukjent feil",
        });
        return;
      }
      toast({ title: result.data.result === "OK" ? "Dagens kontroll er utført" : "Avvik registrert. Utstyret skal ikke brukes." });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Kontroll før bruk</CardTitle>
          <Badge variant="outline" className={STATUS_CLASS[todayStatus]}>
            {TODAY_PRE_USE_LABELS[todayStatus]}
          </Badge>
        </div>
        <CardDescription>
          FuA § 10-6, § 12-5 og § 12-8. Følg også produsentens bruksanvisning.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {operationalStatus === "OUT_OF_SERVICE" ? (
          <p className="text-sm">Utstyret er tatt ut av bruk og skal ikke kontrolleres for ny bruk.</p>
        ) : doneToday ? (
          <p className="text-sm">Dagens kontroll er registrert. Neste kontroll er neste dag utstyret skal brukes.</p>
        ) : (
          <form action={submit} className="space-y-3">
            <p className="text-sm">Kryss av hvert punkt som er i orden.</p>
            {items.map((item) => (
              <label key={item.id} className="flex items-start gap-3 text-sm">
                <input type="checkbox" name="ok" value={item.id} className="mt-1" />
                <span>{item.prompt}</span>
              </label>
            ))}
            <label className="block space-y-1 text-sm">
              <span>Feil som ble funnet</span>
              <textarea
                name="note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                placeholder="Fyll ut hvis et punkt ikke er i orden"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>Bilder</span>
              <input
                type="file"
                name="photos"
                accept="image/*"
                multiple
                className="block w-full text-sm"
              />
              <span className="text-muted-foreground">
                Valgfritt. Ta bilde av utstyret eller feilen, maks {PRE_USE_PHOTO_MAX} bilder.
              </span>
            </label>
            <p className="text-sm text-red-800">
              Et punkt som ikke er i orden betyr at utstyret tas ut av bruk til feilen er rettet.
            </p>
            <Button type="submit" disabled={pending}>
              {pending ? "Lagrer…" : "Registrer dagens kontroll"}
            </Button>
          </form>
        )}

        {todayStatus === "AVVIK" && (
          <Button asChild variant="outline" className="bg-transparent">
            <Link href={incidentHref}>Registrer avvik</Link>
          </Button>
        )}

        {history.length > 0 && (
          <ul className="space-y-2 text-sm">
            {history.map((row) => (
              <li key={row.id} className="rounded-md border px-3 py-2">
                <p>
                  {new Intl.DateTimeFormat("nb-NO", { timeZone: "Europe/Oslo", dateStyle: "medium" }).format(new Date(row.checkedOn))}
                  {" · "}
                  {row.result === "OK" ? "I orden" : "Avvik"}
                  {" · "}
                  {row.performedBy}
                </p>
                {row.note && <p className="text-muted-foreground">{row.note}</p>}
                {row.photos.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {row.photos.map((photo) => (
                      <a key={photo.id} href={`/api/files/${photo.fileKey}`} target="_blank" rel="noopener noreferrer">
                        <img
                          src={`/api/files/${photo.fileKey}`}
                          alt={photo.name}
                          className="h-20 w-20 rounded-md border object-cover"
                        />
                      </a>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
