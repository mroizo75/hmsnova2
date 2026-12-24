import { prisma } from "@/lib/db";
import { classifyAttribution } from "@/lib/acquisition/channels";
import {
  dailyFingerprint,
  detectDevice,
  isValidVisitorCookie,
  countryFromHeaders,
} from "@/lib/acquisition/visitor";
import { getClientIpFromHeaders } from "@/lib/rate-limit";

export async function recordTenantAcquisition(input: {
  tenantId: string;
  registrationSource?: string | null;
  registrationPath?: string | null;
  headers: Headers;
  cookieHeader?: string | null;
}): Promise<void> {
  const existing = await prisma.tenantAcquisition.findUnique({
    where: { tenantId: input.tenantId },
    select: { id: true },
  });
  if (existing) return;

  const userAgent = input.headers.get("user-agent") ?? "";
  const ip = getClientIpFromHeaders(input.headers);
  const fingerprint = dailyFingerprint(ip, userAgent);
  const cookieId = readCookie(input.cookieHeader, "hms_vid");
  const referrer = input.headers.get("referer");
  const host = input.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || input.headers.get("host");
  const registrationPath = input.registrationPath || "/registrer-bedrift";
  const requestTouch = classifyAttribution({
    path: registrationPath,
    referrer,
    host,
  });

  let visitor =
    isValidVisitorCookie(cookieId)
      ? await prisma.acquisitionVisitor.findUnique({
          where: { cookieId },
          include: { sessions: { select: { id: true } } },
        })
      : null;
  let quality: "cookie" | "fingerprint" | "request" = "request";

  if (visitor) {
    quality = "cookie";
  } else {
    visitor = await prisma.acquisitionVisitor.findFirst({
      where: {
        fingerprint,
        lastSeenAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      include: { sessions: { select: { id: true } } },
      orderBy: { lastSeenAt: "desc" },
    });
    if (visitor) quality = "fingerprint";
  }

  const lastSession = visitor
    ? await prisma.acquisitionSession.findFirst({
        where: { visitorId: visitor.id },
        orderBy: { lastSeenAt: "desc" },
      })
    : null;

  const firstTouchChannel = visitor?.channel ?? requestTouch.channel;
  const lastTouchChannel =
    lastSession && lastSession.channel !== "internal"
      ? lastSession.channel
      : visitor?.channel ?? requestTouch.channel;

  await prisma.tenantAcquisition.create({
    data: {
      tenantId: input.tenantId,
      visitorId: visitor?.id,
      firstTouchChannel,
      firstTouchSource: visitor?.source ?? requestTouch.source,
      firstTouchMedium: visitor?.medium ?? requestTouch.medium,
      firstTouchCampaign: visitor?.campaign ?? requestTouch.campaign,
      firstTouchTerm: visitor?.term ?? requestTouch.term,
      firstTouchLanding: visitor?.landingPath ?? requestTouch.landingPath,
      firstTouchReferrer: visitor?.referrerUrl ?? requestTouch.referrerUrl,
      lastTouchChannel,
      lastTouchSource: lastSession?.source ?? visitor?.source ?? requestTouch.source,
      lastTouchMedium: lastSession?.medium ?? visitor?.medium ?? requestTouch.medium,
      lastTouchCampaign: lastSession?.campaign ?? visitor?.campaign ?? requestTouch.campaign,
      lastTouchLanding: lastSession?.landingPath ?? visitor?.landingPath ?? requestTouch.landingPath,
      lastTouchReferrer: requestTouch.referrerUrl,
      registrationPath,
      registrationSource: input.registrationSource ?? "registrer-bedrift",
      device: visitor?.device ?? detectDevice(userAgent),
      country: visitor?.country ?? countryFromHeaders(input.headers),
      pageViewsBefore: visitor?.pageViewCount ?? 0,
      sessionsBefore: visitor?.sessions.length ?? 0,
      firstSeenAt: visitor?.firstSeenAt,
      attributionQuality: quality,
    },
  });

  if (visitor) {
    await prisma.acquisitionVisitor.update({
      where: { id: visitor.id },
      data: {
        convertedAt: new Date(),
        tenantId: input.tenantId,
      },
    });
  }
}

function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  const parts = header.split(";");
  for (const part of parts) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}
