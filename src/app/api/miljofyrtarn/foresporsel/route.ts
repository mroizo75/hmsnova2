import { NextRequest, NextResponse } from "next/server";

import { sendEmail } from "@/lib/email";
import { buildMiljofyrtarnLeadEmail, miljofyrtarnLeadSchema } from "@/lib/miljofyrtarn-lead";
import {
  checkRateLimitPolicy,
  createRateLimitResponse,
  getClientIp,
} from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ code, message }, { status });
}

export async function POST(request: NextRequest) {
  try {
    const rateLimit = await checkRateLimitPolicy({
      policy: "publicForm",
      scope: "miljofyrtarn-lead",
      identifiers: [getClientIp(request)],
      failClosed: true,
    });
    if (!rateLimit.success) {
      return createRateLimitResponse(rateLimit);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, "VALIDATION_ERROR", "Ugyldig skjema");
    }

    const parsed = miljofyrtarnLeadSchema.safeParse(body);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Ugyldig skjema";
      return fail(400, "VALIDATION_ERROR", message);
    }

    if (parsed.data.companyWebsite.trim().length > 0) {
      return NextResponse.json({ success: true });
    }

    const email = buildMiljofyrtarnLeadEmail(parsed.data);
    await sendEmail(email);

    return NextResponse.json({ success: true });
  } catch {
    return fail(500, "EMAIL_FAILED", "Forespørselen ble ikke sendt. Prøv igjen, eller skriv til post@hmsnova.no.");
  }
}
