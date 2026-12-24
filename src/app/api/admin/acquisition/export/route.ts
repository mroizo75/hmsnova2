import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { channelLabel } from "@/lib/acquisition/channels";
import { resolveDateRange } from "@/lib/acquisition/dates";
import { getAcquisitionExportRows } from "@/lib/acquisition/queries";

export const dynamic = "force-dynamic";

function csvEscape(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n;]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ code: "UNAUTHORIZED", message: "Ikke innlogget" }, { status: 401 });
  }

  const staff = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { isSuperAdmin: true, isSupport: true },
  });
  if (!staff?.isSuperAdmin && !staff?.isSupport) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Ingen tilgang" }, { status: 403 });
  }

  const range = resolveDateRange({
    preset: request.nextUrl.searchParams.get("preset"),
    from: request.nextUrl.searchParams.get("from"),
    to: request.nextUrl.searchParams.get("to"),
  });
  const rows = await getAcquisitionExportRows(range);
  const header = [
    "Dato",
    "Bedrift",
    "Org.nr",
    "Status",
    "Bransje",
    "E-post",
    "Første kanal",
    "Første kilde",
    "Kampanje",
    "Landingsside",
    "Siste kanal",
    "Sidevisninger før registrering",
    "Attribusjon",
  ];
  const lines = [
    header.join(";"),
    ...rows.map((row) =>
      [
        row.convertedAt.toISOString(),
        row.tenant.name,
        row.tenant.orgNumber,
        row.tenant.status,
        row.tenant.industry,
        row.tenant.contactEmail,
        channelLabel(row.firstTouchChannel),
        row.firstTouchSource,
        row.firstTouchCampaign,
        row.firstTouchLanding,
        channelLabel(row.lastTouchChannel),
        row.pageViewsBefore,
        row.attributionQuality,
      ]
        .map(csvEscape)
        .join(";"),
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kundekilder-${range.startIso}-${range.endIso}.csv"`,
    },
  });
}
