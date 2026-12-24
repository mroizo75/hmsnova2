"use server";

import { prisma } from "@/lib/db";
import { getTenantContextSafe } from "@/lib/tenant-context";
import { ensureIncidentForRuh } from "@/lib/hms-closed-loop";

export async function fetchRuhDetail(id: string) {
  const ctx = await getTenantContextSafe();
  if (!ctx) return null;
  const { tenantId } = ctx;

  let report = await prisma.ruhReport.findUnique({
    where: { id, tenantId },
    include: {
      attachments: true,
      incident: { select: { id: true, avviksnummer: true, title: true, status: true } },
    },
  });

  if (!report) {
    return null;
  }

  if (!report.incidentId) {
    await ensureIncidentForRuh(report.id, tenantId);
    report = await prisma.ruhReport.findUnique({
      where: { id, tenantId },
      include: {
        attachments: true,
        incident: { select: { id: true, avviksnummer: true, title: true, status: true } },
      },
    });
    if (!report) return null;
  }

  return JSON.parse(JSON.stringify(report));
}
