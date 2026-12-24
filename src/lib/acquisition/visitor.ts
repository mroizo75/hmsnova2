import { createHash, randomUUID } from "crypto";

const BOT_PATTERN =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora|pinterest|redditbot|whatsapp|telegram|preview|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|headless/i;

export const VISITOR_COOKIE = "hms_vid";
export const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
export const PAGEVIEW_RETENTION_DAYS = 90;
export const VISITOR_RETENTION_DAYS = 180;

export function isBotUserAgent(userAgent?: string | null): boolean {
  if (!userAgent) return false;
  return BOT_PATTERN.test(userAgent);
}

export function detectDevice(userAgent?: string | null): "mobile" | "tablet" | "desktop" {
  const ua = (userAgent ?? "").toLowerCase();
  if (/ipad|tablet|kindle|playbook|silk/.test(ua)) return "tablet";
  if (/mobi|iphone|android.+mobile|windows phone/.test(ua)) return "mobile";
  return "desktop";
}

export function countryFromHeaders(headers: Headers): string | null {
  const raw =
    headers.get("cf-ipcountry") ||
    headers.get("x-vercel-ip-country") ||
    headers.get("x-country-code");
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === "XX" || code === "T1") return null;
  return code;
}

export function dailyFingerprint(ip: string, userAgent: string, now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  const salt = process.env.NEXTAUTH_SECRET || "hmsnova-acquisition";
  return createHash("sha256")
    .update(`${salt}|${day}|${ip}|${userAgent}`)
    .digest("hex")
    .slice(0, 32);
}

export function createVisitorCookieId(): string {
  return randomUUID();
}

export function isValidVisitorCookie(value?: string | null): value is string {
  return Boolean(value && /^[0-9a-f-]{36}$/i.test(value));
}

export function sanitizePath(path: unknown): string | null {
  if (typeof path !== "string") return null;
  const trimmed = path.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("://")) return null;
  return trimmed.slice(0, 500);
}

export function sanitizeQuery(query: unknown): string | null {
  if (typeof query !== "string") return null;
  const trimmed = query.startsWith("?") ? query.slice(1) : query;
  if (!trimmed) return null;
  return trimmed.slice(0, 2000);
}

export function sanitizeTitle(title: unknown): string | null {
  if (typeof title !== "string") return null;
  const trimmed = title.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 255);
}

export function sanitizeReferrer(referrer: unknown): string | null {
  if (typeof referrer !== "string") return null;
  const trimmed = referrer.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString().slice(0, 2000);
  } catch {
    return null;
  }
}
