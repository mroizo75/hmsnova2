import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createErrorResponse, createSuccessResponse, ErrorCodes } from "@/lib/validations/api";
import { createIncidentFromInspectionFinding } from "@/lib/inspection-finding-incident.server";
import {
  clampInspectionFindingSeverity,
  shouldReportInspectionFindingAsIncident,
} from "@/lib/inspection-finding-follow-up";

/**
 * GET /api/inspections/[id]/findings
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return createErrorResponse(ErrorCodes.UNAUTHORIZED, "Ikke autentisert", 401);
    }

    const sessionTenantId = session.user.tenantId ?? (
      await prisma.userTenant.findFirst({
        where: { userId: session.user.id },
        select: { tenantId: true },
      })
    )?.tenantId;
    if (!sessionTenantId) {
      return createErrorResponse(ErrorCodes.FORBIDDEN, "Ingen tenant tilgang", 403);
    }
    const { id: inspectionId } = await params;
    const inspection = await prisma.inspection.findFirst({
      where: { id: inspectionId, tenantId: sessionTenantId },
      select: {
        id: true,
        tenantId: true,
        title: true,
        location: true,
      },
    });
    if (!inspection) {
      return createErrorResponse(ErrorCodes.NOT_FOUND, "Inspeksjon ikke funnet", 404);
    }

    const findings = await prisma.inspectionFinding.findMany({
      where: { inspectionId: inspection.id },
      orderBy: { createdAt: "desc" },
    });

    return createSuccessResponse({ findings });
  } catch (error) {
    console.error("[Inspection Findings GET] Error:", error);
    return createErrorResponse(ErrorCodes.INTERNAL_ERROR, "Kunne ikke hente funn", 500);
  }
}

/**
 * POST /api/inspections/[id]/findings
 * IK-HMS § 5: funn registreres alltid. Avvik opprettes bare ved valg eller alvorlighet 4–5.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return createErrorResponse(ErrorCodes.UNAUTHORIZED, "Ikke autentisert", 401);
    }

    const sessionTenantId = session.user.tenantId ?? (
      await prisma.userTenant.findFirst({
        where: { userId: session.user.id },
        select: { tenantId: true },
      })
    )?.tenantId;
    if (!sessionTenantId) {
      return createErrorResponse(ErrorCodes.FORBIDDEN, "Ingen tenant tilgang", 403);
    }
    const { id: inspectionId } = await params;
    const data = await request.json();
    const inspection = await prisma.inspection.findFirst({
      where: { id: inspectionId, tenantId: sessionTenantId },
      select: {
        id: true,
        tenantId: true,
        title: true,
        location: true,
        projectId: true,
      },
    });
    if (!inspection) {
      return createErrorResponse(ErrorCodes.NOT_FOUND, "Inspeksjon ikke funnet", 404);
    }

    const title = typeof data.title === "string" ? data.title.trim() : "";
    const description = typeof data.description === "string" ? data.description.trim() : "";
    if (!title || !description) {
      return createErrorResponse(ErrorCodes.VALIDATION_ERROR, "Tittel og beskrivelse må fylles ut", 400);
    }

    const severity = clampInspectionFindingSeverity(
      typeof data.severity === "number" ? data.severity : Number(data.severity),
    );
    const location = typeof data.location === "string" ? data.location.trim() : "";
    const reportAsIncident = shouldReportInspectionFindingAsIncident({
      reportAsIncident: data.reportAsIncident,
      severity,
    });

    const finding = await prisma.inspectionFinding.create({
      data: {
        inspectionId: inspection.id,
        title,
        description,
        severity,
        location: location || null,
        imageKeys: data.imageKeys ? JSON.stringify(data.imageKeys) : null,
        status: "OPEN",
        responsibleId: typeof data.responsibleId === "string" && data.responsibleId ? data.responsibleId : null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
      },
    });

    let linkedIncidentId: string | null = null;
    if (reportAsIncident) {
      const incident = await createIncidentFromInspectionFinding({
        inspection,
        finding: {
          id: finding.id,
          title: finding.title,
          description: finding.description,
          severity:
            typeof data.severity === "number" || typeof data.severity === "string"
              ? severity
              : null,
          location: finding.location,
        },
        reporterId: session.user.id,
      });
      linkedIncidentId = incident.id;
    }

    return createSuccessResponse(
      { finding: { ...finding, linkedIncidentId } },
      "Funn registrert",
      201,
    );
  } catch (error) {
    console.error("[Inspection Finding POST] Error:", error);
    return createErrorResponse(ErrorCodes.INTERNAL_ERROR, "Kunne ikke registrere funn", 500);
  }
}
