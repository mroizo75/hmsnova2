import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Role } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPermissions } from "@/lib/permissions";
import { generateBrandedPdf } from "@/lib/pdf-brand";
import {
  buildRiskAssessmentPdfConfig,
  exportFileBaseName,
  generateRiskAssessmentExcel,
  type RiskAssessmentExportInput,
} from "@/features/risks/lib/risk-assessment-export";

function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7E]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.tenantId || !session.user.role) {
      return NextResponse.json({ code: "UNAUTHORIZED", message: "Ikke autentisert" }, { status: 401 });
    }

    const permissions = getPermissions(session.user.role as Role, session.user.extraRoles);
    if (!permissions.canReadRisks) {
      return NextResponse.json({ code: "FORBIDDEN", message: "Ingen tilgang" }, { status: 403 });
    }

    const { id } = await context.params;
    const format = new URL(request.url).searchParams.get("format");
    if (format !== "pdf" && format !== "xlsx") {
      return NextResponse.json(
        { code: "INVALID_FORMAT", message: "Velg PDF eller Excel" },
        { status: 400 },
      );
    }

    const assessment = await prisma.riskAssessment.findFirst({
      where: { id, tenantId: session.user.tenantId },
      include: {
        project: { select: { name: true } },
        tenant: { select: { name: true, orgNumber: true, address: true, logoUrl: true } },
        risks: {
          orderBy: [{ score: "desc" }, { assessmentDate: "desc" }, { createdAt: "asc" }],
          include: {
            owner: { select: { name: true, email: true } },
            measures: {
              orderBy: { dueAt: "asc" },
              include: { responsible: { select: { name: true, email: true } } },
            },
          },
        },
      },
    });

    if (!assessment) {
      return NextResponse.json({ code: "NOT_FOUND", message: "Risikovurdering ikke funnet" }, { status: 404 });
    }

    const userIds = [assessment.approvedById, assessment.reviewedById].filter(
      (value): value is string => Boolean(value),
    );
    const users = userIds.length
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const userName = (userId: string | null) => {
      if (!userId) return null;
      const user = users.find((item) => item.id === userId);
      return user?.name?.trim() || user?.email || null;
    };

    const input: RiskAssessmentExportInput = {
      title: assessment.title,
      assessmentYear: assessment.assessmentYear,
      participants: assessment.participants,
      projectName: assessment.project?.name ?? null,
      approvedByName: userName(assessment.approvedById),
      approvedAt: assessment.approvedAt,
      reviewedByName: userName(assessment.reviewedById),
      reviewedAt: assessment.reviewedAt,
      risks: assessment.risks.map((risk) => ({
        title: risk.title,
        category: risk.category,
        area: risk.area,
        location: risk.location,
        context: risk.context,
        description: risk.description,
        riskStatement: risk.riskStatement,
        existingControls: risk.existingControls,
        likelihood: risk.likelihood,
        consequence: risk.consequence,
        residualLikelihood: risk.residualLikelihood,
        residualConsequence: risk.residualConsequence,
        status: risk.status,
        assessmentDate: risk.assessmentDate,
        nextReviewDate: risk.nextReviewDate,
        ownerName: risk.owner.name?.trim() || risk.owner.email,
        measures: risk.measures.map((measure) => ({
          title: measure.title,
          description: measure.description,
          dueAt: measure.dueAt,
          status: measure.status,
          responsibleName: measure.responsible.name?.trim() || measure.responsible.email,
        })),
      })),
    };

    const baseName = exportFileBaseName(assessment.title, assessment.assessmentYear);

    if (format === "xlsx") {
      const buffer = await generateRiskAssessmentExcel(input, assessment.tenant.name);
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": contentDisposition(`${baseName}.xlsx`),
        },
      });
    }

    const pdf = await generateBrandedPdf(
      buildRiskAssessmentPdfConfig(
        input,
        assessment.tenant,
        session.user.name ?? session.user.email ?? undefined,
      ),
    );
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": contentDisposition(`${baseName}.pdf`),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke lage filen";
    return NextResponse.json({ code: "EXPORT_FAILED", message }, { status: 500 });
  }
}
