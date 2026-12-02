import { NextRequest, NextResponse } from "next/server";
import { ChemicalStatus } from "@prisma/client";

import { prisma } from "@/lib/db";
import { getRequiredTenantContext } from "@/lib/tenant-context";
import { readChemicalIdentity } from "@/lib/chemical-product-identity";

const managerRoles = new Set(["ADMIN", "LEDER", "HMS", "HMS_KOORDINATOR"]);
const allowedStatuses = new Set<ChemicalStatus>(["ACTIVE", "PHASED_OUT", "ARCHIVED"]);
const parseStatus = (value: string | null): ChemicalStatus | null => {
  if (!value) {
    return null;
  }
  if (!allowedStatuses.has(value as ChemicalStatus)) {
    return null;
  }
  return value as ChemicalStatus;
};


const normalizeJsonArrayField = (value: unknown): string | null => {
  if (Array.isArray(value)) {
    const normalized = value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
    return JSON.stringify(normalized);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        const normalized = parsed
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean);
        return JSON.stringify(normalized);
      }
    } catch {
      return JSON.stringify([trimmed]);
    }
  }

  return null;
};

const hasManagerRole = async (userId: string, tenantId: string): Promise<boolean> => {
  const membership = await prisma.userTenant.findUnique({
    where: {
      userId_tenantId: {
        userId,
        tenantId,
      },
    },
    select: {
      role: true,
    },
  });

  return membership ? managerRoles.has(membership.role) : false;
};

/**
 * GET /api/chemicals/[id]
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const tenantContext = await getRequiredTenantContext();
    const { id } = await params;

    const chemical = await prisma.chemical.findFirst({
      where: {
        id,
        tenantId: tenantContext.tenantId,
      },
    });

    if (!chemical) {
      return NextResponse.json({ error: "Stoff ikke funnet" }, { status: 404 });
    }

    return NextResponse.json({ chemical }, { status: 200 });
  } catch (error) {
    console.error("[Chemicals ID GET] Error:", error);
    return NextResponse.json({ error: "Kunne ikke hente stoff" }, { status: 500 });
  }
}

/**
 * PATCH /api/chemicals/[id]
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const tenantContext = await getRequiredTenantContext();
    const canManage = await hasManagerRole(tenantContext.userId, tenantContext.tenantId);

    if (!canManage) {
      return NextResponse.json({ error: "Ingen tilgang til å oppdatere stoff" }, { status: 403 });
    }

    const { id } = await params;
    const existingChemical = await prisma.chemical.findFirst({
      where: {
        id,
        tenantId: tenantContext.tenantId,
      },
      select: {
        id: true,
      },
    });

    if (!existingChemical) {
      return NextResponse.json({ error: "Stoff ikke funnet" }, { status: 404 });
    }

    const payload = (await request.json()) as Record<string, unknown>;
    const productName = typeof payload.productName === "string" ? payload.productName.trim() : "";

    if (!productName) {
      return NextResponse.json({ error: "productName er obligatorisk" }, { status: 400 });
    }

    let identity;
    try {
      identity = readChemicalIdentity(payload);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Ugyldig produktidentitet" },
        { status: 400 },
      );
    }

    const statusValue =
      typeof payload.status === "string" ? parseStatus(payload.status) ?? "ACTIVE" : "ACTIVE";

    const chemical = await prisma.chemical.update({
      where: {
        id: existingChemical.id,
      },
      data: {
        productName,
        supplier: typeof payload.supplier === "string" ? payload.supplier.trim() || null : null,
        casNumber: typeof payload.casNumber === "string" ? payload.casNumber.trim() || null : null,
        gtin: identity.gtin,
        supplierProductCode: identity.supplierProductCode,
        hazardClass: typeof payload.hazardClass === "string" ? payload.hazardClass.trim() || null : null,
        hazardStatements:
          typeof payload.hazardStatements === "string" ? payload.hazardStatements.trim() || null : null,
        precautionaryStatements:
          typeof payload.precautionaryStatements === "string"
            ? payload.precautionaryStatements.trim() || null
            : null,
        warningPictograms: normalizeJsonArrayField(payload.warningPictograms),
        requiredPPE: normalizeJsonArrayField(payload.requiredPPE),
        containsIsocyanates: payload.containsIsocyanates === true,
        isCMR: payload.isCMR === true,
        isSVHC: payload.isSVHC === true,
        sdsKey: typeof payload.sdsKey === "string" ? payload.sdsKey.trim() || null : null,
        sdsVersion: typeof payload.sdsVersion === "string" ? payload.sdsVersion.trim() || null : null,
        sdsDate: typeof payload.sdsDate === "string" && payload.sdsDate ? new Date(payload.sdsDate) : null,
        nextReviewDate:
          typeof payload.nextReviewDate === "string" && payload.nextReviewDate
            ? new Date(payload.nextReviewDate)
            : null,
        location: typeof payload.location === "string" ? payload.location.trim() || null : null,
        quantity:
          typeof payload.quantity === "number"
            ? payload.quantity
            : typeof payload.quantity === "string" && payload.quantity.trim()
              ? Number(payload.quantity)
              : null,
        unit: typeof payload.unit === "string" ? payload.unit.trim() || null : null,
        status: statusValue,
        notes: typeof payload.notes === "string" ? payload.notes.trim() || null : null,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({ chemical }, { status: 200 });
  } catch (error) {
    console.error("[Chemicals ID PATCH] Error:", error);
    return NextResponse.json({ error: "Kunne ikke oppdatere stoff" }, { status: 500 });
  }
}
