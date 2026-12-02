/**
 * Avviksrapport PDF – server-side generering
 * Erstatter klient-side jsPDF med branded server-side PDF via Adobe
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPermissions } from "@/lib/permissions";
import { generateBrandedPdf, type PdfSection } from "@/lib/pdf-brand";
import { incidentProjectLabel, incidentProjectNumber } from "@/lib/incident-project-reference";
import { toPdfJpeg, type PdfImageItem } from "@/lib/pdf-images";
import { parseStoredInspectionImageKeys } from "@/lib/inspection-image-keys";
import { getStorage } from "@/lib/storage";
import { normalizeStorageKey } from "@/lib/storage-key";
import { format } from "date-fns";
import { nb } from "date-fns/locale";
import type { Role } from "@prisma/client";

const TYPE_LABELS: Record<string, string> = {
  AVVIK: "Avvik",
  NESTEN: "Nestenulykke",
  ULYKKE: "Arbeidsulykke",
  FARLIG_SITUASJON: "Farlig situasjon",
  YRKESSYKDOM: "Yrkessykdom",
  MILJO: "Miljøavvik",
  KVALITET: "Kvalitetsavvik",
  CUSTOMER: "Kundeklage",
};

const STATUS_LABELS: Record<string, string> = {
  OPEN: "Åpen",
  INVESTIGATING: "Under behandling",
  ACTION_TAKEN: "Tiltak iverksatt",
  CLOSED: "Lukket",
  ARCHIVED: "Arkivert",
};

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "–";
  return format(new Date(d), "d. MMMM yyyy", { locale: nb });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId || !session.user.role) {
    return NextResponse.json({ error: "Ikke autorisert" }, { status: 401 });
  }

  const permissions = getPermissions(session.user.role as Role, session.user.extraRoles);
  if (!permissions.canReadIncidents && !permissions.canReadOwnIncidents) {
    return NextResponse.json({ error: "Ingen tilgang" }, { status: 403 });
  }

  const { id } = await params;
  const tenantId = session.user.tenantId;

  const incident = await prisma.incident.findFirst({
    where: { id, tenantId },
    include: {
      measures: {
        include: { responsible: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
      tenant: {
        select: { name: true, orgNumber: true, address: true, logoUrl: true },
      },
      project: {
        select: { name: true, code: true, orderNumber: true },
      },
      attachments: {
        orderBy: { createdAt: "asc" },
        select: { name: true, fileKey: true },
      },
      inspectionFindings: {
        select: { imageKeys: true },
      },
    },
  });

  if (!incident) {
    return NextResponse.json({ error: "Avvik ikke funnet" }, { status: 404 });
  }

  const reporter = await prisma.user.findUnique({
    where: { id: incident.reportedBy },
    select: { name: true, email: true },
  });
  const reporterName = reporter?.name?.trim() || reporter?.email || "Ukjent";

  const now = new Date();
  const severity = incident.severity;
  const projectNumber = incidentProjectNumber({
    code: incident.project?.code,
    orderNumber: incident.project?.orderNumber,
    projectReference: incident.projectReference,
  });
  const projectLabel = incident.project ? incidentProjectLabel(incident.project) : null;

  const sections: PdfSection[] = [
    {
      title: "Avviksdetaljer",
      legalRef: "IK-HMS § 5 nr. 7, AML § 5-2",
      content: [
        {
          type: "keyvalue",
          pairs: [
            ["Referanse", incident.avviksnummer ?? "–"],
            ["Type", TYPE_LABELS[incident.type] ?? incident.type],
            ["Status", STATUS_LABELS[incident.status] ?? incident.status],
            ...(severity != null ? [["Alvorlighetsgrad", `${severity}/5`] as [string, string]] : []),
            ["Dato", fmtDate(incident.occurredAt)],
            ["Registrert", fmtDate(incident.createdAt)],
            ["Registrert av", reporterName],
            ...(incident.location ? [["Sted", incident.location] as [string, string]] : []),
            ...(projectNumber ? [["Prosjektnummer", projectNumber] as [string, string]] : []),
            ...(projectLabel ? [["Prosjekt", projectLabel] as [string, string]] : []),
            ...(incident.projectReference && incident.projectReference !== projectNumber
              ? [["Prosjektreferanse", incident.projectReference] as [string, string]]
              : []),
            ...(incident.witnessName ? [["Vitne", incident.witnessName] as [string, string]] : []),
            ...(incident.closedAt ? [["Lukket", fmtDate(incident.closedAt)] as [string, string]] : []),
          ] as [string, string][],
        },
        { type: "paragraph", text: incident.description },
      ],
    },
  ];

  if (incident.immediateAction) {
    sections.push({
      title: "Umiddelbare tiltak",
      legalRef: "ISO 9001 kap. 10.2",
      content: [{ type: "paragraph", text: incident.immediateAction }],
    });
  }

  if (incident.rootCause || incident.contributingFactors) {
    sections.push({
      title: "Årsaksanalyse",
      legalRef: "ISO 9001 kap. 10.2, ISO 45001 kap. 10.2",
      content: [
        ...(incident.rootCause
          ? [{ type: "keyvalue" as const, pairs: [["Rotårsak", incident.rootCause] as [string, string]] }]
          : []),
        ...(incident.contributingFactors
          ? [{ type: "paragraph" as const, text: `Medvirkende faktorer:\n${incident.contributingFactors}` }]
          : []),
      ],
    });
  }

  if (incident.measures.length > 0) {
    sections.push({
      title: "Tiltak og oppfølging",
      content: [
        {
          type: "table",
          headers: ["Tiltak", "Status", "Ansvarlig", "Frist"],
          rows: incident.measures.map((m) => [
            m.description,
            m.status,
            m.responsible?.name ?? "–",
            fmtDate(m.dueAt),
          ]),
        },
      ],
    });
  }

  if (incident.effectivenessReview) {
    sections.push({
      title: "Effektivitetsvurdering",
      content: [{ type: "paragraph", text: incident.effectivenessReview }],
    });
  }

  if (incident.lessonsLearned) {
    sections.push({
      title: "Læringspunkter",
      content: [{ type: "paragraph", text: incident.lessonsLearned }],
    });
  }

  // IK-HMS § 5 nr. 7: bildene dokumenterer det som er avdekket.
  const imageSources: { name: string; fileKey: string }[] = [
    ...incident.attachments.map((attachment) => ({
      name: attachment.name,
      fileKey: attachment.fileKey,
    })),
    ...incident.inspectionFindings.flatMap((finding) =>
      parseStoredInspectionImageKeys(finding.imageKeys).map((fileKey, index) => ({
        name: `Bilde fra vernerunde ${index + 1}`,
        fileKey,
      })),
    ),
  ];
  if (imageSources.length > 0) {
    const storage = getStorage();
    const images: PdfImageItem[] = [];
    const unreadable: string[] = [];
    const seen = new Set<string>();
    for (const source of imageSources) {
      const key = normalizeStorageKey(source.fileKey);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const bytes = await storage.get(key);
      const image = bytes ? await toPdfJpeg(bytes) : null;
      if (image) {
        images.push({ name: source.name, ...image });
      } else {
        unreadable.push(source.name);
      }
    }
    if (images.length > 0 || unreadable.length > 0) {
      sections.push({
        title: "Vedlegg",
        legalRef: "IK-HMS § 5 nr. 7",
        content: [
          ...images.map((item) => ({ type: "images" as const, items: [item] })),
          ...(unreadable.length > 0
            ? [{ type: "paragraph" as const, text: `Kunne ikke vises i PDF:\n${unreadable.join("\n")}` }]
            : []),
        ],
      });
    }
  }

  // Varsler for meldepliktige typer
  if (incident.type === "ULYKKE" || incident.type === "YRKESSYKDOM") {
    sections.push({
      content: [
        {
          type: "alert",
          text: "Meldepliktig hendelse: Husk å melde til NAV via Altinn (Ftrl. § 13-14).",
          severity: "info",
        },
      ],
    });
    if (incident.isFatal) {
      sections.push({
        content: [
          {
            type: "alert",
            text: "DØDELIG ULYKKE: Skal straks meldes til Arbeidstilsynet (815 48 222) og politiet (AML § 5-2).",
            severity: "danger",
          },
        ],
      });
    }
  }

  const pdfBuffer = await generateBrandedPdf({
    type: "formal",
    reportLabel: TYPE_LABELS[incident.type] ?? "Avvik",
    title: incident.title,
    subtitle: `${STATUS_LABELS[incident.status] ?? incident.status} · ${fmtDate(incident.occurredAt)} · Ref: ${incident.avviksnummer ?? id}`,
    tenant: {
      name: incident.tenant.name,
      orgNumber: incident.tenant.orgNumber,
      address: incident.tenant.address,
      logoUrl: incident.tenant.logoUrl,
    },
    generatedBy: session.user.name ?? session.user.email ?? "Ukjent",
    generatedAt: now,
    legalReference: "AML § 5-2, IK-HMS § 5, ISO 9001 kap. 10.2",
    documentId: incident.avviksnummer ?? id,
    sections,
  });

  const filename = `Avviksrapport-${incident.avviksnummer ?? id}-${format(now, "yyyy-MM-dd")}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": pdfBuffer.byteLength.toString(),
    },
  });
}
