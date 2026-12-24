import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateFileKey, getStorage } from "@/lib/storage";
import { validateRoutineImageFile, routineMediaPublicUrl } from "@/lib/routine-media-upload";

async function requireUploader() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const staff = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isSuperAdmin: true, isSupport: true },
  });
  if (staff?.isSuperAdmin || staff?.isSupport) {
    return { folder: "library/forms/illustrations", tenantScoped: false as const };
  }

  if (!session.user.tenantId) {
    return { error: NextResponse.json({ error: "Ingen tenant tilgang" }, { status: 403 }) };
  }

  return {
    folder: "forms/illustrations",
    tenantId: session.user.tenantId,
    tenantScoped: true as const,
  };
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireUploader();
    if ("error" in access && access.error) return access.error;

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Velg et bilde." }, { status: 400 });
    }
    const valErr = validateRoutineImageFile(file);
    if (valErr) {
      return NextResponse.json({ error: valErr.message }, { status: 400 });
    }

    const storage = getStorage();
    const fileKey = access.tenantScoped
      ? generateFileKey(access.tenantId, access.folder, file.name)
      : `library/forms/illustrations/${Date.now()}-${file.name.replace(/[^a-z0-9.]/gi, "-").toLowerCase()}`;
    await storage.upload(fileKey, file);

    return NextResponse.json({ url: routineMediaPublicUrl(fileKey) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke lagre bildet";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
