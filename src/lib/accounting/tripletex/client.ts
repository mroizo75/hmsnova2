import { isTripletexSessionKeyForTenant, tripletexSessionCacheKey } from "../security";
import { getTripletexApplicationName, getTripletexConsumerToken, tripletexApiBaseCandidates } from "./env";
import { tripletexValidationSummary } from "./project-payload";

type SessionCache = {
  token: string;
  expiresAt: number;
  baseUrl: string;
};

const sessionCache = new Map<string, SessionCache>();
const sessionCreates = new Map<string, Promise<string>>();

export type TripletexRequestFn = (
  path: string,
  init?: RequestInit & { sessionToken?: string }
) => Promise<Response>;

export class TripletexApiError extends Error {
  customerMessage?: string;

  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: string
  ) {
    super(message);
    this.name = "TripletexApiError";
    this.status = status;
  }
}

export function tripletexBaseUrl(): string {
  return tripletexApiBaseCandidates()[0];
}

function formatExpirationDate(daysAhead = 2): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

/** Offisiell API 2.0: PUT /token/session/:create med query-parametre. */
export function tripletexSessionCreateUrl(input: {
  baseUrl: string;
  consumerToken: string;
  employeeToken: string;
  expirationDate: string;
}): string {
  const params = new URLSearchParams({
    consumerToken: input.consumerToken,
    employeeToken: input.employeeToken,
    expirationDate: input.expirationDate,
  });
  return `${input.baseUrl.replace(/\/$/, "")}/token/session/:create?${params.toString()}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createSessionOnBase(input: {
  consumerToken: string;
  employeeToken: string;
  expirationDate: string;
  fetchImpl: typeof fetch;
  baseUrl: string;
}): Promise<{ token: string; expirationDate?: string; baseUrl: string }> {
  let lastError: TripletexApiError | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await input.fetchImpl(
      tripletexSessionCreateUrl({
        baseUrl: input.baseUrl,
        consumerToken: input.consumerToken,
        employeeToken: input.employeeToken,
        expirationDate: input.expirationDate,
      }),
      { method: "PUT", headers: { Accept: "application/json" } }
    );

    const body = await res.text();
    if (res.status === 429 || res.status === 503) {
      lastError = new TripletexApiError(`Kunne ikke opprette Tripletex-sesjon (${res.status})`, res.status, body);
      await delay(200 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      throw new TripletexApiError(`Kunne ikke opprette Tripletex-sesjon (${res.status})`, res.status, body);
    }
    return parseSessionBody(body, input.baseUrl);
  }
  throw lastError ?? new TripletexApiError("Kunne ikke opprette Tripletex-sesjon", 503);
}

function parseSessionBody(body: string, baseUrl: string): { token: string; expirationDate?: string; baseUrl: string } {

  let json: { value?: { token?: string; expirationDate?: string } };
  try {
    json = JSON.parse(body) as { value?: { token?: string; expirationDate?: string } };
  } catch {
    throw new TripletexApiError("Tripletex returnerte ugyldig sesjons-svar", 500, body);
  }
  const token = json.value?.token;
  if (!token) {
    throw new TripletexApiError("Tripletex returnerte ikke sesjonstoken", 500, body);
  }
  return { token, expirationDate: json.value?.expirationDate, baseUrl };
}

export async function createSessionToken(input: {
  consumerToken: string;
  employeeToken: string;
  expirationDate?: string;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}): Promise<{ token: string; expirationDate?: string; baseUrl: string }> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const expirationDate = input.expirationDate ?? formatExpirationDate();
  const bases = input.baseUrl
    ? [input.baseUrl.replace(/\/$/, "")]
    : tripletexApiBaseCandidates();

  let lastError: TripletexApiError | null = null;
  for (const baseUrl of bases) {
    try {
      return await createSessionOnBase({
        consumerToken: input.consumerToken,
        employeeToken: input.employeeToken,
        expirationDate,
        fetchImpl,
        baseUrl,
      });
    } catch (error: unknown) {
      if (error instanceof TripletexApiError) {
        lastError = error;
        continue;
      }
      lastError = new TripletexApiError(
        error instanceof Error ? error.message : "Kunne ikke nå Tripletex",
        503
      );
      continue;
    }
  }

  if (lastError) {
    lastError.customerMessage = explainTripletexSessionFailure(lastError);
    throw lastError;
  }
  throw new TripletexApiError("Kunne ikke opprette Tripletex-sesjon", 500);
}

function readableTripletexDetail(body?: string): string | null {
  const summary = tripletexValidationSummary(body);
  if (!summary) return null;
  const trimmed = summary.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0 || trimmed.length > 240) return null;
  if (/^(unauthorized|validation failed|ikke autorisert)$/i.test(trimmed)) return null;
  return trimmed;
}

/** Tekst kunden skal se når brukernøkkelen ikke kan åpne en sesjon. */
export function explainTripletexSessionFailure(error: TripletexApiError): string {
  const detail = readableTripletexDetail(error.body);
  const cause = detail ? ` Tripletex sier: ${detail}.` : "";
  if (error.status === 401 || error.status === 403 || error.status === 400 || error.status === 422) {
    const app = getTripletexApplicationName();
    return `Tripletex godtok ikke brukernøkkelen.${cause} Lag nøkkelen på nytt under Min profil → API-tilgang → Ny nøkkel. Huk av tilpasset oppsett og skriv «${app}» i feltet for applikasjonsnavn. Navnet må være helt likt. Kopier nøkkelen med en gang den vises.`;
  }
  if (error.status === 429) {
    return "Tripletex tar ikke imot flere tilkoblinger akkurat nå. Vent et øyeblikk og lim inn nøkkelen på nytt.";
  }
  if (error.status >= 500) {
    return `Tripletex svarte med en serverfeil da nøkkelen skulle sjekkes.${cause} Prøv igjen om litt. Hvis det fortsetter, er nøkkelen trolig laget i et annet Tripletex-miljø enn det HMS Nova er koblet til.`;
  }
  return error.message;
}

function authHeader(sessionToken: string): string {
  return `Basic ${Buffer.from(`0:${sessionToken}`).toString("base64")}`;
}

export class TripletexClient {
  private resolvedBaseUrl: string | null = null;

  constructor(
    private readonly tenantId: string,
    private readonly employeeToken: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly baseUrl: string = tripletexBaseUrl()
  ) {}

  private activeBaseUrl(): string {
    return this.resolvedBaseUrl ?? this.baseUrl;
  }

  private sessionKey(): string {
    return tripletexSessionCacheKey(this.tenantId, this.employeeToken);
  }

  private consumerToken(): string {
    const token = getTripletexConsumerToken();
    if (!token) {
      throw new TripletexApiError("Tripletex consumer-token mangler på serveren", 500);
    }
    return token;
  }

  async getSessionToken(force = false): Promise<string> {
    const cacheKey = this.sessionKey();
    if (!force) {
      const cached = sessionCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now() + 60_000) {
        this.resolvedBaseUrl = cached.baseUrl;
        return cached.token;
      }
    }

    // Tripletex gjør forrige sesjon ugyldig når en ny opprettes for samme employee-token.
    // Parallelle kall fra flere bedrifter må derfor dele én pågående opprettelse per bedrift.
    const pending = sessionCreates.get(cacheKey);
    if (pending) {
      const token = await pending;
      const cached = sessionCache.get(cacheKey);
      if (cached) this.resolvedBaseUrl = cached.baseUrl;
      return token;
    }

    const create = (async () => {
      const created = await createSessionToken({
        consumerToken: this.consumerToken(),
        employeeToken: this.employeeToken,
        fetchImpl: this.fetchImpl,
        baseUrl: this.resolvedBaseUrl ?? undefined,
      });
      this.resolvedBaseUrl = created.baseUrl;
      const expiresAt = created.expirationDate
        ? new Date(created.expirationDate).getTime()
        : Date.now() + 24 * 60 * 60 * 1000;
      sessionCache.set(cacheKey, { token: created.token, expiresAt, baseUrl: created.baseUrl });
      return created.token;
    })();

    sessionCreates.set(cacheKey, create);
    try {
      return await create;
    } finally {
      if (sessionCreates.get(cacheKey) === create) sessionCreates.delete(cacheKey);
    }
  }

  async request<T>(path: string, init?: RequestInit): Promise<T> {
    const doFetch = async (sessionToken: string) => {
      const url = path.startsWith("http") ? path : `${this.activeBaseUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
      return this.fetchImpl(url, {
        ...init,
        headers: {
          Authorization: authHeader(sessionToken),
          Accept: (init?.headers as Record<string, string> | undefined)?.Accept ?? "application/json",
          ...(init?.body ? { "Content-Type": "application/json; charset=utf-8" } : {}),
          ...init?.headers,
        },
      });
    };

    let token = await this.getSessionToken();
    let res = await doFetch(token);

    if (res.status === 401) {
      token = await this.getSessionToken(true);
      res = await doFetch(token);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    if (!res.ok) {
      const body = await res.text();
      const detail = tripletexValidationSummary(body);
      throw new TripletexApiError(
        detail ? `Tripletex API-feil ${res.status}: ${detail}` : `Tripletex API-feil ${res.status}`,
        res.status,
        body
      );
    }

    const text = await res.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  async requestBuffer(path: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
    const load = async (sessionToken: string) => {
      const url = path.startsWith("http") ? path : `${this.activeBaseUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
      return this.fetchImpl(url, {
        headers: {
          Authorization: authHeader(sessionToken),
          Accept: "*/*",
        },
      });
    };
    let token = await this.getSessionToken();
    let res = await load(token);
    if (res.status === 401) {
      token = await this.getSessionToken(true);
      res = await load(token);
    }
    if (res.status === 404 || res.status === 405) return null;
    if (!res.ok) {
      const body = await res.text();
      throw new TripletexApiError(`Tripletex API-feil ${res.status}`, res.status, body);
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { bytes, contentType: res.headers.get("content-type") || "application/octet-stream" };
  }

  static clearSession(tenantId?: string) {
    if (!tenantId) {
      sessionCache.clear();
      return;
    }
    TripletexClient.clearTenantSessions(tenantId);
  }

  static clearTenantSessions(tenantId: string) {
    for (const key of sessionCache.keys()) {
      if (isTripletexSessionKeyForTenant(key, tenantId)) {
        sessionCache.delete(key);
      }
    }
  }
}

type ListResponse<T> = { values?: T[]; fullResultSize?: number };

export async function paginatedGet<T>(
  client: TripletexClient,
  path: string,
  fields?: string
): Promise<T[]> {
  const all: T[] = [];
  let from = 0;
  const count = 1000;

  while (true) {
    const sep = path.includes("?") ? "&" : "?";
    const fieldQ = fields ? `&fields=${encodeURIComponent(fields)}` : "";
    const page = await client.request<ListResponse<T>>(
      `${path}${sep}from=${from}&count=${count}${fieldQ}`
    );
    const values = page.values ?? [];
    all.push(...values);
    if (values.length < count) break;
    from += count;
    if (from > 50_000) break;
  }

  return all;
}
