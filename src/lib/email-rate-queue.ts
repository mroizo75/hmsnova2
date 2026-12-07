/**
 * Resend avviser utbrudd med «Too many requests» (typisk 2 forespørsler per sekund).
 * Alle utsendelser går derfor i én kø, med pause mellom kall og nytt forsøk ved 429.
 */

const DEFAULT_MIN_GAP_MS = 600;
const DEFAULT_MAX_RETRIES = 4;

type Sleep = (ms: number) => Promise<void>;

export function isResendRateLimitError(error: unknown): boolean {
  if (typeof error === "string") {
    return /too many request/i.test(error);
  }
  if (!error || typeof error !== "object") {
    return false;
  }

  const record = error as { statusCode?: unknown; name?: unknown; message?: unknown };
  const message = typeof record.message === "string" ? record.message : "";
  return (
    record.statusCode === 429 ||
    record.name === "rate_limit_exceeded" ||
    /too many request/i.test(message)
  );
}

export function emailRetryDelayMs(attempt: number): number {
  return Math.min(8_000, 1_000 * 2 ** attempt);
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

type Job<T> = {
  task: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

export function createEmailSendQueue(options?: {
  minGapMs?: number;
  maxRetries?: number;
  sleep?: Sleep;
}) {
  const minGapMs = options?.minGapMs ?? DEFAULT_MIN_GAP_MS;
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
  const sleep = options?.sleep ?? defaultSleep;
  const pending: Job<unknown>[] = [];
  let pumping = false;
  let lastStartedAt = 0;

  async function runWithRetry<T>(task: () => Promise<T>): Promise<T> {
    let attempt = 0;
    for (;;) {
      const wait = lastStartedAt === 0 ? 0 : minGapMs - (Date.now() - lastStartedAt);
      if (wait > 0) {
        await sleep(wait);
      }
      lastStartedAt = Date.now();
      try {
        return await task();
      } catch (error) {
        if (!isResendRateLimitError(error) || attempt >= maxRetries) {
          throw error;
        }
        await sleep(emailRetryDelayMs(attempt));
        attempt += 1;
      }
    }
  }

  async function pump(): Promise<void> {
    if (pumping) return;
    pumping = true;
    try {
      while (pending.length > 0) {
        const job = pending.shift();
        if (!job) break;
        try {
          job.resolve(await runWithRetry(job.task));
        } catch (error) {
          job.reject(error);
        }
      }
    } finally {
      pumping = false;
      if (pending.length > 0) {
        void pump();
      }
    }
  }

  return {
    enqueue<T>(task: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        pending.push({
          task,
          resolve: resolve as (value: unknown) => void,
          reject,
        });
        void pump();
      });
    },
  };
}

export const emailSendQueue = createEmailSendQueue();
