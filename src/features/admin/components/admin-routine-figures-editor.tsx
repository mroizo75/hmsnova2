"use client";

import { useState, useTransition } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { RoutineFigure } from "@/lib/routine-content-model";
import {
  removeAdminRoutineTemplateFigure,
  uploadAdminRoutineTemplateFigure,
} from "@/server/actions/admin-template-library.actions";

interface AdminRoutineFiguresEditorProps {
  templateId: string;
  initialFigures: RoutineFigure[];
}

export function AdminRoutineFiguresEditor({
  templateId,
  initialFigures,
}: AdminRoutineFiguresEditorProps) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [figures, setFigures] = useState(initialFigures);
  const [caption, setCaption] = useState("");

  return (
    <div className="space-y-4">
      {figures.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {figures.map((figure) => (
            <figure key={figure.src} className="space-y-2 rounded-lg border p-3">
              <img src={figure.src} alt={figure.alt} className="w-full rounded-md border bg-white" />
              {figure.caption ? (
                <figcaption className="text-sm text-muted-foreground">{figure.caption}</figcaption>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const result = await removeAdminRoutineTemplateFigure(templateId, figure.src);
                    if (result.success) {
                      setFigures(result.data);
                    } else {
                      toast({
                        variant: "destructive",
                        title: "Kunne ikke fjerne bildet",
                        description: result.error.message,
                      });
                    }
                  });
                }}
              >
                <Trash2 className="mr-1 h-4 w-4" />
                Fjern bilde
              </Button>
            </figure>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Ingen bilder er lagt inn ennå.</p>
      )}

      <form
        className="space-y-3 rounded-lg border border-dashed p-4"
        action={(formData) => {
          formData.set("caption", caption);
          startTransition(async () => {
            const result = await uploadAdminRoutineTemplateFigure(templateId, formData);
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
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="admin-routine-figure-file">Last opp bilde</Label>
          <Input
            id="admin-routine-figure-file"
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            disabled={pending}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-routine-figure-caption">Bildetekst</Label>
          <Input
            id="admin-routine-figure-caption"
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="Hva viser bildet?"
            disabled={pending}
          />
        </div>
        <Button type="submit" size="sm" disabled={pending}>
          <ImagePlus className="mr-2 h-4 w-4" />
          Legg til bilde
        </Button>
      </form>
    </div>
  );
}
