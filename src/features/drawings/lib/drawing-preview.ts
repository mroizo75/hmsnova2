import sharp from "sharp";
import { generateFileKey, getStorage } from "@/lib/storage";
import { getPdfBrowser } from "@/lib/pdf/chromium-pdf";

const MAX_PDF_PAGES = 12;

export interface DrawingPreviewResult {
  previewKeys: string[];
  pageCount: number;
}

async function uploadPreview(
  tenantId: string,
  projectId: string,
  pageNumber: number,
  buffer: Buffer,
): Promise<string> {
  const storage = getStorage();
  const key = generateFileKey(
    tenantId,
    `projects/${projectId}/drawings/preview`,
    `side-${pageNumber}.jpg`,
  );
  await storage.upload(key, buffer);
  return key;
}

async function rasterizePdfWithSharp(pdf: Buffer): Promise<Buffer[]> {
  const pages: Buffer[] = [];
  for (let page = 0; page < MAX_PDF_PAGES; page += 1) {
    try {
      const image = await sharp(pdf, { density: 120, page }).jpeg({ quality: 78 }).toBuffer();
      pages.push(image);
    } catch {
      break;
    }
  }
  return pages;
}

async function rasterizePdfWithPlaywright(pdf: Buffer): Promise<Buffer[]> {
  const browser = await getPdfBrowser();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1800 } });
  try {
    const html = `<!doctype html><html><body style="margin:0;background:#fff">
      <embed src="data:application/pdf;base64,${pdf.toString("base64")}" type="application/pdf" width="1400" height="1800" />
    </body></html>`;
    await page.setContent(html, { waitUntil: "load", timeout: 45_000 });
    await page.waitForTimeout(800);
    return [await page.screenshot({ type: "jpeg", quality: 78, fullPage: true })];
  } finally {
    await page.close();
  }
}

/**
 * Lager visningsbilder for tegningen. Originalfilen beholdes uendret.
 * Bilder brukes direkte. PDF rasteriseres med sharp, deretter Playwright.
 */
export async function createDrawingPreviews(params: {
  tenantId: string;
  projectId: string;
  fileKey: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<DrawingPreviewResult> {
  if (params.mimeType.startsWith("image/")) {
    return { previewKeys: [params.fileKey], pageCount: 1 };
  }

  let pages = await rasterizePdfWithSharp(params.buffer);
  if (pages.length === 0) {
    try {
      pages = await rasterizePdfWithPlaywright(params.buffer);
    } catch {
      pages = [];
    }
  }

  const previewKeys: string[] = [];
  for (const [index, image] of pages.entries()) {
    previewKeys.push(await uploadPreview(params.tenantId, params.projectId, index + 1, image));
  }
  return { previewKeys, pageCount: previewKeys.length || 1 };
}
