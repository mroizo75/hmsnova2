import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/server-authorization";
import { publicAppOrigin } from "@/lib/accounting/fiken/env";
import { connectFikenTenant } from "@/lib/accounting/fiken/connect";
import { FIKEN_OAUTH_COOKIE, readFikenOauthState } from "@/lib/accounting/fiken/oauth";

function settingsRedirect(params: Record<string, string>): NextResponse {
  const url = new URL("/dashboard/settings", publicAppOrigin());
  url.searchParams.set("tab", "tripletex");
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(FIKEN_OAUTH_COOKIE)?.value ?? "";
  cookieStore.delete(FIKEN_OAUTH_COOKIE);

  const fikenError = request.nextUrl.searchParams.get("error_description") || request.nextUrl.searchParams.get("error");
  if (fikenError) {
    return settingsRedirect({ fikenError });
  }

  const code = request.nextUrl.searchParams.get("code") ?? "";
  const state = request.nextUrl.searchParams.get("state") ?? "";
  const parsed = cookie ? readFikenOauthState(cookie) : null;
  if (!code || !parsed || cookie !== state) {
    return settingsRedirect({ fikenError: "Innloggingen kunne ikke bekreftes. Prøv igjen." });
  }

  try {
    const ctx = await requirePermission("canUpdateSettings");
    if (ctx.tenantId !== parsed.tenantId || ctx.userId !== parsed.userId) {
      return settingsRedirect({ fikenError: "Innloggingen tilhører en annen bruker." });
    }
    await connectFikenTenant({ tenantId: ctx.tenantId, userId: ctx.userId, code });
    return settingsRedirect({ fiken: "ok" });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke koble til Fiken";
    return settingsRedirect({ fikenError: message.slice(0, 300) });
  }
}
