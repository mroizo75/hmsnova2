import { NextRequest, NextResponse } from "next/server";
import { collectAcquisitionHit } from "@/lib/acquisition/collect";
import { createVisitorCookieId, isValidVisitorCookie, VISITOR_COOKIE } from "@/lib/acquisition/visitor";
import { checkRateLimitPolicy, createRateLimitResponse, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimitPolicy({
    policy: "generalApi",
    scope: "acquisition-collect",
    identifiers: [getClientIp(request)],
  });
  if (!rateLimit.success) {
    return createRateLimitResponse(rateLimit);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ code: "INVALID_JSON", message: "Ugyldig forespørsel" }, { status: 400 });
  }

  const existingCookie = request.cookies.get(VISITOR_COOKIE)?.value;
  const analyticsConsent = body.analyticsConsent === true;
  const cookieId =
    analyticsConsent && isValidVisitorCookie(existingCookie)
      ? existingCookie
      : analyticsConsent
        ? createVisitorCookieId()
        : existingCookie;

  try {
    const result = await collectAcquisitionHit(
      {
        path: body.path,
        query: body.query,
        referrer: body.referrer,
        title: body.title,
        analyticsConsent: body.analyticsConsent,
      },
      request.headers,
      cookieId,
    );
    const response = NextResponse.json({ ok: result.ok });
    if (result.setCookie && cookieId) {
      const secure = request.nextUrl.protocol === "https:" ? true : false;
      response.cookies.set(VISITOR_COOKIE, cookieId, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: 60 * 60 * 24 * 90,
      });
    }
    return response;
  } catch {
    return NextResponse.json({ code: "COLLECT_FAILED", message: "Kunne ikke lagre besøk" }, { status: 500 });
  }
}
