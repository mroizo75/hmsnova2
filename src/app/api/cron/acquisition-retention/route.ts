import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { validateCronRequest } from "@/lib/cron-auth";
import { PAGEVIEW_RETENTION_DAYS, VISITOR_RETENTION_DAYS } from "@/lib/acquisition/visitor";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const unauthorized = validateCronRequest(request);
  if (unauthorized) return unauthorized;

  const pageViewCutoff = new Date(Date.now() - PAGEVIEW_RETENTION_DAYS * 86400000);
  const visitorCutoff = new Date(Date.now() - VISITOR_RETENTION_DAYS * 86400000);
  const cacheCutoff = new Date(Date.now() - 2 * 86400000);

  const [pageViews, sessions, visitors, cache] = await Promise.all([
    prisma.acquisitionPageView.deleteMany({ where: { viewedAt: { lt: pageViewCutoff } } }),
    prisma.acquisitionSession.deleteMany({
      where: { lastSeenAt: { lt: pageViewCutoff }, visitor: { convertedAt: null } },
    }),
    prisma.acquisitionVisitor.deleteMany({
      where: { lastSeenAt: { lt: visitorCutoff }, convertedAt: null },
    }),
    prisma.searchConsoleCache.deleteMany({ where: { fetchedAt: { lt: cacheCutoff } } }),
  ]);

  return NextResponse.json({
    success: true,
    deleted: {
      pageViews: pageViews.count,
      sessions: sessions.count,
      visitors: visitors.count,
      cache: cache.count,
    },
  });
}
