import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createErrorResponse, createSuccessResponse, ErrorCodes } from "@/lib/validations/api";
import {
  findingCloseRequiresResolutionNotes,
  isClosedInspectionFindingStatus,
  isInspectionFindingStatus,
} from "@/lib/inspection-finding-follow-up";

/**
 * PATCH /api/inspections/findings/[id]
 */
export async function PATCH(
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
    const { id } = await params;
    const data = await request.json();
    const existing = await prisma.inspectionFinding.findFirst({
      where: {
        id,
        inspection: { tenantId: sessionTenantId },
      },
      select: {
        id: true,
        status: true,
        linkedIncidentId: true,
        resolutionNotes: true,
      },
    });
    if (!existing) {
      return createErrorResponse(ErrorCodes.NOT_FOUND, "Funn ikke funnet", 404);
    }

    if (data.status !== undefined && !isInspectionFindingStatus(data.status)) {
      return createErrorResponse(ErrorCodes.VALIDATION_ERROR, "Ugyldig status for funn", 400);
    }

    const nextStatus = typeof data.status === "string" ? data.status : existing.status;
    const nextNotes =
      data.resolutionNotes !== undefined
        ? typeof data.resolutionNotes === "string"
          ? data.resolutionNotes
          : ""
        : existing.resolutionNotes;

    if (
      findingCloseRequiresResolutionNotes({
        status: nextStatus,
        linkedIncidentId: existing.linkedIncidentId,
        resolutionNotes: nextNotes,
      })
    ) {
      return createErrorResponse(
        ErrorCodes.VALIDATION_ERROR,
        "Beskriv hvordan funnet er utbedret før det lukkes",
        400,
      );
    }

    const finding = await prisma.inspectionFinding.update({
      where: { id: existing.id },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.description && { description: data.description }),
        ...(data.severity && { severity: data.severity }),
        ...(data.location !== undefined && { location: data.location }),
        ...(data.imageKeys !== undefined && {
          imageKeys: data.imageKeys ? JSON.stringify(data.imageKeys) : null,
        }),
        ...(data.status && { status: data.status }),
        ...(data.responsibleId !== undefined && { responsibleId: data.responsibleId }),
        ...(data.dueDate !== undefined && {
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
        }),
        ...(data.resolutionNotes !== undefined && { resolutionNotes: data.resolutionNotes }),
        ...(isClosedInspectionFindingStatus(nextStatus) && { resolvedAt: new Date() }),
        ...(!isClosedInspectionFindingStatus(nextStatus) &&
          data.status && { resolvedAt: null }),
      },
    });

    return createSuccessResponse({ finding }, "Funn oppdatert");
  } catch (error) {
    console.error("[Inspection Finding PATCH] Error:", error);
    return createErrorResponse(ErrorCodes.INTERNAL_ERROR, "Kunne ikke oppdatere funn", 500);
  }
}

/**
 * DELETE /api/inspections/findings/[id]
 */
export async function DELETE(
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
    const { id } = await params;
    const existing = await prisma.inspectionFinding.findFirst({
      where: {
        id,
        inspection: { tenantId: sessionTenantId },
      },
      select: { id: true },
    });
    if (!existing) {
      return createErrorResponse(ErrorCodes.NOT_FOUND, "Funn ikke funnet", 404);
    }

    await prisma.inspectionFinding.delete({
      where: { id: existing.id },
    });

    return createSuccessResponse(undefined, "Funn slettet");
  } catch (error) {
    console.error("[Inspection Finding DELETE] Error:", error);
    return createErrorResponse(ErrorCodes.INTERNAL_ERROR, "Kunne ikke slette funn", 500);
  }
}
