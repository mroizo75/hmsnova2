"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { DrawingViewer } from "@/features/drawings/components/drawing-viewer";
import { uploadDrawingRevision } from "@/server/actions/drawing.actions";
import type { DrawingDetailView } from "@/server/queries/drawing.queries";

export function DrawingDetailContent({ drawing }: { drawing: DrawingDetailView }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [revisionId, setRevisionId] = useState(drawing.selectedRevisionId ?? drawing.currentRevisionId ?? drawing.revisions[0]?.id ?? "");
  const [pageNumber, setPageNumber] = useState(1);
  const [revision, setRevision] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const selected = drawing.revisions.find((item) => item.id === revisionId) ?? drawing.revisions[0];

  function uploadRevision() {
    if (!file || !revision.trim()) {
      toast({ title: "Mangler revisjon", description: "Oppgi revisjonsnummer og fil.", variant: "destructive" });
      return;
    }
    startTransition(async () => {
      const form = new FormData();
      form.set("projectId", drawing.projectId);
      form.set("drawingId", drawing.id);
      form.set("revision", revision);
      form.set("file", file);
      const result = await uploadDrawingRevision(form);
      if (!result.success) {
        toast({ title: "Kunne ikke laste opp", description: result.error, variant: "destructive" });
        return;
      }
      setRevision("");
      setFile(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted-foreground">{drawing.drawingNumber}</p>
        <h1 className="text-2xl font-semibold">{drawing.title}</h1>
        {drawing.discipline && <p className="text-sm text-muted-foreground">{drawing.discipline}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        {drawing.revisions.map((item) => (
          <Button
            key={item.id}
            type="button"
            size="sm"
            variant={item.id === selected?.id ? "default" : "outline"}
            className={item.id === selected?.id ? "" : "bg-transparent"}
            onClick={() => {
              setRevisionId(item.id);
              setPageNumber(1);
              router.push(`/dashboard/projects/${drawing.projectId}/drawings/${drawing.id}?revisionId=${item.id}`);
            }}
          >
            Rev. {item.revision}
            {item.id === drawing.currentRevisionId ? " · gjeldende" : ""}
          </Button>
        ))}
      </div>

      {selected && (
        <DrawingViewer
          previewUrls={selected.previewUrls}
          pins={drawing.pins}
          pageNumber={pageNumber}
          onPageChange={setPageNumber}
        />
      )}

      {selected && (
        <p className="text-sm">
          <a href={selected.fileUrl} className="underline" target="_blank" rel="noreferrer">
            Åpne originalfil
          </a>
        </p>
      )}

      <section className="space-y-3 rounded-2xl border p-4">
        <h2 className="font-semibold">Ny revisjon</h2>
        <p className="text-sm text-muted-foreground">
          Tidligere revisjoner og merker beholdes. Merker flyttes ikke automatisk.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          <Input value={revision} onChange={(event) => setRevision(event.target.value)} placeholder="F.eks. B" />
          <Input type="file" accept="application/pdf,image/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </div>
        <Button type="button" onClick={uploadRevision} disabled={pending}>
          {pending ? "Laster opp…" : "Last opp revisjon"}
        </Button>
      </section>
    </div>
  );
}
