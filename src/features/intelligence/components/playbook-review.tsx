"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  approveIndustryPlaybook,
  refreshIndustryPatterns,
  rejectIndustryPlaybook,
  updateIndustryPlaybookContent,
} from "@/server/actions/industry-playbook.actions";

interface PlaybookRow {
  id: string;
  industry: string;
  patternKey: string;
  title: string;
  content: string;
  status: "DRAFT" | "APPROVED" | "REJECTED";
  tenantCount: number;
  eventCount: number;
}

export function PlaybookReview({ playbooks }: { playbooks: PlaybookRow[] }) {
  const [isPending, startTransition] = useTransition();
  const [drafts, setDrafts] = useState(playbooks);

  function refresh() {
    startTransition(async () => {
      await refreshIndustryPatterns();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={refresh} disabled={isPending} variant="outline">
          Oppdater mønstre
        </Button>
      </div>
      {drafts.length === 0 && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground text-center py-8">
              Ingen spillbøker enda. Minst 5 virksomheter må ha slått på mønsterlæring, og hvert
              mønster må ha nok hendelser.
            </p>
          </CardContent>
        </Card>
      )}
      {drafts.map((playbook) => (
        <Card key={playbook.id}>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-lg">{playbook.title}</CardTitle>
              <Badge variant={playbook.status === "APPROVED" ? "default" : "secondary"}>
                {playbook.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {playbook.industry} · {playbook.patternKey} · {playbook.tenantCount} virksomheter ·{" "}
              {playbook.eventCount} hendelser
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              value={playbook.title}
              onChange={(event) =>
                setDrafts((current) =>
                  current.map((row) =>
                    row.id === playbook.id ? { ...row, title: event.target.value } : row,
                  ),
                )
              }
            />
            <Textarea
              value={playbook.content}
              rows={8}
              onChange={(event) =>
                setDrafts((current) =>
                  current.map((row) =>
                    row.id === playbook.id ? { ...row, content: event.target.value } : row,
                  ),
                )
              }
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await updateIndustryPlaybookContent({
                      id: playbook.id,
                      title: playbook.title,
                      content: playbook.content,
                    });
                  })
                }
              >
                Lagre utkast
              </Button>
              <Button
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await approveIndustryPlaybook(playbook.id);
                  })
                }
              >
                Godkjenn til kunnskapsbasen
              </Button>
              <Button
                variant="outline"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await rejectIndustryPlaybook(playbook.id);
                  })
                }
              >
                Avvis
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
