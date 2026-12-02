import { createHmac, timingSafeEqual } from "crypto";
import {
  FIKEN_AUTHORIZE_URL,
  FIKEN_TOKEN_URL,
  fikenClientId,
  fikenClientSecret,
  fikenRedirectUri,
} from "./env";

export const FIKEN_OAUTH_COOKIE = "fiken_oauth_state";

export type FikenTokenSet = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export type FikenCompany = {
  name?: string;
  slug?: string;
  organizationNumber?: string;
  hasApiAccess?: boolean;
};

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

export type FikenOauthState = {
  tenantId: string;
  userId: string;
  nonce: string;
};

export function fikenAuthorizeUrl(state: string): string {
  const clientId = fikenClientId();
  if (!clientId) {
    throw new Error("Fiken er ikke konfigurert på serveren");
  }
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: fikenRedirectUri(),
    state,
  });
  return `${FIKEN_AUTHORIZE_URL}?${params.toString()}`;
}

export function signFikenOauthState(payload: FikenOauthState): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET mangler");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readFikenOauthState(value: string): FikenOauthState | null {
  const secret = process.env.NEXTAUTH_SECRET;
  const dot = value.lastIndexOf(".");
  if (!secret || dot <= 0) return null;
  const body = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const actual = Buffer.from(sig);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<FikenOauthState>;
    if (!parsed.tenantId || !parsed.userId || !parsed.nonce) return null;
    return { tenantId: parsed.tenantId, userId: parsed.userId, nonce: parsed.nonce };
  } catch {
    return null;
  }
}

export function pickFikenCompany(companies: FikenCompany[], orgNumber?: string | null): FikenCompany {
  const usable = companies.filter((company) => company.slug);
  if (usable.length === 0) {
    throw new Error("Fiken ga ikke tilgang til noe foretak");
  }
  const digits = (orgNumber ?? "").replace(/\D/g, "");
  if (digits) {
    const match = usable.find((company) => (company.organizationNumber ?? "").replace(/\D/g, "") === digits);
    if (match) return match;
  }
  if (usable.length === 1) return usable[0];
  const names = usable.map((company) => company.name || company.slug).join(", ");
  throw new Error(`Flere Fiken-foretak (${names}). Org.nr i HMS Nova må være likt foretaket i Fiken.`);
}

export async function exchangeFikenAuthorizationCode(
  code: string,
  fetchImpl: typeof fetch = fetch
): Promise<FikenTokenSet> {
  return requestFikenToken(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: fikenRedirectUri(),
    }),
    fetchImpl
  );
}

export async function exchangeFikenRefreshToken(
  refreshToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<FikenTokenSet> {
  return requestFikenToken(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    fetchImpl
  );
}

async function requestFikenToken(body: URLSearchParams, fetchImpl: typeof fetch): Promise<FikenTokenSet> {
  const clientId = fikenClientId();
  const clientSecret = fikenClientSecret();
  if (!clientId || !clientSecret) {
    throw new Error("Fiken er ikke konfigurert på serveren");
  }
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetchImpl(FIKEN_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
  });
  const text = await response.text();
  let json: TokenResponse = {};
  try {
    json = JSON.parse(text) as TokenResponse;
  } catch {
    json = {};
  }
  if (!response.ok || !json.access_token || !json.refresh_token) {
    const detail = json.error_description || json.error;
    throw new Error(detail ? `Fiken avslo innloggingen: ${detail}` : "Fiken avslo innloggingen");
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresIn: json.expires_in ?? 3600,
  };
}
