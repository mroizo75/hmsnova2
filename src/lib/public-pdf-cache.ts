import { NextResponse } from "next/server";

type CacheEntry = {
  buffer: Buffer;
};

const buffers = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<Buffer>>();

/**
 * Offentlige, uendrede PDF-er skal lages én gang per prosess.
 * Uten cache treffer hvert bot- eller forhåndsvisningstreff Adobe på nytt.
 */
export async function getCachedPublicPdf(
  key: string,
  generate: () => Promise<Buffer>
): Promise<Buffer> {
  const cached = buffers.get(key);
  if (cached) return cached.buffer;

  const pending = inflight.get(key);
  if (pending) return pending;

  const job = generate()
    .then((buffer) => {
      buffers.set(key, { buffer });
      inflight.delete(key);
      return buffer;
    })
    .catch((error: unknown) => {
      inflight.delete(key);
      throw error;
    });

  inflight.set(key, job);
  return job;
}

export function publicPdfResponse(buffer: Buffer, filename: string): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

/** Bare for tester. */
export function clearPublicPdfCache(): void {
  buffers.clear();
  inflight.clear();
}
