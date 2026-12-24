import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { channelLabel } from "@/lib/acquisition/channels";
import { prisma } from "@/lib/db";

export async function TenantAcquisitionCard({ tenantId }: { tenantId: string }) {
  const acquisition = await prisma.tenantAcquisition.findUnique({
    where: { tenantId },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hvor kunden kom fra</CardTitle>
        <CardDescription>Første og siste berøring før registrering</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!acquisition ? (
          <p className="text-sm text-muted-foreground">
            Ingen kildedata for denne kunden. Eldre registreringer og kunder opprettet manuelt har ikke spor.
          </p>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">Første kanal</p>
                <p className="mt-1 font-medium">{channelLabel(acquisition.firstTouchChannel)}</p>
                <p className="text-sm text-muted-foreground">{acquisition.firstTouchSource}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">Siste kanal</p>
                <p className="mt-1 font-medium">{channelLabel(acquisition.lastTouchChannel)}</p>
                <p className="text-sm text-muted-foreground">{acquisition.lastTouchSource}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">Landingsside</p>
                <p className="mt-1 font-medium">{acquisition.firstTouchLanding || "Ukjent"}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">Kampanje</p>
                <p className="mt-1 font-medium">{acquisition.firstTouchCampaign || "Ingen"}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{acquisition.pageViewsBefore} sider før registrering</Badge>
              <Badge variant="secondary">{acquisition.attributionQuality}</Badge>
            </div>
            <Button asChild variant="outline" className="bg-transparent">
              <Link href={`/admin/trafikk/${tenantId}`}>Åpne kundereisen</Link>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
