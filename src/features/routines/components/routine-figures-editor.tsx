"use client";

import { useState, useTransition } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { RoutineFigure } from "@/lib/routine-content-model";
import {
  removeRoutineFigure,
  updateRoutineFigure,
  uploadRoutineFigure,
} from "@/server/actions/routine-media.actions";

interface RoutineFiguresEditorProps {
  routineId: string;
  initialFigures: RoutineFigure[];
  disabled?: boolean;
}

export function RoutineFiguresEditor({
  routineId,
  initialFigures,
  disabled = false,
}: RoutineFiguresEditorProps) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [figures, setFigures] = useState(initialFigures);
  const [caption, setCaption] = useState("");

  const handleUpload = (formData: FormData) => {
    startTransition(async () => {
      const result = await uploadRoutineFigure(routineId, formData);
      if (result.success) {
        setFigures(result.data);
        setCaption("");
        toast({ title: "Bildet er lagret" });
      } else {
        toast({
          variant: "destructive",
          title: "Kunne ikke laste opp bildet",
          description: result.error.message,
        });
      }
    });
  };

  const handleRemove = (src: string) => {
    startTransition(async () => {
      const result = await removeRoutineFigure(routineId, src);
      if (result.success) {
        setFigures(result.data);
        toast({ title: "Bildet er fjernet" });
      } else {
        toast({
          variant: "destructive",
          title: "Kunne ikke fjerne bildet",
          description: result.error.message,
        });
      }
    });
  };

  const handleCaptionBlur = (figure: RoutineFigure, nextCaption: string) => {
    if (nextCaption.trim() === figure.caption) return;
    startTransition(async () => {
      const result = await updateRoutineFigure(routineId, figure.src, {
        alt: nextCaption.trim() || figure.alt,
        caption: nextCaption,
      });
      if (result.success) {
        setFigures(result.data);
      }
    });
  };

  return (
    <div className="space-y-4">
      {figures.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {figures.map((figure) => (
            <figure key={figure.src} className="space-y-2 rounded-lg border p-3">
              <img src={figure.src} alt={figure.alt} className="w-full rounded-md border bg-white" />
              <Input
                defaultValue={figure.caption}
                placeholder="Bildetekst"
                disabled={disabled || pending}
                onBlur={(event) => handleCaptionBlur(figure, event.target.value)}
              />
              {!disabled ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  disabled={pending}
                  onClick={() => handleRemove(figure.src)}
                >
                  <Trash2 className="mr-1 h-4 w-4" />
                  Fjern bilde
                </Button>
              ) : null}
            </figure>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Ingen bilder er lagt inn ennå.</p>
      )}

      {!disabled ? (
        <div className="space-y-3 rounded-lg border border-dashed p-4">
          <div className="space-y-2">
            <Label htmlFor="routine-figure-file">Last opp bilde</Label>
            <Input
              id="routine-figure-file"
              name="file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={pending}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="routine-figure-caption">Bildetekst</Label>
            <Input
              id="routine-figure-caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Hva viser bildet?"
              disabled={pending}
            />
          </div>
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => {
              const input = document.getElementById("routine-figure-file") as HTMLInputElement | null;
              const file = input?.files?.[0];
              if (!file) {
                toast({
                  variant: "destructive",
                  title: "Velg et bilde",
                });
                return;
              }
              const formData = new FormData();
              formData.set("file", file);
              formData.set("caption", caption);
              handleUpload(formData);
            }}
          >
            <ImagePlus className="mr-2 h-4 w-4" />
            Legg til bilde
          </Button>
        </div>
      ) : null}
    </div>
  );
}
