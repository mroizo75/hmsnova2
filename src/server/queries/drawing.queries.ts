"use server";

import { prisma } from "@/lib/db";
import { getAuthContext } from "@/lib/server-authorization";
import { readPreviewKeys } from "@/features/drawings/lib/drawing-coordinates";
import {
  incidentPinStatus,
  type DrawingPinVisualStatus,
} from "@/features/drawings/lib/drawing-pin-status";

export interface ProjectDrawingListItem {
  id: string;
  drawingNumber: string;
  title: string;
  discipline: string | null;
  currentRevision: string | null;
  previewUrl: string | null;
  pinCount: number;
}

export interface DrawingPinView {
  id: string;
  pageNumber: number;
  x: number;
  y: number;
  sourceType: "CHECKLIST_ANSWER" | "INSPECTION_FINDING" | "INCIDENT" | "RISK";
  sourceId: string;
  incidentId: string | null;
  href: string | null;
  status: DrawingPinVisualStatus;
  label: string;
}

export interface DrawingRevisionView {
  id: string;
  revision: string;
  revisionDate: string | null;
  pageCount: number;
  previewUrls: string[];
  fileUrl: string;
  mimeType: string;
}

export interface DrawingDetailView {
  id: string;
  projectId: string;
  drawingNumber: string;
  title: string;
  discipline: string | null;
  currentRevisionId: string | null;
  selectedRevisionId: string | null;
  revisions: DrawingRevisionView[];
  pins: DrawingPinView[];
}

function fileUrl(fileKey: string): string {
  return `/api/files/${fileKey}`;
}

async function pinViews(
  tenantId: string,
  revisionId: string,
): Promise<DrawingPinView[]> {
  const pins = await prisma.drawingPin.findMany({
    where: { tenantId, revisionId },
    include: { incident: { select: { id: true, status: true, avviksnummer: true } } },
    orderBy: { createdAt: "asc" },
  });

  const riskIds = pins.filter((pin) => pin.sourceType === "RISK").map((pin) => pin.sourceId);
  const risks = riskIds.length
    ? await prisma.risk.findMany({
        where: { tenantId, id: { in: riskIds } },
        select: { id: true, title: true, status: true, riskAssessmentId: true },
      })
    : [];
  const riskById = new Map(risks.map((risk) => [risk.id, risk]));

  return pins.map((pin) => {
    if (pin.sourceType === "RISK") {
      const risk = riskById.get(pin.sourceId);
      return {
        id: pin.id,
        pageNumber: pin.pageNumber,
        x: pin.x,
        y: pin.y,
        sourceType: pin.sourceType,
        sourceId: pin.sourceId,
        incidentId: pin.incidentId,
        href: risk?.riskAssessmentId
          ? `/dashboard/risks/assessment/${risk.riskAssessmentId}`
          : `/dashboard/risks/${pin.sourceId}`,
        status: "RISK" as const,
        label: risk?.title ?? "Risiko",
      };
    }

    const status = incidentPinStatus(pin.incident?.status);
    return {
      id: pin.id,
      pageNumber: pin.pageNumber,
      x: pin.x,
      y: pin.y,
      sourceType: pin.sourceType,
      sourceId: pin.sourceId,
      incidentId: pin.incidentId,
      href: pin.incidentId ? `/dashboard/incidents/${pin.incidentId}` : null,
      status,
      label: pin.incident?.avviksnummer ? `Avvik ${pin.incident.avviksnummer}` : "Avvik",
    };
  });
}

export async function fetchProjectDrawings(projectId: string): Promise<ProjectDrawingListItem[]> {
  const auth = await getAuthContext();
  if (!auth) return [];

  const drawings = await prisma.projectDrawing.findMany({
    where: { tenantId: auth.tenantId, projectId },
    include: {
      currentRevision: { select: { revision: true, previewKeys: true, _count: { select: { pins: true } } } },
    },
    orderBy: { drawingNumber: "asc" },
  });

  return drawings.map((drawing) => {
    const previewKeys = readPreviewKeys(drawing.currentRevision?.previewKeys);
    return {
      id: drawing.id,
      drawingNumber: drawing.drawingNumber,
      title: drawing.title,
      discipline: drawing.discipline,
      currentRevision: drawing.currentRevision?.revision ?? null,
      previewUrl: previewKeys[0] ? fileUrl(previewKeys[0]) : null,
      pinCount: drawing.currentRevision?._count.pins ?? 0,
    };
  });
}

export async function fetchProjectDrawingOptions(projectId: string) {
  const auth = await getAuthContext();
  if (!auth) return [];
  const drawings = await prisma.projectDrawing.findMany({
    where: { tenantId: auth.tenantId, projectId, currentRevisionId: { not: null } },
    select: {
      id: true,
      drawingNumber: true,
      title: true,
      currentRevisionId: true,
      currentRevision: { select: { id: true, revision: true, pageCount: true, previewKeys: true } },
    },
    orderBy: { drawingNumber: "asc" },
  });
  return drawings.map((drawing) => ({
    id: drawing.id,
    drawingNumber: drawing.drawingNumber,
    title: drawing.title,
    revisionId: drawing.currentRevision?.id ?? drawing.currentRevisionId,
    revision: drawing.currentRevision?.revision ?? "",
    pageCount: drawing.currentRevision?.pageCount ?? 1,
    previewUrls: readPreviewKeys(drawing.currentRevision?.previewKeys).map(fileUrl),
  }));
}

export async function fetchDrawingDetail(
  projectId: string,
  drawingId: string,
  revisionId?: string,
): Promise<DrawingDetailView | null> {
  const auth = await getAuthContext();
  if (!auth) return null;

  const drawing = await prisma.projectDrawing.findFirst({
    where: { id: drawingId, projectId, tenantId: auth.tenantId },
    include: {
      revisions: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!drawing) return null;

  const selectedId = revisionId || drawing.currentRevisionId || drawing.revisions[0]?.id;
  const pins = selectedId ? await pinViews(auth.tenantId, selectedId) : [];

  return {
    id: drawing.id,
    projectId: drawing.projectId,
    drawingNumber: drawing.drawingNumber,
    title: drawing.title,
    discipline: drawing.discipline,
    currentRevisionId: drawing.currentRevisionId,
    selectedRevisionId: selectedId ?? null,
    revisions: drawing.revisions.map((revision) => ({
      id: revision.id,
      revision: revision.revision,
      revisionDate: revision.revisionDate?.toISOString() ?? null,
      pageCount: revision.pageCount,
      previewUrls: readPreviewKeys(revision.previewKeys).map(fileUrl),
      fileUrl: fileUrl(revision.fileKey),
      mimeType: revision.mimeType,
    })),
    pins,
  };
}

export async function fetchDrawingPinForIncident(incidentId: string) {
  const auth = await getAuthContext();
  if (!auth) return null;
  const pin = await prisma.drawingPin.findFirst({
    where: { tenantId: auth.tenantId, incidentId },
    include: {
      revision: {
        select: {
          previewKeys: true,
          drawing: { select: { drawingNumber: true, title: true, projectId: true, id: true } },
        },
      },
    },
  });
  if (!pin) return null;
  const previewKeys = readPreviewKeys(pin.revision.previewKeys);
  return {
    x: pin.x,
    y: pin.y,
    pageNumber: pin.pageNumber,
    previewUrl: previewKeys[Math.max(0, pin.pageNumber - 1)]
      ? fileUrl(previewKeys[Math.max(0, pin.pageNumber - 1)])
      : previewKeys[0]
        ? fileUrl(previewKeys[0])
        : null,
    drawingNumber: pin.revision.drawing.drawingNumber,
    title: pin.revision.drawing.title,
    projectId: pin.revision.drawing.projectId,
    drawingId: pin.revision.drawing.id,
  };
}
