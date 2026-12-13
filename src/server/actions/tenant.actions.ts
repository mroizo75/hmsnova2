"use server";

import { z, ZodError } from "zod";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { sendEmail } from "@/lib/email";
import { deleteTenantFiles } from "@/lib/storage";
import { getBindingPrice, standardSoftwareSubscription } from "@/lib/subscription";
import { provisionIndustryPackage } from "@/server/actions/industry-provision.actions";
import { ensureTenantHandbook } from "@/server/actions/hms-handbok.actions";
import {
  getIndustryPackage,
  getIndustryLabel,
  isAdminOnlyIndustry,
  isAssignableIndustry,
  normalizeIndustryValue,
} from "@/lib/industry-packages";
import { isMocDefaultIndustry } from "@/lib/moc-industry";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateRiskAnalysis, invalidateAiEnabledCache } from "@/lib/ai";
import { mapAiSeverityToValues, mapAiCategoryToRiskCategory, normalizeAiMeasures } from "@/lib/risk-ai-mapping";
import { brregClient } from "@/lib/brreg";
import { getSubIndustryFromNace } from "@/lib/nace-mapping";
import { copyTenantSetup, nextAvailableSlug, slugFromTenantName } from "@/lib/duplicate-tenant";
import { AuditLog } from "@/lib/audit-log";
import {
  AI_RISK_MEASURE_STATUS,
  RISK_ASSESSMENT_MEASURE_FREQUENCY,
  riskAssessmentMeasureDueAt,
  riskUnderWork,
} from "@/features/measures/schemas/measure.schema";

// Valideringsskjemaer
const updateTenantSchema = z.object({
  tenantId: z.string(),
  name: z.string().min(2, "Navn må være minst 2 tegn"),
  slug: z.string().min(2, "Slug må være minst 2 tegn").regex(/^[a-z0-9-]+$/, "Slug kan kun inneholde små bokstaver, tall og bindestrek"),
  orgNumber: z.string().optional(),
  address: z.string().optional(),
  postalCode: z.string().optional(),
  city: z.string().optional(),
  contactPerson: z.string().optional(),
  contactEmail: z.string().email("Ugyldig e-postadresse").optional(),
  contactPhone: z.string().optional(),
  employeeCount: z.number().int().positive("Antall ansatte må være positivt").optional(),
  industry: z
    .string()
    .optional()
    .refine((value) => !value || isAssignableIndustry(value), "Ugyldig bransje"),
  notes: z.string().optional(),
  hmsAnnualPlanEnabled: z.boolean().optional(),
  managementReviewFrequencyMonths: z
    .number()
    .int()
    .min(1, "Frekvens må være minst 1 måned")
    .max(24, "Frekvens kan ikke være mer enn 24 måneder")
    .optional(),
});

const updateAdminEmailSchema = z.object({
  tenantId: z.string(),
  oldEmail: z.string().email(),
  newEmail: z.string().email("Ugyldig e-postadresse"),
});

const resendActivationSchema = z.object({
  tenantId: z.string(),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(8, "Passord må være minst 8 tegn"),
});

const createTenantSchema = z.object({
  name: z.string().min(2, "Bedriftsnavn må være minst 2 tegn"),
  orgNumber: z.string().optional(),
  contactPerson: z.string().min(2, "Kontaktperson er påkrevd"),
  contactEmail: z.string().email("Ugyldig e-postadresse"),
  contactPhone: z.string().optional(),
  address: z.string().optional(),
  postalCode: z.string().optional(),
  city: z.string().optional(),
  employeeCount: z.number().int().positive("Antall ansatte må være positivt"),
  industry: z
    .string()
    .optional()
    .refine((value) => !value || isAssignableIndustry(value), "Ugyldig bransje"),
  notes: z.string().optional(),
  pricingTier: z.enum(["MICRO", "SMALL", "MEDIUM", "LARGE"]),
  salesRep: z.string().optional(),
  createInFiken: z.boolean().optional(),
  // Fremtidig: her kan vi senere åpne for å spesifisere HMS-oppsett ved opprettelse
});

const createTenantActivitySchema = z.object({
  tenantId: z.string(),
  type: z.enum(["CONTACT", "FOLLOW_UP", "OFFER_SENT", "MEETING", "OTHER"]),
  channel: z.enum(["PHONE", "EMAIL", "MEETING", "OTHER"]),
  note: z.string().min(2, "Notat må være minst 2 tegn"),
});

const createTenantOfferSchema = z.object({
  tenantId: z.string(),
  setupPrice: z.number().int().min(0).optional(),
  notes: z.string().optional(),
});

async function requirePrivilegedUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      isSuperAdmin: true,
      isSupport: true,
    },
  });

  if (!user || (!user.isSuperAdmin && !user.isSupport)) {
    return null;
  }

  return user;
}

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, isSuperAdmin: true },
  });

  if (!user?.isSuperAdmin) return null;
  return user;
}

export async function getTenantIndustryPackageStatus(tenantId: string) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        industry: true,
        simpleMenuItems: true,
      },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    const industryPackage = getIndustryPackage(tenant.industry);
    if (!industryPackage) {
      return {
        success: true,
        data: {
          hasPackage: false,
          industry: tenant.industry || null,
          industryLabel: tenant.industry ? getIndustryLabel(tenant.industry) : null,
        },
      };
    }

    const expectedRiskTitles = industryPackage.risks.map((item) => item.title);
    const expectedSjaTemplates = industryPackage.sjaTemplates.map((item) => item.name);
    const expectedInspectionTemplates = industryPackage.inspectionTemplates.map((item) => item.name);
    const expectedCourseKeys = industryPackage.courseTemplates.map((item) => item.courseKey);

    const [riskMatches, sjaMatches, inspectionMatches, courseMatches, allLegalReferences] =
      await Promise.all([
        prisma.risk.findMany({
          where: {
            tenantId,
            title: { in: expectedRiskTitles },
          },
          select: { title: true },
        }),
        prisma.sjaTemplate.findMany({
          where: {
            tenantId,
            isActive: true,
            name: { in: expectedSjaTemplates },
          },
          select: { name: true },
        }),
        prisma.inspectionTemplate.findMany({
          where: {
            tenantId,
            name: { in: expectedInspectionTemplates },
          },
          select: { name: true },
        }),
        prisma.courseTemplate.findMany({
          where: {
            tenantId,
            courseKey: { in: expectedCourseKeys },
            isActive: true,
          },
          select: { courseKey: true },
        }),
        prisma.legalReference.findMany({
          orderBy: { sortOrder: "asc" },
        }),
      ]);

    const legalReferencesForIndustry = allLegalReferences.filter((reference) => {
      const industries = Array.isArray(reference.industries)
        ? (reference.industries as string[])
        : [];
      const normalized = industries.map((item) => item.toLowerCase());
      return normalized.includes(industryPackage.industry) || normalized.includes("all");
    });

    const expectedLegalReferenceKeys = industryPackage.legalReferences.map(
      (reference) => `${reference.title}::${reference.paragraphRef}`
    );
    const existingLegalReferenceKeys = new Set(
      legalReferencesForIndustry.map((reference) => `${reference.title}::${reference.paragraphRef || ""}`)
    );

    const existingRiskTitles = new Set(riskMatches.map((item) => item.title));
    const existingSjaTemplateNames = new Set(sjaMatches.map((item) => item.name));
    const existingInspectionTemplateNames = new Set(inspectionMatches.map((item) => item.name));
    const existingCourseKeys = new Set(courseMatches.map((item) => item.courseKey));
    const selectedSimpleMenuItems = Array.isArray(tenant.simpleMenuItems)
      ? (tenant.simpleMenuItems as string[])
      : [];

    const missingRiskTitles = expectedRiskTitles.filter((item) => !existingRiskTitles.has(item));
    const missingSjaTemplates = expectedSjaTemplates.filter((item) => !existingSjaTemplateNames.has(item));
    const missingInspectionTemplates = expectedInspectionTemplates.filter(
      (item) => !existingInspectionTemplateNames.has(item)
    );
    const missingCourseKeys = expectedCourseKeys.filter((item) => !existingCourseKeys.has(item));
    const missingLegalReferences = expectedLegalReferenceKeys.filter(
      (key) => !existingLegalReferenceKeys.has(key)
    );
    const missingSimpleMenuItems = industryPackage.simpleMenuHrefs.filter(
      (href) => !selectedSimpleMenuItems.includes(href)
    );

    return {
      success: true,
      data: {
        hasPackage: true,
        industry: industryPackage.industry,
        industryLabel: industryPackage.displayName,
        sections: {
          risks: {
            expected: expectedRiskTitles.length,
            existing: expectedRiskTitles.length - missingRiskTitles.length,
            missing: missingRiskTitles,
          },
          sjaTemplates: {
            expected: expectedSjaTemplates.length,
            existing: expectedSjaTemplates.length - missingSjaTemplates.length,
            missing: missingSjaTemplates,
          },
          inspectionTemplates: {
            expected: expectedInspectionTemplates.length,
            existing: expectedInspectionTemplates.length - missingInspectionTemplates.length,
            missing: missingInspectionTemplates,
          },
          courses: {
            expected: expectedCourseKeys.length,
            existing: expectedCourseKeys.length - missingCourseKeys.length,
            missing: missingCourseKeys,
          },
          legalReferences: {
            expected: expectedLegalReferenceKeys.length,
            existing: expectedLegalReferenceKeys.length - missingLegalReferences.length,
            missing: missingLegalReferences,
          },
          simpleMenu: {
            expected: industryPackage.simpleMenuHrefs.length,
            existing: industryPackage.simpleMenuHrefs.length - missingSimpleMenuItems.length,
            missing: missingSimpleMenuItems,
          },
        },
      },
    };
  } catch (error: any) {
    console.error("Get tenant industry package status error:", error);
    return { success: false, error: error.message || "Kunne ikke hente status for bransjepakke" };
  }
}

export async function reprovisionTenantIndustryPackage(tenantId: string) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const result = await provisionIndustryPackage(tenantId);
    if (!result.success) {
      return { success: false, error: result.error || "Kunne ikke reprovisjonere bransjepakke" };
    }

    revalidatePath(`/admin/tenants/${tenantId}`);
    revalidatePath("/admin/tenants");
    return { success: true };
  } catch (error: any) {
    console.error("Reprovision tenant industry package error:", error);
    return { success: false, error: error.message || "Kunne ikke reprovisjonere bransjepakke" };
  }
}

export async function generateAiRiskSuggestionsForTenant(tenantId: string) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        industry: true,
        employeeCount: true,
      },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    const industryLabel = tenant.industry?.trim()
      ? getIndustryLabel(tenant.industry)
      : "Annet";

    const ownerCandidate = await prisma.userTenant.findFirst({
      where: {
        tenantId,
        role: { in: ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"] },
      },
      orderBy: { createdAt: "asc" },
      select: { userId: true },
    });

    if (!ownerCandidate) {
      return { success: false, error: "Fant ingen ansvarlig bruker for nye risikoforslag" };
    }

    const [existingRisks, existingIncidents] = await Promise.all([
      prisma.risk.findMany({
        where: { tenantId },
        select: { title: true },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.incident.findMany({
        where: { tenantId },
        select: { title: true },
        orderBy: { occurredAt: "desc" },
        take: 50,
      }),
    ]);

    const analysis = await generateRiskAnalysis(
      industryLabel,
      tenant.employeeCount || 1,
      existingRisks.map((risk) => risk.title),
      existingIncidents.map((incident) => incident.title),
      {
        cacheScope: `tenant:${tenantId}:riskSuggestions`,
        rateLimitScope: `tenant:${tenantId}`,
        budgetScope: `tenant:${tenantId}`,
        tenantId,
      }
    );

    if (!analysis.suggestedRisks.length) {
      return {
        success: true,
        data: { created: 0, skipped: 0, message: "AI returnerte ingen nye forslag" },
      };
    }

    const currentYear = new Date().getFullYear();
    const assessmentTitle = `Risikovurdering ${currentYear}`;
    let createdCount = 0;
    let skippedCount = 0;

    await prisma.$transaction(async (tx) => {
      let assessment = await tx.riskAssessment.findFirst({
        where: {
          tenantId,
          title: assessmentTitle,
          assessmentYear: currentYear,
        },
        select: { id: true },
      });

      if (!assessment) {
        assessment = await tx.riskAssessment.create({
          data: {
            tenantId,
            title: assessmentTitle,
            assessmentYear: currentYear,
          },
          select: { id: true },
        });
      }

      for (const suggestion of analysis.suggestedRisks) {
        const suggestionTitle = suggestion.risk.trim();
        if (!suggestionTitle) {
          skippedCount += 1;
          continue;
        }

        const existingRisk = await tx.risk.findFirst({
          where: {
            tenantId,
            title: suggestionTitle,
          },
          select: { id: true },
        });

        if (existingRisk) {
          skippedCount += 1;
          continue;
        }

        const severityValues = mapAiSeverityToValues(suggestion.severity);
        const suggestedMeasures = normalizeAiMeasures(suggestion.suggestedMeasures);
        const followUp = riskUnderWork();
        const createdRisk = await tx.risk.create({
          data: {
            tenantId,
            riskAssessmentId: assessment.id,
            title: suggestionTitle,
            context: suggestion.description?.trim() || `AI-forslag for ${industryLabel}: ${suggestionTitle}`,
            likelihood: severityValues.likelihood,
            consequence: severityValues.consequence,
            score: severityValues.likelihood * severityValues.consequence,
            ownerId: ownerCandidate.userId,
            category: mapAiCategoryToRiskCategory(suggestion.category || ""),
            description: suggestion.description?.trim() || null,
            existingControls:
              suggestion.existingControls?.trim() ||
              "Vurder tiltak via SJA, vernerunde og opplæringsplan.",
            riskStatement: suggestion.riskStatement?.trim() || suggestionTitle,
            status: followUp.status,
            assessmentDate: followUp.assessmentDate,
            nextReviewDate: followUp.nextReviewDate,
            controlFrequency: followUp.controlFrequency,
          },
        });

        if (suggestedMeasures.length > 0) {
          const dueAt = riskAssessmentMeasureDueAt();
          await tx.measure.createMany({
            data: suggestedMeasures.map((measureTitle) => ({
              tenantId,
              riskId: createdRisk.id,
              title: measureTitle,
              description: "AI-foreslått tiltak. Bekreft ansvarlig, frist og effekt ved oppfølging.",
              dueAt,
              responsibleId: ownerCandidate.userId,
              category: "MITIGATION",
              followUpFrequency: RISK_ASSESSMENT_MEASURE_FREQUENCY,
              status: AI_RISK_MEASURE_STATUS,
            })),
          });
        }

        createdCount += 1;
      }
    });

    revalidatePath(`/admin/tenants/${tenantId}`);
    revalidatePath("/dashboard/risks");

    return {
      success: true,
      data: {
        created: createdCount,
        skipped: skippedCount,
      },
    };
  } catch (error: any) {
    console.error("Generate AI risk suggestions error:", error);
    return {
      success: false,
      error: error.message || "Kunne ikke generere AI-risikoforslag",
    };
  }
}

const applyAiSuggestionsSchema = z.object({
  tenantId: z.string().cuid(),
  assessmentTitle: z.string().trim().min(2).max(200).optional(),
  suggestions: z
    .array(
      z.object({
        title: z.string().min(2),
        severity: z.string().min(1),
        category: z.string().min(1),
        description: z.string().max(2000).optional(),
        riskStatement: z.string().max(500).optional(),
        existingControls: z.string().max(2000).optional(),
        suggestedMeasures: z.array(z.string().min(1).max(500)).max(5).optional(),
      })
    )
    .min(1),
});

export async function previewAiRiskSuggestionsForTenant(tenantId: string) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        industry: true,
        employeeCount: true,
      },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    const industryLabel = tenant.industry?.trim()
      ? getIndustryLabel(tenant.industry)
      : "Annet";

    const [existingRisks, existingIncidents] = await Promise.all([
      prisma.risk.findMany({
        where: { tenantId },
        select: { title: true },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.incident.findMany({
        where: { tenantId },
        select: { title: true },
        orderBy: { occurredAt: "desc" },
        take: 100,
      }),
    ]);

    const analysis = await generateRiskAnalysis(
      industryLabel,
      tenant.employeeCount || 1,
      existingRisks.map((risk) => risk.title),
      existingIncidents.map((incident) => incident.title),
      {
        cacheScope: `tenant:${tenantId}:riskSuggestions`,
        rateLimitScope: `tenant:${tenantId}`,
        budgetScope: `tenant:${tenantId}`,
        tenantId,
      }
    );

    const existingRiskTitles = new Set(
      existingRisks.map((risk) => risk.title.trim().toLowerCase())
    );

    const suggestions = analysis.suggestedRisks
      .map((suggestion) => {
        const title = suggestion.risk.trim();
        const severity = suggestion.severity.trim().toUpperCase();
        const category = suggestion.category.trim();
        const rationale = (suggestion.rationale || "").trim();
        return {
          title,
          severity,
          category,
          rationale,
          description: (suggestion.description || "").trim(),
          riskStatement: (suggestion.riskStatement || "").trim(),
          existingControls: (suggestion.existingControls || "").trim(),
          suggestedMeasures: normalizeAiMeasures(suggestion.suggestedMeasures),
          isDuplicate: existingRiskTitles.has(title.toLowerCase()),
        };
      })
      .filter((suggestion) => suggestion.title.length > 0);

    return {
      success: true,
      data: {
        suggestions,
      },
    };
  } catch (error: any) {
    console.error("Preview AI risk suggestions error:", error);
    return {
      success: false,
      error: error.message || "Kunne ikke forhåndsvise AI-risikoforslag",
    };
  }
}

export async function applyAiRiskSuggestionsForTenant(input: {
  tenantId: string;
  assessmentTitle?: string;
  suggestions: Array<{
    title: string;
    severity: string;
    category: string;
    description?: string;
    riskStatement?: string;
    existingControls?: string;
    suggestedMeasures?: string[];
  }>;
}) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const validated = applyAiSuggestionsSchema.parse(input);

    const tenant = await prisma.tenant.findUnique({
      where: { id: validated.tenantId },
      select: {
        id: true,
        industry: true,
      },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    const industryLabel = tenant.industry?.trim()
      ? getIndustryLabel(tenant.industry)
      : "Annet";

    const ownerCandidate = await prisma.userTenant.findFirst({
      where: {
        tenantId: validated.tenantId,
        role: { in: ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"] },
      },
      orderBy: { createdAt: "asc" },
      select: { userId: true },
    });

    if (!ownerCandidate) {
      return { success: false, error: "Fant ingen ansvarlig bruker for nye risikoforslag" };
    }

    const currentYear = new Date().getFullYear();
    const assessmentTitle =
      validated.assessmentTitle?.trim() || `Risikovurdering ${currentYear}`;
    let createdCount = 0;
    let skippedCount = 0;

    await prisma.$transaction(async (tx) => {
      let assessment = await tx.riskAssessment.findFirst({
        where: {
          tenantId: validated.tenantId,
          title: assessmentTitle,
          assessmentYear: currentYear,
        },
        select: { id: true },
      });

      if (!assessment) {
        assessment = await tx.riskAssessment.create({
          data: {
            tenantId: validated.tenantId,
            title: assessmentTitle,
            assessmentYear: currentYear,
          },
          select: { id: true },
        });
      }

      for (const suggestion of validated.suggestions) {
        const suggestionTitle = suggestion.title.trim();
        if (!suggestionTitle) {
          skippedCount += 1;
          continue;
        }

        const existingRisk = await tx.risk.findFirst({
          where: {
            tenantId: validated.tenantId,
            title: suggestionTitle,
          },
          select: { id: true },
        });

        if (existingRisk) {
          skippedCount += 1;
          continue;
        }

        const severityValues = mapAiSeverityToValues(suggestion.severity);
        const suggestedMeasures = normalizeAiMeasures(suggestion.suggestedMeasures);
        const followUp = riskUnderWork();
        const createdRisk = await tx.risk.create({
          data: {
            tenantId: validated.tenantId,
            riskAssessmentId: assessment.id,
            title: suggestionTitle,
            context: suggestion.description?.trim() || `AI-forslag for ${industryLabel}: ${suggestionTitle}`,
            likelihood: severityValues.likelihood,
            consequence: severityValues.consequence,
            score: severityValues.likelihood * severityValues.consequence,
            ownerId: ownerCandidate.userId,
            category: mapAiCategoryToRiskCategory(suggestion.category || ""),
            description: suggestion.description?.trim() || null,
            existingControls:
              suggestion.existingControls?.trim() ||
              "Vurder tiltak via SJA, vernerunde og opplæringsplan.",
            riskStatement: suggestion.riskStatement?.trim() || suggestionTitle,
            status: followUp.status,
            assessmentDate: followUp.assessmentDate,
            nextReviewDate: followUp.nextReviewDate,
            controlFrequency: followUp.controlFrequency,
          },
        });

        if (suggestedMeasures.length > 0) {
          const dueAt = riskAssessmentMeasureDueAt();
          await tx.measure.createMany({
            data: suggestedMeasures.map((measureTitle) => ({
              tenantId: validated.tenantId,
              riskId: createdRisk.id,
              title: measureTitle,
              description: "AI-foreslått tiltak. Bekreft ansvarlig, frist og effekt ved oppfølging.",
              dueAt,
              responsibleId: ownerCandidate.userId,
              category: "MITIGATION",
              followUpFrequency: RISK_ASSESSMENT_MEASURE_FREQUENCY,
              status: AI_RISK_MEASURE_STATUS,
            })),
          });
        }

        createdCount += 1;
      }
    });

    revalidatePath(`/admin/tenants/${validated.tenantId}`);
    revalidatePath("/dashboard/risks");

    return {
      success: true,
      data: {
        created: createdCount,
        skipped: skippedCount,
      },
    };
  } catch (error: any) {
    console.error("Apply AI risk suggestions error:", error);
    if (error instanceof ZodError) {
      return { success: false, error: error.issues[0]?.message || "Ugyldig input" };
    }
    return {
      success: false,
      error: error.message || "Kunne ikke lagre AI-risikoforslag",
    };
  }
}

/**
 * Hent detaljert tenant-informasjon
 */
export async function getTenantDetails(tenantId: string) {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: true,
        users: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                emailVerified: true,
                createdAt: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
        invoices: {
          orderBy: {
            createdAt: "desc",
          },
          take: 10,
        },
        offers: {
          orderBy: {
            createdAt: "desc",
          },
          take: 5,
        },
        activities: {
          orderBy: {
            createdAt: "desc",
          },
          take: 50,
        },
        corporateGroupMemberships: {
          where: { status: "ACTIVE" },
          take: 1,
          select: {
            group: {
              select: { id: true, name: true },
            },
          },
        },
        _count: {
          select: {
            users: true,
            documents: true,
            incidents: true,
            risks: true,
          },
        },
        managementReviews: {
          orderBy: {
            reviewDate: "desc",
          },
          take: 1,
        },
      },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    return { success: true, data: tenant };
  } catch (error) {
    console.error("Get tenant details error:", error);
    return { success: false, error: "Kunne ikke hente bedriftsinformasjon" };
  }
}

export async function createTenantOffer(input: z.infer<typeof createTenantOfferSchema>) {
  try {
    const validated = createTenantOfferSchema.parse(input);

    const tenant = await prisma.tenant.findUnique({
      where: { id: validated.tenantId },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    const binding = getBindingPrice("1year");
    const yearlyPrice = binding.yearlyPrice;
    const token = randomUUID();

    const offer = await prisma.tenantOffer.create({
      data: {
        tenantId: tenant.id,
        status: "SENT",
        token,
        yearlyPrice,
        bindingMonths: 12,
        noticeMonths: 3,
        setupPrice: validated.setupPrice,
        notes: validated.notes,
        sentAt: new Date(),
      },
    });

    const toEmail = tenant.invoiceEmail || tenant.contactEmail;

    if (toEmail && process.env.RESEND_API_KEY) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const offerUrl = `${appUrl}/tilbud/${offer.token}`;
      const companyName = tenant.name;

      await sendEmail({
        to: toEmail,
        subject: `Tilbud fra HMS Nova – ${companyName}`,
        html: `
          <h1>Tilbud på HMS Nova</h1>
          <p>Hei${tenant.contactPerson ? ` ${tenant.contactPerson}` : ""},</p>
          <p>Takk for interessen for HMS Nova. Vi har satt opp et tilbud basert på standard pris med 12 måneders bindingstid og 3 måneders oppsigelse.</p>
          <ul>
            <li>Årspris: <strong>${yearlyPrice.toLocaleString("nb-NO")} kr/år</strong></li>
            <li>Bindingstid: <strong>12 måneder</strong></li>
            <li>Oppsigelsestid: <strong>3 måneder etter endt binding</strong></li>
            ${
              validated.setupPrice != null
                ? `<li>Etablering / oppsett av HMS-håndbok: <strong>${validated.setupPrice.toLocaleString(
                    "nb-NO",
                  )} kr</strong></li>`
                : ""
            }
          </ul>
          <p>Du kan lese hele kontrakten og godkjenne den her:</p>
          <p><a href="${offerUrl}">${offerUrl}</a></p>
          <p>Ta gjerne kontakt hvis du har spørsmål.</p>
          <p>Hilsen<br/>HMS Nova</p>
        `,
      });
    }

    revalidatePath(`/admin/tenants/${tenant.id}`);

    return { success: true, data: offer };
  } catch (error) {
    console.error("Create tenant offer error:", error);
    if (error instanceof ZodError) {
      return { success: false, error: error.issues[0].message };
    }
    return { success: false, error: "Kunne ikke opprette tilbud" };
  }
}

export async function acceptTenantOffer(token: string) {
  try {
    const offer = await prisma.tenantOffer.findUnique({
      where: { token },
      include: {
        tenant: {
          include: {
            subscription: true,
          },
        },
      },
    });

    if (!offer || offer.status !== "SENT") {
      return { success: false, error: "Tilbudet er ikke lenger gyldig" };
    }

    const now = new Date();
    const periodEnd = new Date(now.getTime());
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);

    await prisma.$transaction(async (tx) => {
      await tx.tenantOffer.update({
        where: { id: offer.id },
        data: {
          status: "ACCEPTED",
          acceptedAt: now,
        },
      });

      if (offer.tenant.subscription) {
        await tx.subscription.update({
          where: { tenantId: offer.tenantId },
          data: {
            plan:
              offer.tenant.pricingTier === "MICRO"
                ? "STARTER"
                : offer.tenant.pricingTier === "SMALL"
                ? "PROFESSIONAL"
                : "ENTERPRISE",
            price: offer.yearlyPrice,
            billingInterval: "YEARLY",
            status: "ACTIVE",
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            cancelAtPeriodEnd: false,
          },
        });
      } else {
        await tx.subscription.create({
          data: {
            tenantId: offer.tenantId,
            plan:
              offer.tenant.pricingTier === "MICRO"
                ? "STARTER"
                : offer.tenant.pricingTier === "SMALL"
                ? "PROFESSIONAL"
                : "ENTERPRISE",
            price: offer.yearlyPrice,
            billingInterval: "YEARLY",
            status: "ACTIVE",
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
          },
        });
      }

      await tx.tenant.update({
        where: { id: offer.tenantId },
        data: {
          status: "ACTIVE",
          onboardingStatus: "COMPLETED",
          onboardingCompletedAt: now,
          trialEndsAt: null,
        },
      });

      await tx.tenantActivity.create({
        data: {
          tenantId: offer.tenantId,
          type: "OTHER",
          channel: "OTHER",
          note: "Kontrakt godkjent av kunden via tilbudslenke. Tenant aktivert.",
        },
      });
    });

    revalidatePath(`/admin/tenants/${offer.tenantId}`);

    return { success: true, data: { tenantId: offer.tenantId } };
  } catch (error) {
    console.error("Accept tenant offer error:", error);
    return { success: false, error: "Kunne ikke godkjenne tilbud" };
  }
}

export async function createTenantActivity(input: z.infer<typeof createTenantActivitySchema>) {
  try {
    const validated = createTenantActivitySchema.parse(input);

    const activity = await prisma.tenantActivity.create({
      data: {
        tenantId: validated.tenantId,
        type: validated.type,
        channel: validated.channel,
        note: validated.note,
      },
    });

    revalidatePath(`/admin/tenants/${validated.tenantId}`);

    return { success: true, data: activity };
  } catch (error) {
    console.error("Create tenant activity error:", error);
    if (error instanceof ZodError) {
      return { success: false, error: error.issues[0].message };
    }
    return { success: false, error: "Kunne ikke opprette aktivitet" };
  }
}

/**
 * Oppdater tenant-informasjon
 */
export async function updateTenant(input: z.infer<typeof updateTenantSchema>) {
  try {
    const superAdmin = await requireSuperAdmin();
    if (!superAdmin) return { success: false, error: "Kun superadmin har tilgang" };

    const validated = updateTenantSchema.parse(input);

    // Sjekk at slug er unik (unntatt for denne tenanten)
    const existingSlug = await prisma.tenant.findFirst({
      where: {
        slug: validated.slug,
        id: {
          not: validated.tenantId,
        },
      },
    });

    if (existingSlug) {
      return { success: false, error: "Denne slugen er allerede i bruk" };
    }

    const existingTenant = await prisma.tenant.findUnique({
      where: { id: validated.tenantId },
      select: { industry: true },
    });

    if (!existingTenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    const normalizedIndustry = validated.industry
      ? normalizeIndustryValue(validated.industry)
      : undefined;

    const updatedTenant = await prisma.tenant.update({
      where: { id: validated.tenantId },
      data: {
        name: validated.name,
        slug: validated.slug,
        orgNumber: validated.orgNumber,
        address: validated.address,
        postalCode: validated.postalCode,
        city: validated.city,
        contactPerson: validated.contactPerson,
        contactEmail: validated.contactEmail,
        contactPhone: validated.contactPhone,
        employeeCount: validated.employeeCount,
        industry: normalizedIndustry,
        notes: validated.notes,
        hmsAnnualPlanEnabled:
          typeof validated.hmsAnnualPlanEnabled === "boolean"
            ? validated.hmsAnnualPlanEnabled
            : undefined,
        managementReviewFrequencyMonths:
          typeof validated.managementReviewFrequencyMonths === "number"
            ? validated.managementReviewFrequencyMonths
            : undefined,
      },
    });

    const previousIndustry = normalizeIndustryValue(existingTenant.industry);
    const nextIndustry = normalizeIndustryValue(updatedTenant.industry);
    if (nextIndustry && previousIndustry !== nextIndustry) {
      await provisionIndustryPackage(updatedTenant.id);
    }

    revalidatePath(`/admin/tenants/${validated.tenantId}`);
    revalidatePath("/admin/tenants");

    return { success: true, data: updatedTenant };
  } catch (error) {
    console.error("Update tenant error:", error);
    if (error instanceof ZodError) {
      return { success: false, error: error.issues[0].message };
    }
    return { success: false, error: "Kunne ikke oppdatere bedriftsinformasjon" };
  }
}

/**
 * Oppdater admin-brukerens e-post
 */
export async function updateTenantAdminEmail(input: z.infer<typeof updateAdminEmailSchema>) {
  try {
    const superAdmin = await requireSuperAdmin();
    if (!superAdmin) return { success: false, error: "Kun superadmin har tilgang" };

    const validated = updateAdminEmailSchema.parse(input);

    // Finn admin-brukeren
    const userTenant = await prisma.userTenant.findFirst({
      where: {
        tenantId: validated.tenantId,
        role: "ADMIN",
        user: {
          email: validated.oldEmail,
        },
      },
      include: {
        user: true,
      },
    });

    if (!userTenant) {
      return { success: false, error: "Admin-bruker ikke funnet" };
    }

    // Sjekk at ny e-post ikke er i bruk
    const existingUser = await prisma.user.findUnique({
      where: { email: validated.newEmail },
    });

    if (existingUser && existingUser.id !== userTenant.userId) {
      return { success: false, error: "E-postadressen er allerede i bruk av en annen bruker" };
    }

    // Oppdater e-post
    const updatedUser = await prisma.user.update({
      where: { id: userTenant.userId },
      data: {
        email: validated.newEmail,
        emailVerified: new Date(), // Automatisk verifiser admin
      },
    });

    // Send bekreftelse på e-post
    await sendEmail({
      to: validated.newEmail,
      subject: "E-postadresse oppdatert - HMS Nova",
      html: `
        <h1>E-postadresse oppdatert</h1>
        <p>Hei ${updatedUser.name},</p>
        <p>Din e-postadresse for HMS Nova har blitt oppdatert til: <strong>${validated.newEmail}</strong></p>
        <p>Du kan nå logge inn med denne e-postadressen.</p>
        <br>
        <p>Hilsen HMS Nova teamet</p>
      `,
    });

    revalidatePath(`/admin/tenants/${validated.tenantId}`);

    return { success: true, data: updatedUser };
  } catch (error) {
    console.error("Update admin email error:", error);
    if (error instanceof ZodError) {
      return { success: false, error: error.issues[0].message };
    }
    return { success: false, error: "Kunne ikke oppdatere e-postadresse" };
  }
}

/**
 * Send aktivering på nytt
 */
export async function resendActivationEmail(input: z.infer<typeof resendActivationSchema>) {
  try {
    const validated = resendActivationSchema.parse(input);

    const tenant = await prisma.tenant.findUnique({
      where: { id: validated.tenantId },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    // Finn eller opprett admin-bruker
    let user = await prisma.user.findUnique({
      where: { email: validated.adminEmail },
      include: {
        tenants: {
          where: {
            tenantId: validated.tenantId,
          },
        },
      },
    });

    const hashedPassword = await bcrypt.hash(validated.adminPassword, 10);

    if (!user) {
      // Opprett ny bruker
      user = await prisma.user.create({
        data: {
          email: validated.adminEmail,
          name: tenant.contactPerson || "Admin",
          password: hashedPassword,
          emailVerified: new Date(),
          tenants: {
            create: {
              tenantId: validated.tenantId,
              role: "ADMIN",
            },
          },
        },
        include: {
          tenants: {
            where: {
              tenantId: validated.tenantId,
            },
          },
        },
      });
    } else if (user.tenants.length === 0) {
      // Koble eksisterende bruker til tenant
      await prisma.userTenant.create({
        data: {
          userId: user.id,
          tenantId: validated.tenantId,
          role: "ADMIN",
        },
      });

      // Oppdater passord
      await prisma.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          emailVerified: new Date(),
        },
      });
    } else {
      // Oppdater eksisterende bruker
      await prisma.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          emailVerified: new Date(),
        },
      });
    }

    // Send aktiverings-e-post med klartekst-passord
    await sendEmail({
      to: validated.adminEmail,
      subject: `Velkommen til HMS Nova - ${tenant.name}`,
      html: `
        <h1>Velkommen til HMS Nova!</h1>
        <p>Din bedrift, <strong>${tenant.name}</strong>, er nå aktivert.</p>
        
        <h2>Påloggingsinformasjon</h2>
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0 0 10px 0;">
            <strong>URL:</strong> <a href="${process.env.NEXT_PUBLIC_APP_URL}/login">${process.env.NEXT_PUBLIC_APP_URL}/login</a>
          </p>
          <p style="margin: 0 0 10px 0;">
            <strong>E-post:</strong> ${validated.adminEmail}
          </p>
          <p style="margin: 0;">
            <strong>Passord:</strong> <code style="background-color: #fff; padding: 4px 8px; border-radius: 4px; font-size: 16px;">${validated.adminPassword}</code>
          </p>
        </div>

        <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0;">
          <p style="margin: 0; font-size: 14px;">
            <strong>⚠️ Viktig:</strong> Vi anbefaler at du endrer dette passordet etter første innlogging. 
            Du kan gjøre dette under "Min profil" når du er logget inn.
          </p>
        </div>

        <p>Du har nå tilgang til systemet og kan begynne å bruke HMS Nova.</p>
        
        <p style="margin-top: 20px;">
          <a href="${process.env.NEXT_PUBLIC_APP_URL}/login" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
            Logg inn nå
          </a>
        </p>

        <p style="margin-top: 30px; color: #666; font-size: 14px;">
          Hvis du har spørsmål, kontakt oss på post@hmsnova.no
        </p>
        
        <p>Hilsen HMS Nova teamet</p>
      `,
    });

    revalidatePath(`/admin/tenants/${validated.tenantId}`);

    return { success: true };
  } catch (error) {
    console.error("Resend activation error:", error);
    if (error instanceof ZodError) {
      return { success: false, error: error.issues[0].message };
    }
    return { success: false, error: "Kunne ikke sende aktiverings-e-post" };
  }
}

/**
 * Synk brukere fra en HMS Nova-tenant til Bransjekurs.no.
 * Kun mulig for tenants med bransjekursEnabled = true.
 */
export async function syncTenantToBransjekurs(tenantId: string) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const baseUrl = process.env.BRANSJEKURS_INTERNAL_URL;
    const secret = process.env.INTERNAL_API_SECRET;

    if (!baseUrl || !secret) {
      return { success: false, error: "Bransjekurs-integrasjon er ikke konfigurert (mangler env-variabler)" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        bransjekursEnabled: true,
        users: {
          select: {
            userId: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    if (!tenant.bransjekursEnabled) {
      return { success: false, error: "Bedriften har ikke aktiv kursavtale" };
    }

    const usersPayload = tenant.users.map((membership) => ({
      userId: membership.user.id,
      name: membership.user.name ?? membership.user.email,
      email: membership.user.email,
    }));

    if (usersPayload.length === 0) {
      return { success: false, error: "Ingen brukere å synke for denne bedriften" };
    }

    const response = await fetch(`${baseUrl}/api/internal/sync/company`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        tenantId: tenant.id,
        tenantName: tenant.name,
        users: usersPayload,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errorBody = (await response.json().catch(() => ({}))) as { message?: string };
      return {
        success: false,
        error: errorBody.message ?? `Bransjekurs svarte med status ${response.status}`,
      };
    }

    const result = (await response.json()) as {
      synced: number;
      created: number;
      updated: number;
    };

    // Oppdater tidspunkt for siste vellykkede synk
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { bransjekursLastSyncAt: new Date() },
    });

    revalidatePath(`/admin/tenants/${tenantId}`);

    return { success: true, data: result };
  } catch (error: any) {
    console.error("Sync tenant to bransjekurs error:", error);
    return { success: false, error: error.message ?? "Synk feilet" };
  }
}

/**
 * Aktiver eller deaktiver Bransjekurs.no-avtale for en tenant
 */
export async function toggleBransjekursAvtale(tenantId: string, enabled: boolean) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        bransjekursEnabled: enabled,
        bransjekursActivatedAt: enabled ? new Date() : null,
      },
    });

    revalidatePath(`/admin/tenants/${tenantId}`);
    revalidatePath("/admin/tenants");

    return { success: true };
  } catch (error) {
    console.error("Toggle bransjekurs avtale error:", error);
    return { success: false, error: "Kunne ikke oppdatere kursavtale" };
  }
}

/**
 * Superadmin/support: inkluder AI i avtalen (NHO m.m.) uten 49 kr/mnd tillegg.
 */
export async function toggleAiIncludedInAgreement(tenantId: string, included: boolean) {
  try {
    const privilegedUser = await requirePrivilegedUser();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, aiEnabled: true },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    const now = new Date();
    await prisma.tenant.update({
      where: { id: tenantId },
      data: included
        ? {
            aiIncludedInAgreement: true,
            aiEnabled: true,
            speechToTextEnabled: true,
            aiAddonActivatedAt: now,
            aiAddonCanceledAt: null,
          }
        : {
            aiIncludedInAgreement: false,
            aiEnabled: false,
            speechToTextEnabled: false,
            aiAddonCanceledAt: now,
          },
    });

    invalidateAiEnabledCache(tenantId);

    await AuditLog.log(tenantId, privilegedUser.id, "AI_INCLUDED_IN_AGREEMENT_UPDATED", "Tenant", tenantId, {
      included,
      aiEnabled: included,
    });

    revalidatePath(`/admin/tenants/${tenantId}`);
    revalidatePath("/admin/tenants");
    revalidatePath("/admin/invoices");
    revalidatePath("/dashboard/settings");

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Kunne ikke oppdatere AI-avtale",
    };
  }
}

/** Manuell fakturasjekk inntil Fiken. Kun superadmin. */
export async function setManualInvoiced(tenantId: string, invoiced: boolean) {
  try {
    const privilegedUser = await requireSuperAdmin();
    if (!privilegedUser) {
      return { success: false, error: "Ingen tilgang" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true },
    });
    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        manualInvoiced: invoiced,
        manualInvoicedAt: invoiced ? new Date() : null,
      },
    });

    revalidatePath("/admin/tenants");
    revalidatePath(`/admin/tenants/${tenantId}`);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Kunne ikke oppdatere fakturastatus",
    };
  }
}

/**
 * Endre tenant-status
 */
export async function toggleTenantStatus(tenantId: string, newStatus: "ACTIVE" | "SUSPENDED" | "CANCELLED") {
  try {
    const updatedTenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: { status: newStatus },
    });

    revalidatePath(`/admin/tenants/${tenantId}`);
    revalidatePath("/admin/tenants");

    return { success: true, data: updatedTenant };
  } catch (error) {
    console.error("Toggle tenant status error:", error);
    return { success: false, error: "Kunne ikke endre status" };
  }
}

/**
 * Opprett ny tenant (CRM/Onboarding)
 */
export async function createTenant(input: z.infer<typeof createTenantSchema>) {
  try {
    if (isAdminOnlyIndustry(input.industry)) {
      const superAdmin = await requireSuperAdmin();
      if (!superAdmin) {
        return { success: false, error: "Denne bransjen kan bare opprettes av superadmin" };
      }
    }

    const validated = createTenantSchema.parse(input);

    // Generer slug fra navn
    const slug = validated.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    // Sjekk at slug er unik
    const existingSlug = await prisma.tenant.findUnique({
      where: { slug },
    });

    if (existingSlug) {
      return { 
        success: false, 
        error: `En bedrift med slug "${slug}" eksisterer allerede. Vennligst endre bedriftsnavnet litt.` 
      };
    }

    // Opprett tenant med subscription
    const normalizedIndustry = validated.industry
      ? normalizeIndustryValue(validated.industry)
      : undefined;

    const tenant = await prisma.tenant.create({
      data: {
        name: validated.name,
        slug,
        orgNumber: validated.orgNumber,
        address: validated.address,
        postalCode: validated.postalCode,
        city: validated.city,
        contactPerson: validated.contactPerson,
        contactEmail: validated.contactEmail,
        contactPhone: validated.contactPhone,
        employeeCount: validated.employeeCount,
        industry: normalizedIndustry,
        notes: validated.notes,
        pricingTier: validated.pricingTier,
        salesRep: validated.salesRep,
        status: "TRIAL",
        onboardingStatus: "NOT_STARTED",
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 dager
        mocModuleEnabled: isMocDefaultIndustry(normalizedIndustry),
        // Standard HMS-oppsett
        hmsAnnualPlanEnabled: true,
        managementReviewFrequencyMonths: 12,
        subscription: {
          create: standardSoftwareSubscription("TRIAL"),
        },
      },
    });

    // Hent NACE-kode fra Brreg og persist på tenant
    if (validated.orgNumber) {
      try {
        const enhet = await brregClient.getEnhet(validated.orgNumber);
        if (enhet?.naeringskode1) {
          const naceCode = enhet.naeringskode1.kode;
          const naceDescription = enhet.naeringskode1.beskrivelse;
          const subIndustry = getSubIndustryFromNace(naceCode);
          await prisma.tenant.update({
            where: { id: tenant.id },
            data: {
              naceCode,
              naceDescription,
              ...(subIndustry ? { subIndustry } : {}),
            },
          });
        }
      } catch {
        // NACE-oppslag er ikke kritisk — fortsett uten
      }
    }

    await provisionIndustryPackage(tenant.id);
    try {
      await ensureTenantHandbook(tenant.id);
    } catch (error) {
      console.error("Failed to seed handbook:", error);
    }

    revalidatePath("/admin/tenants");
    revalidatePath("/admin/registrations");

    return { 
      success: true, 
      data: tenant,
      message: "Bedrift opprettet. Du kan nå aktivere den ved å sende påloggingsinformasjon til admin." 
    };
  } catch (error) {
    console.error("Create tenant error:", error);
    if (error instanceof ZodError) {
      return { success: false, error: error.issues[0].message };
    }
    return { success: false, error: "Kunne ikke opprette bedrift" };
  }
}

const duplicateTenantSchema = z.object({
  sourceTenantId: z.string().min(1),
  name: z.string().trim().min(2, "Bedriftsnavn må være minst 2 tegn"),
  orgNumber: z.string().trim().optional(),
  city: z.string().trim().optional(),
  adminName: z.string().trim().min(2, "Navn på admin må være minst 2 tegn"),
  adminEmail: z.string().trim().email("Ugyldig e-postadresse").transform((value) => value.toLowerCase()),
});

function generateSetupPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%&*";
  const all = upper + lower + digits + special;
  const chars = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    special[Math.floor(Math.random() * special.length)],
  ];
  for (let i = chars.length; i < 12; i += 1) {
    chars.push(all[Math.floor(Math.random() * all.length)]);
  }
  return chars.sort(() => Math.random() - 0.5).join("");
}

function emptyToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Dupliser HMS-oppsettet til en ny bedrift.
 * Brukere, avvik, signaturer og faktura følger ikke med (GDPR art. 5).
 * Den nye virksomheten godkjenner selv risikovurderingen (IK-HMS § 5 nr. 6).
 */
export async function duplicateTenant(input: z.infer<typeof duplicateTenantSchema>) {
  try {
    const superAdmin = await requireSuperAdmin();
    if (!superAdmin) {
      return { success: false as const, error: "Kun superadmin kan duplisere bedrifter" };
    }

    const validated = duplicateTenantSchema.parse(input);
    const orgNumber = emptyToUndefined(validated.orgNumber);
    const city = emptyToUndefined(validated.city);

    const source = await prisma.tenant.findUnique({
      where: { id: validated.sourceTenantId },
    });
    if (!source) {
      return { success: false as const, error: "Bedriften som skal kopieres finnes ikke" };
    }
    if (source.name.trim().toLowerCase() === validated.name.toLowerCase()) {
      return { success: false as const, error: "Den nye bedriften må ha et annet navn enn malen" };
    }

    const baseSlug = slugFromTenantName(validated.name);
    const existingSlugs = await prisma.tenant.findMany({
      where: { slug: { startsWith: baseSlug } },
      select: { slug: true },
    });
    const slug = nextAvailableSlug(baseSlug, new Set(existingSlugs.map((row) => row.slug)));

    const existingUser = await prisma.user.findUnique({
      where: { email: validated.adminEmail },
      select: { id: true },
    });
    const passwordHash = existingUser ? null : await bcrypt.hash(generateSetupPassword(), 10);

    const created = await prisma.$transaction(
      async (tx) => {
        const tenant = await tx.tenant.create({
          data: {
            name: validated.name,
            slug,
            orgNumber,
            city,
            contactPerson: validated.adminName,
            contactEmail: validated.adminEmail,
            employeeCount: source.employeeCount,
            pricingTier: source.pricingTier,
            industry: source.industry,
            subIndustry: source.subIndustry,
            salesRep: source.salesRep,
            notes: `Standard kopiert fra «${source.name}».`,
            status: "TRIAL",
            onboardingStatus: "ADMIN_CREATED",
            registrationType: "STANDARD",
            trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            logoUrl: source.logoUrl,
            hmsAnnualPlanEnabled: source.hmsAnnualPlanEnabled,
            hmsAnnualPlanConfig: source.hmsAnnualPlanConfig ?? undefined,
            managementReviewFrequencyMonths: source.managementReviewFrequencyMonths,
            trainingReminderDaysBefore: source.trainingReminderDaysBefore,
            startpakkeCompleted: source.startpakkeCompleted,
            setupGuideHidden: source.setupGuideHidden,
            tavleBannerDismissed: source.tavleBannerDismissed,
            serviceOfferDismissed: source.serviceOfferDismissed,
            orgChartManual: source.orgChartManual,
            simpleMenuItems: source.simpleMenuItems ?? undefined,
            dashboardLocked: source.dashboardLocked,
            lockedDashboardConfig: source.lockedDashboardConfig ?? undefined,
            moduleVisibilityConfig: source.moduleVisibilityConfig ?? undefined,
            ruhModuleEnabled: source.ruhModuleEnabled,
            sjaApprovalRequired: source.sjaApprovalRequired,
            mocModuleEnabled: source.mocModuleEnabled,
            timeRegistrationEnabled: source.timeRegistrationEnabled,
            timeRegistrationVisibleToEmployees: source.timeRegistrationVisibleToEmployees,
            employeesCanCreateProjects: source.employeesCanCreateProjects,
            weeklyHoursNorm: source.weeklyHoursNorm,
            overtime50Multiplier: source.overtime50Multiplier,
            overtime40Multiplier: source.overtime40Multiplier,
            overtime100Multiplier: source.overtime100Multiplier,
            useOvertime40Percent: source.useOvertime40Percent,
            defaultKmRate: source.defaultKmRate,
            kmAllowanceTaxable: source.kmAllowanceTaxable,
            lunchBreakMinutes: source.lunchBreakMinutes,
            dayStartHour: source.dayStartHour,
            dayEndHour: source.dayEndHour,
            overtime50CapHours: source.overtime50CapHours,
            saturdayOt50UntilHour: source.saturdayOt50UntilHour,
            timeCommentPresets: source.timeCommentPresets ?? undefined,
            timeBankMaxBalance: source.timeBankMaxBalance,
            timeBankMinBalance: source.timeBankMinBalance,
            eveningOvertimeFromHour: source.eveningOvertimeFromHour,
            saturdayOvertime40LimitHours: source.saturdayOvertime40LimitHours,
            defaultHourlyRate: source.defaultHourlyRate,
            approximateTaxPercent: source.approximateTaxPercent,
            constructionDailyCheckAlertsEnabled: source.constructionDailyCheckAlertsEnabled,
            constructionDailyCheckAlertRole: source.constructionDailyCheckAlertRole,
            absencePayrollTypes: source.absencePayrollTypes ?? undefined,
            isTavleOnly: source.isTavleOnly,
            aiEnabled: source.aiEnabled,
            aiIncludedInAgreement: source.aiIncludedInAgreement,
            aiAddonActivatedAt: source.aiEnabled ? new Date() : null,
            speechToTextEnabled: source.speechToTextEnabled,
            subscription: {
              create: standardSoftwareSubscription("TRIAL"),
            },
          },
        });

        const user = existingUser
          ? await tx.user.findUniqueOrThrow({ where: { id: existingUser.id } })
          : await tx.user.create({
              data: {
                email: validated.adminEmail,
                name: validated.adminName,
                password: passwordHash,
                lastTenantId: tenant.id,
              },
            });

        await tx.userTenant.create({
          data: {
            userId: user.id,
            tenantId: tenant.id,
            role: "ADMIN",
            displayName: validated.adminName,
          },
        });

        const counts = await copyTenantSetup(tx, {
          sourceTenantId: source.id,
          targetTenantId: tenant.id,
          sourceName: source.name,
          targetName: validated.name,
          adminUserId: user.id,
          adminName: validated.adminName,
        });

        return { tenant, counts, linkedExistingUser: Boolean(existingUser) };
      },
      { timeout: 180_000, maxWait: 15_000 },
    );

    if (orgNumber) {
      try {
        const enhet = await brregClient.getEnhet(orgNumber);
        if (enhet?.naeringskode1) {
          const naceCode = enhet.naeringskode1.kode;
          const naceDescription = enhet.naeringskode1.beskrivelse;
          await prisma.tenant.update({
            where: { id: created.tenant.id },
            data: {
              naceCode,
              naceDescription,
            },
          });
        }
      } catch {
        // NACE-oppslag er ikke kritisk
      }
    }

    await AuditLog.log(created.tenant.id, superAdmin.id, "TENANT_DUPLICATED", "Tenant", created.tenant.id, {
      sourceTenantId: source.id,
      sourceName: source.name,
      name: created.tenant.name,
    });

    revalidatePath("/admin/tenants");
    revalidatePath(`/admin/tenants/${source.id}`);
    revalidatePath(`/admin/tenants/${created.tenant.id}`);

    const message = created.linkedExistingUser
      ? `«${created.tenant.name}» er opprettet med samme oppsett. ${validated.adminEmail} er satt som admin. Passordet er uendret, og ingen e-post er sendt.`
      : `«${created.tenant.name}» er opprettet med samme oppsett. Send aktivering til ${validated.adminEmail} når logen skal logge inn.`;

    return {
      success: true as const,
      data: { id: created.tenant.id, name: created.tenant.name, counts: created.counts },
      message,
    };
  } catch (error) {
    console.error("Duplicate tenant error:", error);
    if (error instanceof ZodError) {
      return { success: false as const, error: error.issues[0].message };
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return {
        success: false as const,
        error: "Kunne ikke duplisere fordi et felt må være unikt. Prøv et annet bedriftsnavn.",
      };
    }
    return { success: false as const, error: "Kunne ikke duplisere bedriften" };
  }
}

/**
 * Slett tenant permanent (inkludert alle filer i R2 Cloud)
 * ADVARSEL: Denne operasjonen kan ikke angres!
 */
export async function deleteTenant(tenantId: string, confirmationText: string) {
  try {
    const privilegedUser = await requireSuperAdmin();
    if (!privilegedUser) {
      return { success: false, error: "Kun superadmin kan slette bedrifter" };
    }

    // Hent tenant først for å verifisere navn
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        _count: {
          select: {
            users: true,
            documents: true,
            incidents: true,
            risks: true,
            trainings: true,
            audits: true,
            goals: true,
            chemicals: true,
            formTemplates: true,
            invoices: true,
          },
        },
      },
    });

    if (!tenant) {
      return { success: false, error: "Bedrift ikke funnet" };
    }

    // SIKKERHET: Verifiser at confirmationText matcher tenant.name
    if (confirmationText !== tenant.name) {
      return { 
        success: false, 
        error: `Bekreftelse mislyktes. Skriv inn bedriftsnavnet nøyaktig: "${tenant.name}"` 
      };
    }

    // SIKKERHET: Bare tillat sletting hvis status er CANCELLED eller SUSPENDED
    if (tenant.status === "ACTIVE" || tenant.status === "TRIAL") {
      return {
        success: false,
        error: "Kan ikke slette en aktiv bedrift. Endre status til CANCELLED eller SUSPENDED først.",
      };
    }

    console.log(`[DELETE TENANT] Starter sletting av tenant: ${tenant.name} (${tenantId})`);
    console.log(`[DELETE TENANT] Antall relaterte records:`, tenant._count);

    const tenantUserLinks = await prisma.userTenant.findMany({
      where: { tenantId },
      select: { userId: true },
    });
    const candidateUserIds = Array.from(new Set(tenantUserLinks.map((link) => link.userId)));

    // Steg 1: Slett alle filer i R2 Cloud
    console.log(`[DELETE TENANT] Sletter filer fra R2 Cloud...`);
    const fileResult = await deleteTenantFiles(tenantId);
    console.log(`[DELETE TENANT] R2 Cloud: ${fileResult.deleted} filer slettet, ${fileResult.errors} feil`);

    // Steg 2: Slett tenant + opprydding av bruker-kontoer som blir stående uten tenant
    console.log(`[DELETE TENANT] Sletter tenant fra database...`);
    const deleteResult = await prisma.$transaction(async (tx) => {
      await tx.tenant.delete({
        where: { id: tenantId },
      });

      if (candidateUserIds.length === 0) {
        return { deletedUsers: 0 };
      }

      const deletedUsers = await tx.user.deleteMany({
        where: {
          id: { in: candidateUserIds },
          isSuperAdmin: false,
          isSupport: false,
          tenants: {
            none: {},
          },
        },
      });

      return { deletedUsers: deletedUsers.count };
    });

    console.log(`[DELETE TENANT] ✅ Tenant slettet: ${tenant.name}`);
    console.log(`[DELETE TENANT] ✅ Slettet ${deleteResult.deletedUsers} fristilte brukerkontoer`);

    revalidatePath("/admin/tenants");
    revalidatePath("/admin/registrations");

    return {
      success: true,
      message: `Bedrift "${tenant.name}" og alle tilhørende data er permanent slettet. ${fileResult.deleted} filer fjernet fra R2 Cloud. ${deleteResult.deletedUsers} brukerkontoer ble også slettet.`,
      filesDeleted: fileResult.deleted,
      fileErrors: fileResult.errors,
      usersDeleted: deleteResult.deletedUsers,
    };
  } catch (error) {
    console.error("Delete tenant error:", error);
    return { 
      success: false, 
      error: "Kunne ikke slette bedrift. Se server-logg for detaljer." 
    };
  }
}
