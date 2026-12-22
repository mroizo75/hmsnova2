import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { prisma } from "@/lib/db";
import { canAccessKonsernPortal } from "@/lib/konsern-access";
import { tenantStatusBlocksAccess } from "@/lib/tenant-access";
import { employeePortalRedirect } from "@/lib/employee-portal-path";
import {
  checkRateLimitPolicy,
  createRateLimitResponse,
  getClientIp,
} from "@/lib/rate-limit";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const RATE_LIMIT_EXEMPT_API_PREFIXES = [
  "/api/webhooks/",
  "/api/cron/",
  "/api/internal/",
];

const SUSPEND_EXEMPT_PREFIXES = [
  "/api/webhooks/",
  "/api/cron/",
  "/api/internal/",
  "/api/auth",
  "/api/courses/",
  "/api/brreg/",
  "/api/ring-me",
  "/api/ring-meg",
  "/api/komplett-pakke/",
  "/api/miljofyrtarn/",
  "/api/whistleblowing",
  "/api/hms-tavle/public/",
  "/api/subcontractor/",
  "/api/tilfredshet/",
  "/api/leverandor-vurdering/",
  "/api/weather",
  "/select-tenant",
  "/login",
];

const applySecurityHeaders = (response: NextResponse): NextResponse => {
  // Strict-Transport-Security (HSTS)
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains; preload"
  );

  // X-Frame-Options (Clickjacking protection)
  response.headers.set("X-Frame-Options", "SAMEORIGIN");

  // X-Content-Type-Options (MIME sniffing protection)
  response.headers.set("X-Content-Type-Options", "nosniff");

  // Referrer-Policy
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  // Permissions-Policy
  response.headers.set(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=(self)"
  );

  // X-DNS-Prefetch-Control
  response.headers.set("X-DNS-Prefetch-Control", "on");

  // Content-Security-Policy (CSP)
  // I development trenger React eval() for stack trace-rekonstruksjon.
  // I produksjon er unsafe-eval fjernet for maksimal sikkerhet.
  const isDev = process.env.NODE_ENV === "development";

  const scriptSrc = isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://unpkg.com https://bzrcdn.openai.com"
    : "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://unpkg.com https://bzrcdn.openai.com";

  const cspHeader = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https: http:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.r2.cloudflarestorage.com https://*.cloudflare.com https://bzr.openai.com https://bzrcdn.openai.com",
    "frame-src 'self'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "media-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ].join("; ");

  response.headers.set("Content-Security-Policy", cspHeader);
  return response;
};

const JUNK_PATHS = new Set(["/$", "/&"]);
const CANONICAL_ORIGIN = "https://www.hmsnova.no";

function publicHost(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-host");
  const raw = (forwarded?.split(",")[0] ?? request.headers.get("host") ?? "").trim();
  return raw.split(":")[0].toLowerCase();
}

function publicOrigin(request: NextRequest): string {
  const host = publicHost(request);
  if (host === "localhost" || host === "127.0.0.1") {
    return request.nextUrl.origin;
  }
  if (host === "hmsnova.no" || host === "www.hmsnova.no") {
    return CANONICAL_ORIGIN;
  }
  return host ? `https://${host}` : CANONICAL_ORIGIN;
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = publicHost(request);

  if (host === "hmsnova.no") {
    const url = new URL(pathname + request.nextUrl.search, CANONICAL_ORIGIN);
    return NextResponse.redirect(url, 302);
  }
  if (JUNK_PATHS.has(pathname) || pathname.startsWith("/cdn-cgi/")) {
    return new NextResponse("Not found", {
      status: 404,
      headers: { "X-Robots-Tag": "noindex" },
    });
  }

  const isMutation =
    MUTATION_METHODS.has(request.method) ||
    request.headers.has("next-action");
  const isRateLimitExempt = RATE_LIMIT_EXEMPT_API_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  // Tving alltid prefiks-frie URL-er (/dashboard, ikke /en/dashboard)
  const localePrefixMatch = pathname.match(/^\/(nb|nn|en)(\/.*)?$/);
  if (localePrefixMatch) {
    const normalizedPath = localePrefixMatch[2] || "/";
    const url = new URL(normalizedPath + request.nextUrl.search, publicOrigin(request));
    return NextResponse.redirect(url);
  }

  let token = null;

  if (isMutation && !isRateLimitExempt) {
    token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
    });
    const rateLimit = await checkRateLimitPolicy({
      policy: "authenticatedMutation",
      scope: "mutation",
      identifiers: token?.sub
        ? [token.sub, token.tenantId as string | undefined]
        : [getClientIp(request)],
      failClosed: true,
    });

    if (!rateLimit.success) {
      return applySecurityHeaders(createRateLimitResponse(rateLimit));
    }
  }

  const response = NextResponse.next();

  // Beskyttede routes - krever autentisering
  const protectedRoutes = [
    "/dashboard",
    "/admin",
    "/ansatt",
    "/konsern",
    "/konfidensielt",
  ];

  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  );

  if (isProtectedRoute) {
    token ??= await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token) {
      // Redirect til login hvis ikke autentisert
      const url = new URL("/login", publicOrigin(request));
      url.searchParams.set("callbackUrl", pathname);
      return applySecurityHeaders(NextResponse.redirect(url));
    }

    const blocked = await blockedTenantResponse(request, token, pathname);
    if (blocked) return blocked;

    const extraRoles = Array.isArray(token.extraRoles) ? token.extraRoles.map(String) : [];
    const employeeTarget = employeePortalRedirect(
      pathname,
      request.nextUrl.search,
      typeof token.role === "string" ? token.role : null,
      extraRoles,
    );
    if (employeeTarget) {
      return applySecurityHeaders(NextResponse.redirect(new URL(employeeTarget, publicOrigin(request))));
    }

    // Konsulent uten valgt tenant: vis bedriftsvelger før dashboard eller konsern.
    // JWT kan henge etter switch-tenant, så valget sjekkes mot databasen.
    let consultantPickReady = false;
    if (
      !token.tenantId &&
      (token.hasExternalConsultantAccess === true || token.isApprovedConsultant === true) &&
      !token.isSuperAdmin &&
      !token.isSupport &&
      !pathname.startsWith("/select-tenant") &&
      !pathname.startsWith("/api")
    ) {
      const userId = typeof token.sub === "string" ? token.sub : null;
      const picked = userId
        ? await prisma.user.findUnique({
            where: { id: userId },
            select: { consultantTenantSelectedAt: true, lastTenantId: true },
          })
        : null;
      if (!picked?.consultantTenantSelectedAt || !picked.lastTenantId) {
        return applySecurityHeaders(NextResponse.redirect(new URL("/select-tenant", publicOrigin(request))));
      }
      consultantPickReady = true;
    }

    // Konsern-bruker uten tenant: redirect til konsern-dashboard
    if (
      !token.tenantId &&
      !consultantPickReady &&
      token.corporateGroupId &&
      !token.isSuperAdmin &&
      !token.isSupport &&
      !pathname.startsWith("/konsern") &&
      !pathname.startsWith("/api")
    ) {
      return applySecurityHeaders(NextResponse.redirect(new URL("/konsern", publicOrigin(request))));
    }

    // Multi-tenant: Redirect til tenant-velger hvis brukeren har flere tenants og ingen tenant er valgt
    if (
      token.hasMultipleTenants === true &&
      !token.tenantId &&
      !consultantPickReady &&
      !pathname.startsWith("/select-tenant") &&
      !pathname.startsWith("/api")
    ) {
      return applySecurityHeaders(NextResponse.redirect(new URL("/select-tenant", publicOrigin(request))));
    }

    // Superadmin/Support access control
    if (pathname.startsWith("/admin")) {
      const isSuperAdmin = token.isSuperAdmin === true;
      const isSupport = token.isSupport === true;

      if (!isSuperAdmin && !isSupport) {
        return applySecurityHeaders(NextResponse.redirect(new URL("/dashboard", publicOrigin(request))));
      }
    }

    // Konsern access control
    if (pathname.startsWith("/konsern")) {
      const allowed = canAccessKonsernPortal({
        hasCorporateGroup: Boolean(token.corporateGroupId),
        isSuperAdmin: token.isSuperAdmin === true,
        isSupport: token.isSupport === true,
        tenantId: (token.tenantId as string | null) ?? null,
        tenantRole: (token.role as string | null) ?? null,
      });

      if (!allowed) {
        return applySecurityHeaders(NextResponse.redirect(new URL("/dashboard", publicOrigin(request))));
      }
    }
  }

  if (pathname.startsWith("/api/") && !SUSPEND_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    token ??= await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
    });
    if (token) {
      const blocked = await blockedTenantResponse(request, token, pathname);
      if (blocked) return blocked;
    }
  }

  return applySecurityHeaders(response);
}

async function blockedTenantResponse(
  request: NextRequest,
  token: { tenantId?: unknown; isSuperAdmin?: unknown; isSupport?: unknown; hasMultipleTenants?: unknown },
  pathname: string,
) {
  if (token.isSuperAdmin === true || token.isSupport === true) return null;
  if (typeof token.tenantId !== "string" || !token.tenantId) return null;
  if (SUSPEND_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  const tenant = await prisma.tenant.findUnique({
    where: { id: token.tenantId },
    select: { status: true },
  });
  if (!tenant || !tenantStatusBlocksAccess(tenant.status)) return null;

  if (pathname.startsWith("/api/")) {
    return applySecurityHeaders(
      NextResponse.json({ error: "Bedriften er suspendert" }, { status: 403 }),
    );
  }

  const target = token.hasMultipleTenants === true ? "/select-tenant" : "/login";
  const url = new URL(target, publicOrigin(request));
  if (target === "/login") url.searchParams.set("error", "Suspended");
  return applySecurityHeaders(NextResponse.redirect(url));
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (NextAuth routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc)
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|site.webmanifest|sw.js|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
