import { prisma } from "@/lib/db";
import { classifyAttribution, isPublicMarketingPath } from "@/lib/acquisition/channels";
import {
  SESSION_TIMEOUT_MS,
  countryFromHeaders,
  dailyFingerprint,
  detectDevice,
  isBotUserAgent,
  isValidVisitorCookie,
  sanitizePath,
  sanitizeQuery,
  sanitizeReferrer,
  sanitizeTitle,
} from "@/lib/acquisition/visitor";
import { getClientIpFromHeaders } from "@/lib/rate-limit";

export type CollectInput = {
  path: unknown;
  query?: unknown;
  referrer?: unknown;
  title?: unknown;
  analyticsConsent?: unknown;
};

export type CollectResult = {
  ok: boolean;
  cookieId?: string;
  setCookie?: boolean;
};

export async function collectAcquisitionHit(
  input: CollectInput,
  headers: Headers,
  cookieIdFromRequest?: string | null,
): Promise<CollectResult> {
  const path = sanitizePath(input.path);
  if (!path || !isPublicMarketingPath(path)) {
    return { ok: false };
  }

  const userAgent = headers.get("user-agent") ?? "";
  if (isBotUserAgent(userAgent)) {
    return { ok: true };
  }

  const query = sanitizeQuery(input.query);
  const referrer = sanitizeReferrer(input.referrer);
  const title = sanitizeTitle(input.title);
  const analyticsConsent = input.analyticsConsent === true;
  const ip = getClientIpFromHeaders(headers);
  const fingerprint = dailyFingerprint(ip, userAgent);
  const host = headers.get("x-forwarded-host")?.split(",")[0]?.trim() || headers.get("host");
  const attribution = classifyAttribution({ path, query, referrer, host });
  const device = detectDevice(userAgent);
  const country = countryFromHeaders(headers);
  const now = new Date();

  const cookieId = isValidVisitorCookie(cookieIdFromRequest) ? cookieIdFromRequest : null;

  let visitor = cookieId
    ? await prisma.acquisitionVisitor.findUnique({ where: { cookieId } })
    : null;

  if (!visitor) {
    visitor = await prisma.acquisitionVisitor.findFirst({
      where: {
        fingerprint,
        lastSeenAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      },
      orderBy: { lastSeenAt: "desc" },
    });
  }

  if (!visitor) {
    visitor = await prisma.acquisitionVisitor.create({
      data: {
        cookieId: analyticsConsent ? cookieId : null,
        fingerprint,
        lastSeenAt: now,
        landingPath: attribution.landingPath,
        landingQuery: attribution.landingQuery,
        referrerUrl: attribution.referrerUrl,
        referrerHost: attribution.referrerHost,
        channel: attribution.channel,
        source: attribution.source,
        medium: attribution.medium,
        campaign: attribution.campaign,
        term: attribution.term,
        content: attribution.content,
        gclid: attribution.gclid,
        fbclid: attribution.fbclid,
        msclkid: attribution.msclkid,
        device,
        country,
        pageViewCount: 0,
      },
    });
  } else if (analyticsConsent && cookieId && !visitor.cookieId) {
    visitor = await prisma.acquisitionVisitor.update({
      where: { id: visitor.id },
      data: { cookieId },
    });
  }

  const lastSession = await prisma.acquisitionSession.findFirst({
    where: { visitorId: visitor.id },
    orderBy: { lastSeenAt: "desc" },
  });

  const session =
    lastSession && now.getTime() - lastSession.lastSeenAt.getTime() < SESSION_TIMEOUT_MS
      ? lastSession
      : await prisma.acquisitionSession.create({
          data: {
            visitorId: visitor.id,
            lastSeenAt: now,
            landingPath: path,
            referrerHost: attribution.referrerHost,
            channel: attribution.channel === "internal" ? visitor.channel : attribution.channel,
            source: attribution.channel === "internal" ? visitor.source : attribution.source,
            medium: attribution.channel === "internal" ? visitor.medium : attribution.medium,
            campaign: attribution.channel === "internal" ? visitor.campaign : attribution.campaign,
            device,
          },
        });

  await prisma.$transaction([
    prisma.acquisitionPageView.create({
      data: {
        visitorId: visitor.id,
        sessionId: session.id,
        path,
        query,
        title,
        viewedAt: now,
      },
    }),
    prisma.acquisitionVisitor.update({
      where: { id: visitor.id },
      data: {
        lastSeenAt: now,
        pageViewCount: { increment: 1 },
        fingerprint,
        country: visitor.country ?? country,
      },
    }),
    prisma.acquisitionSession.update({
      where: { id: session.id },
      data: {
        lastSeenAt: now,
        pageViewCount: { increment: 1 },
      },
    }),
  ]);

  return {
    ok: true,
    cookieId: analyticsConsent ? cookieId ?? undefined : undefined,
    setCookie: analyticsConsent,
  };
}
