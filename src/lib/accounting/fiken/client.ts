import { fikenApiBase } from "./env";
import { exchangeFikenRefreshToken, type FikenTokenSet } from "./oauth";
import { idFromLocation } from "./payload";

/**
 * Fiken tillater bare ett samtidig API-kall for hele appen.
 * Køen er prosesslokal. Flere servere kan fortsatt kollidere.
 */
let requestChain: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = requestChain.then(task, task);
  requestChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export class FikenApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: string
  ) {
    super(message);
    this.name = "FikenApiError";
  }
}

export type FikenClientOptions = {
  companySlug: string;
  refreshToken: string;
  accessToken?: string;
  accessExpiresAt?: number;
  onRefreshToken: (refreshToken: string) => Promise<void>;
  fetchImpl?: typeof fetch;
};

export class FikenClient {
  private refreshToken: string;
  private accessToken: string | null;
  private accessExpiresAt: number;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: FikenClientOptions) {
    this.refreshToken = options.refreshToken;
    this.accessToken = options.accessToken ?? null;
    this.accessExpiresAt = options.accessExpiresAt ?? 0;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  get companySlug(): string {
    return this.options.companySlug;
  }

  async get<T>(path: string): Promise<T> {
    const result = await this.request(path, { method: "GET" });
    return result.data as T;
  }

  async listAll<T>(path: string): Promise<T[]> {
    const rows: T[] = [];
    for (let page = 0; page < 50; page += 1) {
      const separator = path.includes("?") ? "&" : "?";
      const batch = await this.get<T[]>(`${path}${separator}page=${page}&pageSize=100`);
      if (!Array.isArray(batch)) break;
      rows.push(...batch);
      if (batch.length < 100) break;
    }
    return rows;
  }

  async create(path: string, body: unknown): Promise<string> {
    const result = await this.request(path, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return idFromLocation(result.location);
  }

  async patch(path: string, body: unknown): Promise<void> {
    await this.request(path, { method: "PATCH", body: JSON.stringify(body) });
  }

  async put(path: string, body: unknown): Promise<void> {
    await this.request(path, { method: "PUT", body: JSON.stringify(body) });
  }

  async remove(path: string): Promise<void> {
    await this.request(path, { method: "DELETE" });
  }

  private request(path: string, init: RequestInit): Promise<{ data: unknown; location: string | null }> {
    return enqueue(() => this.requestUnlocked(path, init, true, true));
  }

  private async requestUnlocked(
    path: string,
    init: RequestInit,
    allowRefresh: boolean,
    allowRateLimitRetry: boolean
  ): Promise<{ data: unknown; location: string | null }> {
    const token = await this.accessTokenForCall();
    const response = await this.fetchImpl(`${fikenApiBase()}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });

    if (response.status === 401 && allowRefresh) {
      this.accessToken = null;
      this.accessExpiresAt = 0;
      await this.refreshAccessToken();
      return this.requestUnlocked(path, init, false, allowRateLimitRetry);
    }

    if (response.status === 429 && allowRateLimitRetry) {
      const retryAfter = Number(response.headers.get("retry-after") ?? "1");
      await delay((Number.isFinite(retryAfter) ? retryAfter : 1) * 1000);
      return this.requestUnlocked(path, init, allowRefresh, false);
    }

    const text = await response.text();
    if (!response.ok) {
      throw new FikenApiError(fikenErrorMessage(response.status, text), response.status, text.slice(0, 500));
    }
    if (!text) {
      return { data: null, location: response.headers.get("location") };
    }
    try {
      return { data: JSON.parse(text) as unknown, location: response.headers.get("location") };
    } catch {
      throw new FikenApiError("Fiken returnerte ugyldig JSON", response.status, text.slice(0, 500));
    }
  }

  private async accessTokenForCall(): Promise<string> {
    if (this.accessToken && this.accessExpiresAt > Date.now() + 30_000) {
      return this.accessToken;
    }
    await this.refreshAccessToken();
    if (!this.accessToken) {
      throw new FikenApiError("Fiken returnerte ikke tilgangsnøkkel", 401);
    }
    return this.accessToken;
  }

  private async refreshAccessToken(): Promise<void> {
    const tokens: FikenTokenSet = await exchangeFikenRefreshToken(this.refreshToken, this.fetchImpl);
    this.refreshToken = tokens.refreshToken;
    this.accessToken = tokens.accessToken;
    this.accessExpiresAt = Date.now() + Math.max(tokens.expiresIn - 60, 30) * 1000;
    await this.options.onRefreshToken(tokens.refreshToken);
  }
}

function fikenErrorMessage(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: unknown; error_description?: unknown };
    if (typeof parsed.message === "string" && parsed.message.trim()) return parsed.message.trim();
    if (typeof parsed.error_description === "string" && parsed.error_description.trim()) {
      return parsed.error_description.trim();
    }
  } catch {
    return `Fiken svarte med ${status}`;
  }
  return `Fiken svarte med ${status}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
