import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { ArrowLeft } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { channelLabel } from "@/lib/acquisition/channels";
import { getTenantAcquisitionDetail } from "@/lib/acquisition/queries";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Kundereise | HMS Nova Admin",
};

export default async function AcquisitionCustomerPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { isSuperAdmin: true, isSupport: true },
  });
  if (!user?.isSuperAdmin && !user?.isSupport) redirect("/dashboard");

  const detail = await getTenantAcquisitionDetail(tenantId);
  if (!detail) notFound();

  const { acquisition, visitor, likelyQueries } = detail;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button asChild variant="outline" size="sm" className="bg-transparent">
          <Link href="/admin/trafikk">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Tilbake
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">{acquisition.tenant.name}</h1>
          <p className="text-muted-foreground">
            Registrert {acquisition.convertedAt.toLocaleString("nb-NO")} · {acquisition.tenant.orgNumber || "uten org.nr"}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Første kanal</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{channelLabel(acquisition.firstTouchChannel)}</p>
            <p className="text-sm text-muted-foreground">{acquisition.firstTouchSource}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Siste kanal</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{channelLabel(acquisition.lastTouchChannel)}</p>
            <p className="text-sm text-muted-foreground">{acquisition.lastTouchSource}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Sider før registrering</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{acquisition.pageViewsBefore}</p>
            <p className="text-sm text-muted-foreground">{acquisition.sessionsBefore} økter</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Attribusjon</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary">{acquisition.attributionQuality}</Badge>
            <p className="mt-2 text-sm text-muted-foreground">
              {acquisition.device || "ukjent enhet"} · {acquisition.country || "ukjent land"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Kilde ved registrering</CardTitle>
          <CardDescription>Første landing, kampanje og registreringsskjema</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase text-muted-foreground">Landingsside</p>
            <p className="font-medium">{acquisition.firstTouchLanding || "Ukjent"}</p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">Henviser</p>
            <p className="break-all font-medium">{acquisition.firstTouchReferrer || "Direkte / ukjent"}</p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">Kampanje / søkeord i lenke</p>
            <p className="font-medium">
              {acquisition.firstTouchCampaign || "Ingen kampanje"}
              {acquisition.firstTouchTerm ? ` · ${acquisition.firstTouchTerm}` : ""}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">Registrering</p>
            <p className="font-medium">
              {acquisition.registrationPath} · {acquisition.registrationSource}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sannsynlige søkeord til landingssiden</CardTitle>
          <CardDescription>
            Google oppgir ikke hvilket søk den enkelte kunden brukte. Dette er søkeordene som sendte trafikk til samme side de siste 28 dagene før registrering.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Søkeord</TableHead>
                <TableHead className="text-right">Klikk</TableHead>
                <TableHead className="text-right">Visninger</TableHead>
                <TableHead className="text-right">Posisjon</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {likelyQueries.rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-muted-foreground">
                    Ingen søkeord funnet for landingssiden
                  </TableCell>
                </TableRow>
              ) : (
                likelyQueries.rows.map((row) => (
                  <TableRow key={row.keys[0]}>
                    <TableCell>{row.keys[0]}</TableCell>
                    <TableCell className="text-right">{row.clicks}</TableCell>
                    <TableCell className="text-right">{row.impressions}</TableCell>
                    <TableCell className="text-right">{row.position.toFixed(1)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kundereise</CardTitle>
          <CardDescription>Sidene som ble sett før registrering</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tidspunkt</TableHead>
                <TableHead>Side</TableHead>
                <TableHead>Tittel</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!visitor || visitor.pageViews.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-muted-foreground">
                    Ingen lagret sidehistorikk for denne kunden
                  </TableCell>
                </TableRow>
              ) : (
                visitor.pageViews.map((view) => (
                  <TableRow key={view.id}>
                    <TableCell>{view.viewedAt.toLocaleString("nb-NO")}</TableCell>
                    <TableCell className="font-medium">{view.path}</TableCell>
                    <TableCell>{view.title || "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button asChild variant="outline" className="bg-transparent">
          <Link href={`/admin/tenants/${tenantId}`}>Åpne bedriften</Link>
        </Button>
        <Button asChild variant="outline" className="bg-transparent">
          <Link href={`/admin/registrations/${tenantId}`}>Åpne registreringen</Link>
        </Button>
      </div>
    </div>
  );
}
