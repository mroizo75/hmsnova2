import Link from "next/link";
import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  MousePointerClick,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveDateRange, formatNumber, formatPercent } from "@/lib/acquisition/dates";
import { channelLabel } from "@/lib/acquisition/channels";
import { getAcquisitionDashboard, type MetricDelta } from "@/lib/acquisition/queries";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AcquisitionRangeForm } from "@/features/admin/components/acquisition-range-form";
import { SearchConsoleChart, SiteTrafficChart } from "@/features/admin/components/acquisition-charts";
import { CampaignLinkBuilder } from "@/features/admin/components/campaign-link-builder";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trafikk og kundekilder | HMS Nova Admin",
  description: "Search Console, besøk og hvor nye kunder kommer fra",
};

function Delta({ metric, invert = false }: { metric: MetricDelta; invert?: boolean }) {
  if (metric.change == null) {
    return <p className="text-xs text-muted-foreground">Ingen sammenligning</p>;
  }
  const positive = invert ? metric.change < 0 : metric.change > 0;
  const Icon = metric.change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <p className={`flex items-center gap-1 text-xs ${positive ? "text-green-700" : "text-muted-foreground"}`}>
      <Icon className="h-3 w-3" />
      {metric.change > 0 ? "+" : ""}
      {metric.change.toFixed(1).replace(".", ",")} % mot forrige periode
    </p>
  );
}

function SearchTable({
  rows,
  keyLabel,
  showConversions = false,
}: {
  rows: Array<{ key: string; clicks: number; impressions: number; ctr: number; position: number; conversions?: number }>;
  keyLabel: string;
  showConversions?: boolean;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{keyLabel}</TableHead>
          <TableHead className="text-right">Klikk</TableHead>
          <TableHead className="text-right">Visninger</TableHead>
          <TableHead className="text-right">CTR</TableHead>
          <TableHead className="text-right">Posisjon</TableHead>
          {showConversions && <TableHead className="text-right">Kunder</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={showConversions ? 6 : 5} className="text-muted-foreground">
              Ingen data i perioden
            </TableCell>
          </TableRow>
        ) : (
          rows.map((row) => (
            <TableRow key={row.key}>
              <TableCell className="max-w-[320px] truncate font-medium">{row.key || "(ikke oppgitt)"}</TableCell>
              <TableCell className="text-right">{formatNumber(row.clicks)}</TableCell>
              <TableCell className="text-right">{formatNumber(row.impressions)}</TableCell>
              <TableCell className="text-right">{formatPercent(row.ctr * 100)}</TableCell>
              <TableCell className="text-right">{formatNumber(row.position, 1)}</TableCell>
              {showConversions && <TableCell className="text-right">{row.conversions ?? 0}</TableCell>}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}

export default async function AcquisitionPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string; q?: string }>;
}) {
  const params = await searchParams;
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { isSuperAdmin: true, isSupport: true },
  });
  if (!user?.isSuperAdmin && !user?.isSupport) redirect("/dashboard");

  const range = resolveDateRange({ preset: params.preset, from: params.from, to: params.to });
  const data = await getAcquisitionDashboard(range);
  const query = params.q?.trim().toLowerCase() ?? "";
  const customers = query
    ? data.customers.filter((row) =>
        [row.name, row.orgNumber, row.firstTouchSource, row.firstTouchLanding, row.campaign, channelLabel(row.firstTouchChannel)]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query)),
      )
    : data.customers;

  const exportHref = `/api/admin/acquisition/export?preset=${range.preset}&from=${range.startIso}&to=${range.endIso}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Trafikk og kundekilder</h1>
          <p className="text-muted-foreground">
            Search Console, besøk på hmsnova.no og hvilken kanal som faktisk ga nye kunder
          </p>
        </div>
        <Button asChild variant="outline" className="bg-transparent">
          <a href={exportHref}>
            <Download className="mr-2 h-4 w-4" />
            Eksporter kunder
          </a>
        </Button>
      </div>

      <Suspense>
        <AcquisitionRangeForm preset={range.preset} from={range.startIso} to={range.endIso} />
      </Suspense>

      <CampaignLinkBuilder />

      {data.searchConsole.error && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="pt-6 text-sm text-amber-900">
            Search Console: {data.searchConsole.error}. Besøks- og kundedata vises likevel.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Klikk fra Google</CardTitle>
            <MousePointerClick className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.searchConsole.clicks.value)}</div>
            <Delta metric={data.searchConsole.clicks} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Visninger i Google</CardTitle>
            <Search className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.searchConsole.impressions.value)}</div>
            <Delta metric={data.searchConsole.impressions} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Besøkende</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.site.visitors.value)}</div>
            <Delta metric={data.site.visitors} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Nye kunder</CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.site.registrations.value)}</div>
            <Delta metric={data.site.registrations} />
            <p className="mt-1 text-xs text-muted-foreground">
              Konvertering {formatPercent(data.site.conversionRate.value)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">CTR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPercent(data.searchConsole.ctr.value)}</div>
            <Delta metric={data.searchConsole.ctr} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Gj.snittlig posisjon</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.searchConsole.position.value, 1)}</div>
            <Delta metric={data.searchConsole.position} invert />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Sidevisninger</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.site.visits.value)}</div>
            <Delta metric={data.site.visits} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Åpnet registrering</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.site.registrationStarts.value)}</div>
            <Delta metric={data.site.registrationStarts} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SearchConsoleChart data={data.searchConsole.series} />
        <SiteTrafficChart data={data.site.series} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Trakt fra besøk til kunde</CardTitle>
          <CardDescription>Hvor mange som går videre i perioden</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          {data.site.funnel.map((step) => (
            <div key={step.key} className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">{step.label}</p>
              <p className="text-2xl font-bold">{formatNumber(step.count)}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Tabs defaultValue="kunder">
        <TabsList>
          <TabsTrigger value="kunder">Kunder</TabsTrigger>
          <TabsTrigger value="sok">Søkeord</TabsTrigger>
          <TabsTrigger value="sider">Sider</TabsTrigger>
          <TabsTrigger value="kanaler">Kanaler</TabsTrigger>
          <TabsTrigger value="kampanjer">Kampanjer</TabsTrigger>
          <TabsTrigger value="muligheter">Muligheter</TabsTrigger>
        </TabsList>

        <TabsContent value="kunder" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Nye kunder og kilde</CardTitle>
              <CardDescription>
                {data.unknownCustomers > 0
                  ? `${data.unknownCustomers} registreringer i perioden mangler spor, typisk eldre eller manuelt opprettet.`
                  : "Hver rad viser første kanal, landingsside og kundereise."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form className="flex gap-2">
                <input type="hidden" name="preset" value={range.preset} />
                <input type="hidden" name="from" value={range.startIso} />
                <input type="hidden" name="to" value={range.endIso} />
                <input
                  name="q"
                  defaultValue={params.q ?? ""}
                  placeholder="Søk etter bedrift, kanal eller landingsside"
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                <Button type="submit" size="sm">
                  Søk
                </Button>
              </form>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bedrift</TableHead>
                    <TableHead>Første kanal</TableHead>
                    <TableHead>Landingsside</TableHead>
                    <TableHead>Kampanje</TableHead>
                    <TableHead>Siste kanal</TableHead>
                    <TableHead className="text-right">Sider</TableHead>
                    <TableHead>Dato</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-muted-foreground">
                        Ingen sporede kunder i perioden
                      </TableCell>
                    </TableRow>
                  ) : (
                    customers.map((row) => (
                      <TableRow key={row.tenantId}>
                        <TableCell>
                          <Link href={`/admin/trafikk/${row.tenantId}`} className="font-medium hover:underline">
                            {row.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">{row.orgNumber || "Uten org.nr"}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{channelLabel(row.firstTouchChannel)}</Badge>
                          <p className="text-xs text-muted-foreground">{row.firstTouchSource}</p>
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate">{row.firstTouchLanding || "—"}</TableCell>
                        <TableCell>{row.campaign || "—"}</TableCell>
                        <TableCell>{channelLabel(row.lastTouchChannel)}</TableCell>
                        <TableCell className="text-right">{row.pageViewsBefore}</TableCell>
                        <TableCell>{row.convertedAt.toLocaleDateString("nb-NO")}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sok">
          <Card>
            <CardHeader>
              <CardTitle>Søkeord i Google</CardTitle>
              <CardDescription>Samme type oversikt som Search Console, sortert etter klikk</CardDescription>
            </CardHeader>
            <CardContent>
              <SearchTable rows={data.searchConsole.queries} keyLabel="Søkeord" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sider" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Sider i Google</CardTitle>
              <CardDescription>Klikk, posisjon og hvor mange kunder som landet på siden</CardDescription>
            </CardHeader>
            <CardContent>
              <SearchTable rows={data.searchConsole.pages} keyLabel="Side" showConversions />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Landingssider som gir kunder</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Landingsside</TableHead>
                    <TableHead className="text-right">Besøkende</TableHead>
                    <TableHead className="text-right">Kunder</TableHead>
                    <TableHead className="text-right">Konvertering</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.site.landingPages.map((row) => (
                    <TableRow key={row.path}>
                      <TableCell className="font-medium">{row.path}</TableCell>
                      <TableCell className="text-right">{row.visits}</TableCell>
                      <TableCell className="text-right">{row.registrations}</TableCell>
                      <TableCell className="text-right">{formatPercent(row.conversionRate)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="kanaler" className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Besøkende per kanal</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kanal</TableHead>
                    <TableHead className="text-right">Besøkende</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.site.channels.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>{row.label}</TableCell>
                      <TableCell className="text-right">{row.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Kunder per kanal</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kanal</TableHead>
                    <TableHead className="text-right">Kunder</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.site.convertingChannels.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>{row.label}</TableCell>
                      <TableCell className="text-right">{row.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Enheter</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {data.site.devices.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>{row.label}</TableCell>
                      <TableCell className="text-right">{row.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Land</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {data.searchConsole.countries.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>{row.key.toUpperCase()}</TableCell>
                      <TableCell className="text-right">{formatNumber(row.clicks)} klikk</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="kampanjer">
          <Card>
            <CardHeader>
              <CardTitle>E-postkampanjer</CardTitle>
              <CardDescription>
                Nyhetsbrev og manuelle utsendinger skilles på kampanjenavn og avsender, for eksempel kai-arne.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kampanje</TableHead>
                    <TableHead>Avsender</TableHead>
                    <TableHead className="text-right">Besøkende</TableHead>
                    <TableHead className="text-right">Kunder</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.site.campaigns.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-muted-foreground">
                        Ingen kampanjer med sporingslenke i perioden
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.site.campaigns.map((row) => (
                      <TableRow key={`${row.campaign}-${row.source}`}>
                        <TableCell className="font-medium">{row.campaign}</TableCell>
                        <TableCell>{row.source}</TableCell>
                        <TableCell className="text-right">{row.visitors}</TableCell>
                        <TableCell className="text-right">{row.customers}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="muligheter">
          <Card>
            <CardHeader>
              <CardTitle>Søkeord med visninger og lav CTR</CardTitle>
              <CardDescription>
                Minst 20 visninger, CTR under 3 % og posisjon 20 eller bedre. Dette er sidene og titlene som bør forbedres.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SearchTable rows={data.searchConsole.opportunities} keyLabel="Søkeord" />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
