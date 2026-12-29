import Link from "next/link";
import { HardHat } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fetchPendingSjaApprovals } from "@/server/queries/sja.queries";
import { SjaAcknowledgeButton } from "@/components/sja/sja-acknowledge-button";

interface SjaPendingApprovalsProps {
  detailHrefBase: "/ansatt/sja" | "/dashboard/sja";
}

export async function SjaPendingApprovals({ detailHrefBase }: SjaPendingApprovalsProps) {
  const pending = await fetchPendingSjaApprovals();
  if (pending.length === 0) return null;

  return (
    <Card className="border-amber-300 bg-amber-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <HardHat className="h-5 w-5 text-amber-700" />
          SJA venter på din godkjenning
        </CardTitle>
        <CardDescription>
          Les gjennom farer og tiltak, og godkjenn før SJA-en kan sendes inn.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pending.map(
          (item: {
            analysis: {
              id: string;
              title: string;
              sjaNummer: string | null;
              workLocation: string;
            };
          }) => (
            <div key={item.analysis.id} className="rounded-lg border bg-white p-3 space-y-3">
              <div>
                <p className="font-medium">{item.analysis.title}</p>
                <p className="text-xs text-muted-foreground">
                  {item.analysis.sjaNummer ? `${item.analysis.sjaNummer} · ` : ""}
                  {item.analysis.workLocation}
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`${detailHrefBase}/${item.analysis.id}`}>Les SJA</Link>
              </Button>
              <SjaAcknowledgeButton analysisId={item.analysis.id} />
            </div>
          ),
        )}
      </CardContent>
    </Card>
  );
}
