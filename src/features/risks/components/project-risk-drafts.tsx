"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { applyProjectRiskDrafts, previewProjectRiskDrafts } from "@/server/actions/risk.actions";
import { PROJECT_WORK_TYPES } from "@/features/risks/lib/project-risk-context";
import { useToast } from "@/hooks/use-toast";

interface DraftItem {
  title: string;
  beskrivelse: string;
  konsekvens: string;
  eksisterendeKontroller: string;
  level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  category:
    | "PSYCHOSOCIAL"
    | "ERGONOMIC"
    | "ORGANISATIONAL"
    | "PHYSICAL"
    | "SAFETY"
    | "HEALTH"
    | "OPERATIONAL"
    | "ENVIRONMENTAL";
  suggestedMeasures: string[];
}

export function ProjectRiskDrafts({
  riskAssessmentId,
  projectName,
  initialWorkType = "",
  autoPreview = false,
}: {
  riskAssessmentId: string;
  projectName: string;
  initialWorkType?: string;
  autoPreview?: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [workType, setWorkType] = useState(initialWorkType);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pending, startTransition] = useTransition();
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function loadDrafts(type: string) {
    const trimmed = type.trim();
    if (trimmed.length < 2) {
      setError("Skriv hva som skal utføres, for eksempel enebolig, leilighetsbygg eller rehabilitering.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await previewProjectRiskDrafts({ riskAssessmentId, workType: trimmed });
        if (!result.success || !result.data?.items?.length) {
          const message = result.error ?? "Kunne ikke lage forslag";
          setError(message);
          toast({ title: "Kunne ikke lage forslag", description: message, variant: "destructive" });
          return;
        }
        setItems(result.data.items);
        setSelected(new Set(result.data.items.map((_, index) => index)));
      } catch (caught: unknown) {
        const message = caught instanceof Error ? caught.message : "Kunne ikke lage forslag";
        setError(message);
        toast({ title: "Kunne ikke lage forslag", description: message, variant: "destructive" });
      }
    });
  }

  useEffect(() => {
    if (!autoPreview || started || initialWorkType.trim().length < 2) return;
    setStarted(true);
    loadDrafts(initialWorkType);
    // Forslaget skal hentes én gang når vurderingen åpnes fra prosjektet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPreview, initialWorkType, started]);

  function saveSelected() {
    const chosen = items.filter((_, index) => selected.has(index));
    if (chosen.length === 0) return;
    startTransition(async () => {
      const result = await applyProjectRiskDrafts({ riskAssessmentId, items: chosen });
      if (!result.success || !result.data) {
        setError(result.error ?? "Kunne ikke lagre");
        toast({ title: "Kunne ikke lagre", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: `${result.data.saved} risikopunkt er lagret` });
      setItems([]);
      setSelected(new Set());
      await queryClient.invalidateQueries({ queryKey: ["risks", "assessment", riskAssessmentId] });
      router.refresh();
    });
  }

  return (
    <section className="space-y-4 rounded-2xl border p-4">
      <div>
        <h2 className="font-semibold">Risikovurdering for {projectName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Utkast til virksomhetens egen vurdering av jobben (IK-HMS § 5 nr. 6). På byggeplass følger den også byggherreforskriften § 18. SHA-planen kopieres ikke. Du velger hva som skal lagres.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PROJECT_WORK_TYPES.map((type) => (
          <Button
            key={type}
            type="button"
            size="sm"
            variant={workType === type ? "default" : "outline"}
            className={workType === type ? undefined : "bg-transparent"}
            disabled={pending}
            onClick={() => setWorkType(type)}
          >
            {type}
          </Button>
        ))}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="project-work-type">Hva skal utføres</Label>
          <Input
            id="project-work-type"
            value={workType}
            onChange={(event) => setWorkType(event.target.value)}
            placeholder="F.eks. leilighetsbygg i tre etasjer"
            disabled={pending}
          />
        </div>
        <Button type="button" className="sm:self-end" disabled={pending} onClick={() => loadDrafts(workType)}>
          {pending && items.length === 0 ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          Lag forslag
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {items.length > 0 && (
        <div className="space-y-3">
          {items.map((item, index) => (
            <label key={`${item.title}-${index}`} className="block rounded-xl border p-3">
              <span className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={selected.has(index)}
                  onChange={(event) => {
                    setSelected((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.add(index);
                      else next.delete(index);
                      return next;
                    });
                  }}
                />
                <span>
                  <span className="font-medium">{item.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{item.beskrivelse}</span>
                  {item.suggestedMeasures.length > 0 && (
                    <span className="mt-2 block text-sm">
                      Tiltak: {item.suggestedMeasures.join(" · ")}
                    </span>
                  )}
                </span>
              </span>
            </label>
          ))}
          <Button type="button" disabled={pending || selected.size === 0} onClick={saveSelected}>
            {pending ? "Lagrer…" : `Lagre ${selected.size} valgte punkt`}
          </Button>
        </div>
      )}
    </section>
  );
}
