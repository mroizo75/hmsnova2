import { createSign } from "crypto";
import { prisma } from "@/lib/db";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const CACHE_TTL_MS = 15 * 60 * 1000;

export type SearchConsoleRow = {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type SearchConsoleQueryResult = {
  rows: SearchConsoleRow[];
  configured: boolean;
  error: string | null;
};

type TokenCache = { token: string; expiresAt: number };
let tokenCache: TokenCache | null = null;

function privateKey(): string | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  if (!raw) return null;
  return raw.replace(/\\n/g, "\n").replace(/^"|"$/g, "");
}

export function isSearchConsoleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SEARCH_CONSOLE_SITE_URL &&
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      privateKey(),
  );
}

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

async function getAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = privateKey();
  if (!email || !key) {
    throw new Error("Search Console er ikke konfigurert");
  }

  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${base64url(
    JSON.stringify({
      iss: email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    }),
  )}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const jwt = `${unsigned}.${signer.sign(key, "base64url")}`;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!response.ok) {
    throw new Error("Kunne ikke hente tilgangstoken fra Google");
  }

  const payload = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!payload.access_token) {
    throw new Error("Google returnerte ikke tilgangstoken");
  }

  tokenCache = {
    token: payload.access_token,
    expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000,
  };
  return payload.access_token;
}

export async function querySearchConsole(input: {
  startDate: string;
  endDate: string;
  dimensions?: string[];
  rowLimit?: number;
  startRow?: number;
  type?: "web" | "image" | "video" | "news" | "discover" | "googleNews";
  pageEquals?: string;
}): Promise<SearchConsoleQueryResult> {
  if (!isSearchConsoleConfigured()) {
    return { rows: [], configured: false, error: "Search Console er ikke konfigurert" };
  }

  const siteUrl = process.env.GOOGLE_SEARCH_CONSOLE_SITE_URL!;
  const cacheKey = JSON.stringify({
    siteUrl,
    startDate: input.startDate,
    endDate: input.endDate,
    dimensions: input.dimensions ?? [],
    rowLimit: input.rowLimit ?? 100,
    startRow: input.startRow ?? 0,
    type: input.type ?? "web",
    pageEquals: input.pageEquals ?? "",
  }).slice(0, 191);

  try {
    const cached = await prisma.searchConsoleCache.findUnique({ where: { cacheKey } });
    if (cached && Date.now() - cached.fetchedAt.getTime() < CACHE_TTL_MS) {
      return { rows: cached.payload as SearchConsoleRow[], configured: true, error: null };
    }
  } catch {
    // Cache-tabellen kan mangle før migrering. Fortsett mot API.
  }

  try {
    const token = await getAccessToken();
    const response = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          startDate: input.startDate,
          endDate: input.endDate,
          dimensions: input.dimensions,
          rowLimit: input.rowLimit ?? 100,
          startRow: input.startRow ?? 0,
          type: input.type ?? "web",
          dataState: "all",
          ...(input.pageEquals
            ? {
                dimensionFilterGroups: [
                  {
                    filters: [
                      {
                        dimension: "page",
                        operator: "contains",
                        expression: input.pageEquals,
                      },
                    ],
                  },
                ],
              }
            : {}),
        }),
      },
    );

    if (!response.ok) {
      const text = await response.text();
      return {
        rows: [],
        configured: true,
        error: `Search Console svarte ${response.status}${text ? `: ${text.slice(0, 180)}` : ""}`,
      };
    }

    const payload = (await response.json()) as {
      rows?: Array<{
        keys?: string[];
        clicks?: number;
        impressions?: number;
        ctr?: number;
        position?: number;
      }>;
    };

    const rows: SearchConsoleRow[] = (payload.rows ?? []).map((row) => ({
      keys: row.keys ?? [],
      clicks: row.clicks ?? 0,
      impressions: row.impressions ?? 0,
      ctr: row.ctr ?? 0,
      position: row.position ?? 0,
    }));

    try {
      await prisma.searchConsoleCache.upsert({
        where: { cacheKey },
        create: { cacheKey, payload: rows },
        update: { payload: rows, fetchedAt: new Date() },
      });
    } catch {
      // Cache er valgfri.
    }

    return { rows, configured: true, error: null };
  } catch (error) {
    return {
      rows: [],
      configured: true,
      error: error instanceof Error ? error.message : "Ukjent Search Console-feil",
    };
  }
}

export function sumSearchRows(rows: SearchConsoleRow[]) {
  const clicks = rows.reduce((sum, row) => sum + row.clicks, 0);
  const impressions = rows.reduce((sum, row) => sum + row.impressions, 0);
  const positionWeight = rows.reduce((sum, row) => sum + row.position * row.impressions, 0);
  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: impressions > 0 ? positionWeight / impressions : 0,
  };
}

export function pagePathFromGscUrl(url: string): string {
  try {
    return new URL(url).pathname || "/";
  } catch {
    return url.startsWith("/") ? url : `/${url}`;
  }
}
