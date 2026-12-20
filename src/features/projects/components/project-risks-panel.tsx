"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { updateRiskAssessment } from "@/server/actions/risk.actions";

export interface ProjectRiskRow {
  id: string;
  title: string;
  assessmentYear: number;
  approvedAt: string | null;
  openCount: number;
  highScore: number | null;
}

export function ProjectRisksPanel({
  projectId,
  assessments,
  unlinked,
  canManage,
}: {
  projectId: string;
  assessments: ProjectRiskRow[];
  unlinked: Array<{ id: string; title: string; assessmentYear: number }>;
  canManage: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState("");

  function linkAssessment() {
    if (!selectedId) return;
    startTransition(async () => {
      const result = await updateRiskAssessment({ id: selectedId, projectId });
      if (!result.success) {
        toast({ title: "Kunne ikke knytte vurderingen", description: result.error, variant: "destructive" });
        return;
      }
      setSelectedId("");
      router.refresh();
    });
  }

  function unlink(id: string) {
    startTransition(async () => {
      const result = await updateRiskAssessment({ id, projectId: null });
      if (!result.success) {
        toast({ title: "Kunne ikke løsne vurderingen", description: result.error, variant: "destructive" });
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Risikovurderinger for prosjektet (IK-HMS § 5 nr. 6).
        </p>
        {canManage && (
          <Button size="sm" asChild>
            <Link href={`/dashboard/risks/new?projectId=${projectId}`}>Ny risikovurdering</Link>
          </Button>
        )}
      </div>

      {assessments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ingen risikovurdering er knyttet til prosjektet.</p>
      ) : (
        <ul className="space-y-2">
          {assessments.map((assessment) => (
            <li key={assessment.id} className="flex items-center justify-between rounded-xl border px-3 py-3">
              <Link href={`/dashboard/risks/assessment/${assessment.id}`} className="min-w-0">
                <p className="font-medium">{assessment.title}</p>
                <p className="text-sm text-muted-foreground">
                  {assessment.assessmentYear} · {assessment.openCount} åpne
                  {assessment.highScore != null ? ` · høyeste score ${assessment.highScore}` : ""}
                  {assessment.approvedAt ? " · godkjent" : " · ikke godkjent"}
                </p>
              </Link>
              {canManage && (
                <Button type="button" variant="outline" size="sm" className="bg-transparent" disabled={pending} onClick={() => unlink(assessment.id)}>
                  Løsne
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && unlinked.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <select
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}
            className="h-10 min-w-64 rounded-md border border-border bg-transparent px-3 text-sm"
          >
            <option value="">Knytt eksisterende vurdering</option>
            {unlinked.map((assessment) => (
              <option key={assessment.id} value={assessment.id}>
                {assessment.title} ({assessment.assessmentYear})
              </option>
            ))}
          </select>
          <Button type="button" disabled={!selectedId || pending} onClick={linkAssessment}>
            Knytt til prosjektet
          </Button>
        </div>
      )}
    </div>
  );
}
