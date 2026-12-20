"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { uploadProjectDrawing } from "@/server/actions/drawing.actions";
import type { ProjectDrawingListItem } from "@/server/queries/drawing.queries";

export function ProjectDrawingsPanel({
  projectId,
  drawings,
}: {
  projectId: string;
  drawings: ProjectDrawingListItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [drawingNumber, setDrawingNumber] = useState("");
  const [title, setTitle] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [revision, setRevision] = useState("A");
  const [file, setFile] = useState<File | null>(null);

  function submit() {
    if (!file) {
      toast({ title: "Velg fil", description: "Last opp PDF eller bilde av tegningen.", variant: "destructive" });
      return;
    }
    startTransition(async () => {
      const form = new FormData();
      form.set("projectId", projectId);
      form.set("drawingNumber", drawingNumber);
      form.set("title", title);
      form.set("discipline", discipline);
      form.set("revision", revision);
      form.set("file", file);
      const result = await uploadProjectDrawing(form);
      if (!result.success) {
        toast({ title: "Kunne ikke laste opp", description: result.error, variant: "destructive" });
        return;
      }
      setDrawingNumber("");
      setTitle("");
      setDiscipline("");
      setRevision("A");
      setFile(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-2">
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Tegningsnummer</span>
          <Input value={drawingNumber} onChange={(event) => setDrawingNumber(event.target.value)} placeholder="F.eks. A-101" />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Navn</span>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="F.eks. Plan 1. etasje" />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Fag</span>
          <Input value={discipline} onChange={(event) => setDiscipline(event.target.value)} placeholder="Valgfritt" />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="font-medium">Revisjon</span>
          <Input value={revision} onChange={(event) => setRevision(event.target.value)} placeholder="A" />
        </label>
        <label className="space-y-1.5 text-sm md:col-span-2">
          <span className="font-medium">PDF eller bilde</span>
          <Input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <div className="md:col-span-2">
          <Button type="button" onClick={submit} disabled={pending}>
            {pending ? "Laster opp…" : "Last opp tegning"}
          </Button>
        </div>
      </div>

      {drawings.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ingen tegninger på prosjektet ennå.</p>
      ) : (
        <ul className="space-y-2">
          {drawings.map((drawing) => (
            <li key={drawing.id}>
              <Link
                href={`/dashboard/projects/${projectId}/drawings/${drawing.id}`}
                className="flex items-center justify-between rounded-xl border px-3 py-3 hover:bg-muted/50"
              >
                <span>
                  <span className="font-medium">{drawing.drawingNumber}</span>
                  <span className="ml-2 text-sm text-muted-foreground">{drawing.title}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  Rev. {drawing.currentRevision ?? "–"} · {drawing.pinCount} merker
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
