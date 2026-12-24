import { prisma } from "@/lib/db";
import { channelLabel } from "@/lib/acquisition/channels";
import {
  eachIsoDate,
  percentChange,
  toIsoDate,
  type DateRange,
} from "@/lib/acquisition/dates";
import {
  pagePathFromGscUrl,
  querySearchConsole,
  sumSearchRows,
  type SearchConsoleRow,
} from "@/lib/google-search-console";

export type MetricDelta = {
  value: number;
  previous: number;
  change: number | null;
};

export type NamedCount = {
  key: string;
  label: string;
  count: number;
  extra?: number;
};

export type SearchTableRow = {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  conversions?: number;
};

export type CustomerAcquisitionRow = {
  tenantId: string;
  name: string;
  orgNumber: string | null;
  status: string;
  industry: string | null;
  convertedAt: Date;
  firstTouchChannel: string;
  firstTouchSource: string;
  firstTouchLanding: string | null;
  lastTouchChannel: string;
  campaign: string | null;
  pageViewsBefore: number;
  attributionQuality: string;
};

export type AcquisitionDashboard = {
  range: DateRange;
  searchConsole: {
    configured: boolean;
    error: string | null;
    clicks: MetricDelta;
    impressions: MetricDelta;
    ctr: MetricDelta;
    position: MetricDelta;
    series: Array<{ date: string; clicks: number; impressions: number; ctr: number; position: number }>;
    queries: SearchTableRow[];
    pages: SearchTableRow[];
    countries: SearchTableRow[];
    devices: SearchTableRow[];
    opportunities: SearchTableRow[];
  };
  site: {
    visits: MetricDelta;
    visitors: MetricDelta;
    registrations: MetricDelta;
    conversionRate: MetricDelta;
    registrationStarts: MetricDelta;
    series: Array<{ date: string; visits: number; visitors: number; registrations: number }>;
    channels: NamedCount[];
    convertingChannels: NamedCount[];
    landingPages: Array<{ path: string; visits: number; registrations: number; conversionRate: number }>;
    pages: Array<{ path: string; views: number }>;
    devices: NamedCount[];
    countries: NamedCount[];
    funnel: Array<{ key: string; label: string; count: number }>;
    campaigns: Array<{
      campaign: string;
      source: string;
      visitors: number;
      customers: number;
    }>;
  };
  customers: CustomerAcquisitionRow[];
  unknownCustomers: number;
};

function delta(value: number, previous: number): MetricDelta {
  return { value, previous, change: percentChange(value, previous) };
}

function mergeCampaignRows(
  visitors: Array<{ campaign: string | null; source: string; _count: { _all: number } }>,
  customers: Array<{ firstTouchCampaign: string | null; firstTouchSource: string; _count: { _all: number } }>,
) {
  const rows = new Map<string, { campaign: string; source: string; visitors: number; customers: number }>();

  for (const row of visitors) {
    if (!row.campaign) continue;
    const key = `${row.campaign}|${row.source}`;
    rows.set(key, {
      campaign: row.campaign,
      source: row.source,
      visitors: row._count._all,
      customers: 0,
    });
  }

  for (const row of customers) {
    if (!row.firstTouchCampaign) continue;
    const key = `${row.firstTouchCampaign}|${row.firstTouchSource}`;
    const existing = rows.get(key) ?? {
      campaign: row.firstTouchCampaign,
      source: row.firstTouchSource,
      visitors: 0,
      customers: 0,
    };
    existing.customers = row._count._all;
    rows.set(key, existing);
  }

  return [...rows.values()].sort((a, b) => b.customers - a.customers || b.visitors - a.visitors);
}

function mapSearchRows(rows: SearchConsoleRow[]): SearchTableRow[] {
  return rows.map((row) => ({
    key: row.keys[0] ?? "",
    clicks: row.clicks,
    impressions: row.impressions,
    ctr: row.ctr,
    position: row.position,
  }));
}

async function countInRange(start: Date, end: Date) {
  const [visits, visitors, registrations, registrationStarts] = await Promise.all([
    prisma.acquisitionPageView.count({ where: { viewedAt: { gte: start, lte: end } } }),
    prisma.acquisitionVisitor.count({ where: { firstSeenAt: { gte: start, lte: end } } }),
    prisma.tenantAcquisition.count({ where: { convertedAt: { gte: start, lte: end } } }),
    prisma.acquisitionPageView.count({
      where: {
        viewedAt: { gte: start, lte: end },
        path: { startsWith: "/registrer-bedrift" },
      },
    }),
  ]);
  return { visits, visitors, registrations, registrationStarts };
}

export async function getAcquisitionDashboard(range: DateRange): Promise<AcquisitionDashboard> {
  const current = await countInRange(range.start, range.end);
  const previous = await countInRange(range.compareStart, range.compareEnd);

  const [
    pageViews,
    visitors,
    conversions,
    landingVisitors,
    channelGroups,
    convertingGroups,
    deviceGroups,
    countryGroups,
    pageGroups,
    customers,
    unknownCustomers,
    gscTotals,
    gscPrevTotals,
    gscDates,
    gscQueries,
    gscPages,
    gscCountries,
    gscDevices,
    campaignVisitors,
    campaignCustomers,
  ] = await Promise.all([
    prisma.acquisitionPageView.findMany({
      where: { viewedAt: { gte: range.start, lte: range.end } },
      select: { viewedAt: true, visitorId: true },
    }),
    prisma.acquisitionVisitor.findMany({
      where: { firstSeenAt: { gte: range.start, lte: range.end } },
      select: { id: true, firstSeenAt: true, landingPath: true, channel: true, device: true, country: true },
    }),
    prisma.tenantAcquisition.findMany({
      where: { convertedAt: { gte: range.start, lte: range.end } },
      select: {
        convertedAt: true,
        firstTouchChannel: true,
        firstTouchLanding: true,
        tenantId: true,
      },
    }),
    prisma.acquisitionVisitor.groupBy({
      by: ["landingPath"],
      where: { firstSeenAt: { gte: range.start, lte: range.end } },
      _count: { _all: true },
    }),
    prisma.acquisitionVisitor.groupBy({
      by: ["channel"],
      where: { firstSeenAt: { gte: range.start, lte: range.end } },
      _count: { _all: true },
    }),
    prisma.tenantAcquisition.groupBy({
      by: ["firstTouchChannel"],
      where: { convertedAt: { gte: range.start, lte: range.end } },
      _count: { _all: true },
    }),
    prisma.acquisitionVisitor.groupBy({
      by: ["device"],
      where: { firstSeenAt: { gte: range.start, lte: range.end } },
      _count: { _all: true },
    }),
    prisma.acquisitionVisitor.groupBy({
      by: ["country"],
      where: { firstSeenAt: { gte: range.start, lte: range.end } },
      _count: { _all: true },
    }),
    prisma.acquisitionPageView.groupBy({
      by: ["path"],
      where: { viewedAt: { gte: range.start, lte: range.end } },
      _count: { _all: true },
      orderBy: { _count: { path: "desc" } },
      take: 50,
    }),
    prisma.tenantAcquisition.findMany({
      where: { convertedAt: { gte: range.start, lte: range.end } },
      include: {
        tenant: {
          select: { id: true, name: true, orgNumber: true, status: true, industry: true },
        },
      },
      orderBy: { convertedAt: "desc" },
      take: 200,
    }),
    prisma.tenant.count({
      where: {
        createdAt: { gte: range.start, lte: range.end },
        acquisition: null,
      },
    }),
    querySearchConsole({ startDate: range.startIso, endDate: range.endIso, rowLimit: 1 }),
    querySearchConsole({
      startDate: range.compareStartIso,
      endDate: range.compareEndIso,
      rowLimit: 1,
    }),
    querySearchConsole({
      startDate: range.startIso,
      endDate: range.endIso,
      dimensions: ["date"],
      rowLimit: 400,
    }),
    querySearchConsole({
      startDate: range.startIso,
      endDate: range.endIso,
      dimensions: ["query"],
      rowLimit: 100,
    }),
    querySearchConsole({
      startDate: range.startIso,
      endDate: range.endIso,
      dimensions: ["page"],
      rowLimit: 100,
    }),
    querySearchConsole({
      startDate: range.startIso,
      endDate: range.endIso,
      dimensions: ["country"],
      rowLimit: 50,
    }),
    querySearchConsole({
      startDate: range.startIso,
      endDate: range.endIso,
      dimensions: ["device"],
      rowLimit: 10,
    }),
    prisma.acquisitionVisitor.groupBy({
      by: ["campaign", "source"],
      where: {
        firstSeenAt: { gte: range.start, lte: range.end },
        campaign: { not: null },
      },
      _count: { _all: true },
    }),
    prisma.tenantAcquisition.groupBy({
      by: ["firstTouchCampaign", "firstTouchSource"],
      where: {
        convertedAt: { gte: range.start, lte: range.end },
        firstTouchCampaign: { not: null },
      },
      _count: { _all: true },
    }),
  ]);

  const gscNow = sumSearchRows(gscTotals.rows.length > 0 ? gscTotals.rows : gscDates.rows);
  const gscPrev = sumSearchRows(gscPrevTotals.rows);
  const conversionByLanding = new Map<string, number>();
  for (const row of conversions) {
    const path = row.firstTouchLanding || "/";
    conversionByLanding.set(path, (conversionByLanding.get(path) ?? 0) + 1);
  }

  const visitsByDate = new Map<string, { visits: number; visitors: Set<string> }>();
  for (const view of pageViews) {
    const date = toIsoDate(view.viewedAt);
    const bucket = visitsByDate.get(date) ?? { visits: 0, visitors: new Set<string>() };
    bucket.visits += 1;
    bucket.visitors.add(view.visitorId);
    visitsByDate.set(date, bucket);
  }
  const registrationsByDate = new Map<string, number>();
  for (const row of conversions) {
    const date = toIsoDate(row.convertedAt);
    registrationsByDate.set(date, (registrationsByDate.get(date) ?? 0) + 1);
  }

  const gscDateMap = new Map(gscDates.rows.map((row) => [row.keys[0], row]));
  const seriesDates = eachIsoDate(range.startIso, range.endIso);

  const pagesWithConversions = mapSearchRows(gscPages.rows).map((row) => ({
    ...row,
    key: pagePathFromGscUrl(row.key),
    conversions: conversionByLanding.get(pagePathFromGscUrl(row.key)) ?? 0,
  }));

  const opportunities = mapSearchRows(gscQueries.rows)
    .filter((row) => row.impressions >= 20 && row.ctr < 0.03 && row.position <= 20)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 20);

  const convertingVisitors = conversions.length;
  const organicVisitors = visitors.filter((visitor) => visitor.channel.startsWith("organic_")).length;

  return {
    range,
    searchConsole: {
      configured: gscTotals.configured,
      error: gscTotals.error || gscQueries.error,
      clicks: delta(gscNow.clicks, gscPrev.clicks),
      impressions: delta(gscNow.impressions, gscPrev.impressions),
      ctr: delta(gscNow.ctr * 100, gscPrev.ctr * 100),
      position: delta(gscNow.position, gscPrev.position),
      series: seriesDates.map((date) => {
        const row = gscDateMap.get(date);
        return {
          date,
          clicks: row?.clicks ?? 0,
          impressions: row?.impressions ?? 0,
          ctr: (row?.ctr ?? 0) * 100,
          position: row?.position ?? 0,
        };
      }),
      queries: mapSearchRows(gscQueries.rows),
      pages: pagesWithConversions,
      countries: mapSearchRows(gscCountries.rows),
      devices: mapSearchRows(gscDevices.rows),
      opportunities,
    },
    site: {
      visits: delta(current.visits, previous.visits),
      visitors: delta(current.visitors, previous.visitors),
      registrations: delta(current.registrations, previous.registrations),
      conversionRate: delta(
        current.visitors > 0 ? (current.registrations / current.visitors) * 100 : 0,
        previous.visitors > 0 ? (previous.registrations / previous.visitors) * 100 : 0,
      ),
      registrationStarts: delta(current.registrationStarts, previous.registrationStarts),
      series: seriesDates.map((date) => ({
        date,
        visits: visitsByDate.get(date)?.visits ?? 0,
        visitors: visitsByDate.get(date)?.visitors.size ?? 0,
        registrations: registrationsByDate.get(date) ?? 0,
      })),
      channels: channelGroups
        .map((row) => ({
          key: row.channel,
          label: channelLabel(row.channel),
          count: row._count._all,
        }))
        .sort((a, b) => b.count - a.count),
      convertingChannels: convertingGroups
        .map((row) => ({
          key: row.firstTouchChannel,
          label: channelLabel(row.firstTouchChannel),
          count: row._count._all,
        }))
        .sort((a, b) => b.count - a.count),
      landingPages: landingVisitors
        .map((row) => {
          const registrationsForPage = conversionByLanding.get(row.landingPath) ?? 0;
          return {
            path: row.landingPath,
            visits: row._count._all,
            registrations: registrationsForPage,
            conversionRate: row._count._all > 0 ? (registrationsForPage / row._count._all) * 100 : 0,
          };
        })
        .sort((a, b) => b.visits - a.visits)
        .slice(0, 40),
      pages: pageGroups.map((row) => ({ path: row.path, views: row._count._all })),
      devices: deviceGroups.map((row) => ({
        key: row.device,
        label: row.device === "mobile" ? "Mobil" : row.device === "tablet" ? "Nettbrett" : "Desktop",
        count: row._count._all,
      })),
      countries: countryGroups
        .map((row) => ({
          key: row.country || "ukjent",
          label: row.country || "Ukjent",
          count: row._count._all,
        }))
        .sort((a, b) => b.count - a.count),
      funnel: [
        { key: "visitors", label: "Besøkende", count: current.visitors },
        { key: "organic", label: "Fra søk", count: organicVisitors },
        { key: "register", label: "Åpnet registrering", count: current.registrationStarts },
        { key: "converted", label: "Registrerte kunder", count: convertingVisitors },
      ],
      campaigns: mergeCampaignRows(campaignVisitors, campaignCustomers),
    },
    customers: customers.map((row) => ({
      tenantId: row.tenant.id,
      name: row.tenant.name,
      orgNumber: row.tenant.orgNumber,
      status: row.tenant.status,
      industry: row.tenant.industry,
      convertedAt: row.convertedAt,
      firstTouchChannel: row.firstTouchChannel,
      firstTouchSource: row.firstTouchSource,
      firstTouchLanding: row.firstTouchLanding,
      lastTouchChannel: row.lastTouchChannel,
      campaign: row.firstTouchCampaign,
      pageViewsBefore: row.pageViewsBefore,
      attributionQuality: row.attributionQuality,
    })),
    unknownCustomers,
  };
}

export async function getTenantAcquisitionDetail(tenantId: string) {
  const acquisition = await prisma.tenantAcquisition.findUnique({
    where: { tenantId },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          orgNumber: true,
          status: true,
          industry: true,
          createdAt: true,
          contactEmail: true,
        },
      },
    },
  });
  if (!acquisition) return null;

  const visitor = acquisition.visitorId
    ? await prisma.acquisitionVisitor.findUnique({
        where: { id: acquisition.visitorId },
        include: {
          sessions: { orderBy: { startedAt: "asc" } },
          pageViews: { orderBy: { viewedAt: "asc" }, take: 200 },
        },
      })
    : null;

  const landing = acquisition.firstTouchLanding;
  const likelyQueries = landing
    ? await querySearchConsole({
        startDate: toIsoDate(new Date(acquisition.convertedAt.getTime() - 28 * 86400000)),
        endDate: toIsoDate(acquisition.convertedAt),
        dimensions: ["query"],
        rowLimit: 10,
        pageEquals: landing,
      })
    : { rows: [], configured: false, error: null };

  return { acquisition, visitor, likelyQueries };
}

export async function getAcquisitionExportRows(range: DateRange) {
  return prisma.tenantAcquisition.findMany({
    where: { convertedAt: { gte: range.start, lte: range.end } },
    include: {
      tenant: { select: { name: true, orgNumber: true, status: true, industry: true, contactEmail: true } },
    },
    orderBy: { convertedAt: "desc" },
  });
}
