import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createErrorResponse, createSuccessResponse, ErrorCodes } from "@/lib/validations/api";
import { getAuthContext } from "@/lib/server-authorization";
import { createIncidentFromInspectionFinding } from "@/lib/inspection-finding-incident.server";

/**
 * POST /api/inspections/findings/[id]/incident
 * IK-HMS § 5: et funn kan senere meldes som avvik når det viser seg mer alvorlig.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return createErrorResponse(ErrorCodes.UNAUTHORIZED, "Ikke autentisert", 401);
    }

    const auth = await getAuthContext();
    const sessionTenantId = session.user.tenantId ?? auth?.tenantId;
    if (!sessionTenantId) {
      return createErrorResponse(ErrorCodes.FORBIDDEN, "Ingen tenant tilgang", 403);
    }
    if (!auth || auth.tenantId !== sessionTenantId || !auth.permissions.canCreateIncidents) {
      return createErrorResponse(ErrorCodes.FORBIDDEN, "Du kan ikke melde avvik", 403);
    }

    const { id } = await params;
    const finding = await prisma.inspectionFinding.findFirst({
      where: {
        id,
        inspection: { tenantId: sessionTenantId },
      },
      include: {
        inspection: {
          select: {
            id: true,
            tenantId: true,
            title: true,
            location: true,
            projectId: true,
          },
        },
      },
    });
    if (!finding) {
      return createErrorResponse(ErrorCodes.NOT_FOUND, "Funn ikke funnet", 404);
    }
    if (finding.linkedIncidentId) {
      return createErrorResponse(ErrorCodes.CONFLICT, "Funnet er allerede meldt som avvik", 409);
    }

    const incident = await createIncidentFromInspectionFinding({
      inspection: finding.inspection,
      finding: {
        id: finding.id,
        title: finding.title,
        description: finding.description,
        severity: finding.severity,
        location: finding.location,
      },
      reporterId: session.user.id,
    });

    return createSuccessResponse(
      { findingId: finding.id, incident },
      "Funnet er meldt som avvik",
      201,
    );
  } catch (error) {
    console.error("[Inspection Finding Incident POST] Error:", error);
    return createErrorResponse(ErrorCodes.INTERNAL_ERROR, "Kunne ikke melde funnet som avvik", 500);
  }
}
