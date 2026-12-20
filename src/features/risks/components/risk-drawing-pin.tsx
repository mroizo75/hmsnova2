"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { DrawingViewer } from "@/features/drawings/components/drawing-viewer";
import { saveRiskDrawingPin } from "@/server/actions/drawing.actions";
import type { NormalizedPoint } from "@/features/drawings/lib/drawing-coordinates";

interface DrawingOption {
  id: string;
  drawingNumber: string;
  title: string;
  revisionId: string | null;
  revision: string;
  previewUrls: string[];
}

export function RiskDrawingPin({
  riskId,
  drawings,
}: {
  riskId: string;
  drawings: DrawingOption[];
}) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [drawingId, setDrawingId] = useState(drawings[0]?.id ?? "");
  const [pageNumber, setPageNumber] = useState(1);
  const [pin, setPin] = useState<NormalizedPoint | null>(null);
  const selected = drawings.find((drawing) => drawing.id === drawingId) ?? drawings[0];

  if (!selected?.revisionId || selected.previewUrls.length === 0) return null;

  function save() {
    if (!pin || !selected.revisionId) return;
    startTransition(async () => {
      const result = await saveRiskDrawingPin({
        riskId,
        revisionId: selected.revisionId!,
        pageNumber,
        x: pin.x,
        y: pin.y,
      });
      if (!result.success) {
        toast({ title: "Kunne ikke merke", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: "Merket er lagret på tegningen" });
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border p-4">
      <h2 className="font-semibold">Merk på tegning</h2>
      <select
        value={selected.id}
        onChange={(event) => setDrawingId(event.target.value)}
        className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 text-sm"
      >
        {drawings.map((drawing) => (
          <option key={drawing.id} value={drawing.id}>
            {drawing.drawingNumber} · {drawing.title}
          </option>
        ))}
      </select>
      <DrawingViewer
        previewUrls={selected.previewUrls}
        pageNumber={pageNumber}
        selectedPin={pin}
        interactive
        onPageChange={setPageNumber}
        onPick={(point) => setPin(point)}
      />
      <Button type="button" disabled={!pin || pending} onClick={save}>
        {pending ? "Lagrer…" : "Lagre merke"}
      </Button>
    </section>
  );
}
