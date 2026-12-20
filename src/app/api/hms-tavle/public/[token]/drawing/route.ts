import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { readPreviewKeys } from "@/features/drawings/lib/drawing-coordinates";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const key = request.nextUrl.searchParams.get("key")?.trim() ?? "";
  if (!token || !key) {
    return new NextResponse("Mangler nøkkel", { status: 400 });
  }

  const tavle = await prisma.hmsTavle.findUnique({
    where: { publicToken: token },
    select: { isPublic: true, tenantId: true, projectId: true },
  });
  if (!tavle?.isPublic || !tavle.projectId) {
    return new NextResponse("Forbudt", { status: 403 });
  }

  const revisions = await prisma.projectDrawingRevision.findMany({
    where: {
      tenantId: tavle.tenantId,
      drawing: { projectId: tavle.projectId, tenantId: tavle.tenantId },
    },
    select: { previewKeys: true, fileKey: true },
  });
  const allowed = revisions.some((revision) => {
    if (revision.fileKey === key) return true;
    return readPreviewKeys(revision.previewKeys).includes(key);
  });
  if (!allowed) {
    return new NextResponse("Forbudt", { status: 403 });
  }

  const buffer = await getStorage().get(key);
  if (!buffer) {
    return new NextResponse("Ikke funnet", { status: 404 });
  }

  const contentType = key.endsWith(".png")
    ? "image/png"
    : key.endsWith(".webp")
      ? "image/webp"
      : key.endsWith(".pdf")
        ? "application/pdf"
        : "image/jpeg";

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=60",
    },
  });
}
