/** OAuth-app for kundenes Fiken. SaaS-faktura bruker fortsatt FIKEN_API_TOKEN i src/lib/fiken.ts. */

export const FIKEN_DEFAULT_API_BASE = "https://api.fiken.no/api/v2";
export const FIKEN_AUTHORIZE_URL = "https://fiken.no/oauth/authorize";
export const FIKEN_TOKEN_URL = "https://fiken.no/oauth/token";

export function fikenApiBase(): string {
  const value = process.env.FIKEN_API_URL?.trim() || FIKEN_DEFAULT_API_BASE;
  return value.replace(/\/$/, "");
}

export function fikenClientId(): string | null {
  const value = process.env.FIKEN_CLIENT_ID?.trim() || "";
  return value.length > 0 ? value : null;
}

export function fikenClientSecret(): string | null {
  const value = process.env.FIKEN_CLIENT_SECRET?.trim() || "";
  return value.length > 0 ? value : null;
}

export function isFikenOAuthConfigured(): boolean {
  return Boolean(fikenClientId() && fikenClientSecret());
}

/** Offentlig adresse uten lytteport. Fiken krever at redirect-URI er registrert på appen. */
export function fikenRedirectUri(): string {
  const explicit = process.env.FIKEN_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  return `${publicAppOrigin()}/api/accounting/fiken/callback`;
}

export function publicAppOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://www.hmsnova.no";
  const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
  if (url.hostname === "hmsnova.no" || url.hostname.endsWith(".hmsnova.no")) {
    url.protocol = "https:";
    url.port = "";
  }
  return url.origin;
}
