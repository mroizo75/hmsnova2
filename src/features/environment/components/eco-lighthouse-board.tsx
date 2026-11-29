"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ECO_LIGHTHOUSE_THEMES, ECO_THEME_LABELS, type EcoLighthouseTheme } from "@/lib/eco-lighthouse-criteria";
import { updateEcoLighthouseItem } from "@/server/actions/eco-lighthouse.actions";
import type { EcoBoardRow } from "@/server/eco-lighthouse-data";
import type { EcoStatus } from "@/lib/eco-lighthouse-status";

const STATUS_LABELS: Record<EcoStatus, string> = {
  NOT_STARTED: "Ikke startet",
  IN_PROGRESS: "Pågår",
  DOCUMENTED: "Dokumentert",
  NOT_RELEVANT: "Ikke relevant",
};

function statusClass(status: EcoStatus): string {
  if (status === "DOCUMENTED") return "bg-green-100 text-green-800 border-green-300";
  if (status === "IN_PROGRESS") return "bg-blue-100 text-blue-800 border-blue-300";
  if (status === "NOT_RELEVANT") return "bg-gray-100 text-gray-700 border-gray-300";
  return "bg-amber-100 text-amber-900 border-amber-300";
}

interface EcoLighthouseBoardProps {
  rows: EcoBoardRow[];
  percent: number;
  documented: number;
  relevant: number;
  canUpdate: boolean;
  readOnlyNote?: string;
}

export function EcoLighthouseBoard({
  rows,
  percent,
  documented,
  relevant,
  canUpdate,
  readOnlyNote,
}: EcoLighthouseBoardProps) {
  const themes = ECO_LIGHTHOUSE_THEMES.filter((theme) => rows.some((row) => row.theme === theme));

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4">
        <p className="text-sm text-muted-foreground">Dokumenterte kriterier</p>
        <p className="text-3xl font-bold">{percent} %</p>
        <p className="text-sm text-muted-foreground">
          {documented} av {relevant}. Punkter merket ikke relevant er holdt utenfor.
        </p>
        {readOnlyNote ? <p className="mt-2 text-sm text-muted-foreground">{readOnlyNote}</p> : null}
      </div>

      {themes.map((theme) => (
        <section key={theme} className="space-y-3">
          <h2 className="text-lg font-semibold">{ECO_THEME_LABELS[theme as EcoLighthouseTheme] ?? theme}</h2>
          {rows
            .filter((row) => row.theme === theme)
            .sort((a, b) => a.criterionId.localeCompare(b.criterionId))
            .map((row) => (
              <CriterionCard key={row.id} row={row} canUpdate={canUpdate} />
            ))}
        </section>
      ))}
    </div>
  );
}

function CriterionCard({ row, canUpdate }: { row: EcoBoardRow; canUpdate: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<EcoStatus>(row.manualStatus);
  const [comment, setComment] = useState(row.comment ?? "");
  const [dueDate, setDueDate] = useState(row.dueDate ? row.dueDate.slice(0, 10) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    const result = await updateEcoLighthouseItem({
      id: row.id,
      status,
      comment,
      dueDate,
    });
    setSaving(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <article className="rounded-lg border p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">#{row.criterionId}</p>
          <h3 className="font-medium">{row.title}</h3>
          <p className="text-sm text-muted-foreground">{row.summary}</p>
        </div>
        <Badge className={statusClass(row.status)}>{STATUS_LABELS[row.status]}</Badge>
      </div>
      {row.autoSatisfied ? (
        <p className="text-sm text-green-700">Oppfylt av data som allerede ligger i HMS Nova.</p>
      ) : null}
      {canUpdate ? (
        <div className="grid gap-3 md:grid-cols-[180px_180px_1fr]">
          <label className="space-y-1 text-sm">
            <span>Status</span>
            <select
              className="block w-full rounded-md border bg-transparent px-2 py-2 text-sm"
              value={status}
              onChange={(event) => setStatus(event.target.value as EcoStatus)}
              disabled={saving}
            >
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span>Frist</span>
            <input
              type="date"
              className="block w-full rounded-md border bg-transparent px-2 py-2 text-sm"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              disabled={saving}
            />
          </label>
          <label className="space-y-1 text-sm md:col-span-3">
            <span>Kommentar og bevis</span>
            <Textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={2}
              disabled={saving}
              placeholder="Hvor ligger dokumentasjonen, eller hvorfor punktet ikke gjelder."
            />
          </label>
          <div className="md:col-span-3 flex items-center gap-3">
            <Button type="button" size="sm" onClick={save} disabled={saving}>
              {saving ? "Lagrer..." : "Lagre"}
            </Button>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </div>
        </div>
      ) : row.comment ? (
        <p className="text-sm">{row.comment}</p>
      ) : null}
    </article>
  );
}
