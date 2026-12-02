import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/server-authorization";
import { isFikenOAuthConfigured, publicAppOrigin } from "@/lib/accounting/fiken/env";
import { newFikenOauthNonce } from "@/lib/accounting/fiken/connect";
import { FIKEN_OAUTH_COOKIE, fikenAuthorizeUrl, signFikenOauthState } from "@/lib/accounting/fiken/oauth";

function settingsRedirect(params: Record<string, string>): NextResponse {
  const url = new URL("/dashboard/settings", publicAppOrigin());
  url.searchParams.set("tab", "tripletex");
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url);
}

export async function GET(): Promise<NextResponse> {
  try {
    const ctx = await requirePermission("canUpdateSettings");
    if (!isFikenOAuthConfigured()) {
      return settingsRedirect({ fikenError: "Fiken er ikke konfigurert på serveren" });
    }
    const state = signFikenOauthState({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      nonce: newFikenOauthNonce(),
    });
    const cookieStore = await cookies();
    cookieStore.set(FIKEN_OAUTH_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return NextResponse.redirect(fikenAuthorizeUrl(state));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke starte Fiken";
    return settingsRedirect({ fikenError: message });
  }
}
