"use server";

import { ZodError, z } from "zod";
import { prisma } from "@/lib/db";
import { getIndustryPackage } from "@/lib/industry-packages";
import {
  FRIMURERLOGE_DEPARTMENTS,
  FRIMURERLOGE_INDUSTRY,
  FRIMURERLOGE_ORG,
  type FrimurerOrgNode,
} from "@/lib/frimurerloge-package";
import { matchesIndustryScope } from "@/lib/industry-scope";
import {
  itemMatchesSelectedWorkshopTypes,
  parseWorkshopTypes,
  routineScopeMatchesAutomotiveProvision,
} from "@/lib/automotive-workshop-types";
import { ensureGlobalRoutineTemplateLibrarySeeded } from "@/server/actions/routine-library.actions";
import { getRequiredTenantContext } from "@/lib/tenant-context";

interface ProvisionIndustryPackageResult {
  success: boolean;
  skipped?: boolean;
  message?: string;
  error?: string;
}

interface ProvisionIndustryPackageOptions {
  /** IK-HMS § 5 nr. 3 + AML § 3-1: hvem som deltok da malen ble tatt i bruk. */
  participants?: string;
}

/** Påkrevd når bruker selv legger inn bransjemal. Malen er ikke en ferdig vurdering. */
const applyIndustryRiskTemplateSchema = z.object({
  participants: z
    .string()
    .trim()
    .min(3, "Deltakere i vurderingen må fylles ut (IK-HMS § 5 nr. 3 og AML § 3-1).")
    .max(4000, "Deltakerlisten er for lang."),
});

function formatActionError(error: unknown, fallback: string): string {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => issue.message).join(". ");
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

function calculateRiskScore(likelihood: number, consequence: number): number {
  return likelihood * consequence;
}

export async function provisionIndustryPackage(
  tenantId: string,
  options?: ProvisionIndustryPackageOptions
): Promise<ProvisionIndustryPackageResult> {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        industry: true,
        subIndustry: true,
        simpleMenuItems: true,
        aiEnabled: true,
      },
    });

    if (!tenant) {
      return {
        success: false,
        error: "Tenant ikke funnet",
      };
    }

    const packageConfig = getIndustryPackage(tenant.industry);
    if (!packageConfig) {
      return {
        success: true,
        skipped: true,
        message: "Ingen bransjepakke definert for tenant",
      };
    }

    if (packageConfig.industry === FRIMURERLOGE_INDUSTRY) {
      await seedFrimurerlogeStructure(tenantId);
    }

    const ownerCandidate = await prisma.userTenant.findFirst({
      where: {
        tenantId,
        role: { in: ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"] },
      },
      orderBy: { createdAt: "asc" },
      select: { userId: true },
    });

    if (!ownerCandidate) {
      return {
        success: false,
        error: "Fant ingen bruker å sette som ansvarlig for standard risikopunkter",
      };
    }

    const currentYear = new Date().getFullYear();
    const assessmentTitle = `${packageConfig.displayName} risikovurdering ${currentYear}`;
    const participants = options?.participants?.trim() || null;
    const selectedWorkshopTypes =
      packageConfig.industry === "automotive" ? parseWorkshopTypes(tenant.subIndustry) : [];
    const risksToProvision = packageConfig.risks.filter((risk) =>
      itemMatchesSelectedWorkshopTypes(risk.workshopTypes, selectedWorkshopTypes)
    );
    const sjaToProvision = packageConfig.sjaTemplates.filter((template) =>
      itemMatchesSelectedWorkshopTypes(template.workshopTypes, selectedWorkshopTypes)
    );
    const inspectionsToProvision = packageConfig.inspectionTemplates.filter((template) =>
      itemMatchesSelectedWorkshopTypes(template.workshopTypes, selectedWorkshopTypes)
    );
    const coursesToProvision = packageConfig.courseTemplates.filter((course) =>
      itemMatchesSelectedWorkshopTypes(course.workshopTypes, selectedWorkshopTypes)
    );
    const exposureAgentsToProvision = (packageConfig.exposureAgents ?? []).filter((agent) =>
      itemMatchesSelectedWorkshopTypes(agent.workshopTypes, selectedWorkshopTypes)
    );

    await prisma.$transaction(async (tx) => {
      // AI-tillegg: risikovurderingen kommer fra AI-forslag, ikke bransjemalen.
      if (!tenant.aiEnabled) {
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
            // IK-HMS § 5 nr. 3 + AML § 3-1: dokumenter hvem som deltok.
            ...(participants ? { participants } : {}),
          },
          select: { id: true },
        });
      } else if (participants) {
        await tx.riskAssessment.update({
          where: { id: assessment.id },
          data: { participants },
        });
      }

      for (const risk of risksToProvision) {
        const existingRisk = await tx.risk.findFirst({
          where: {
            tenantId,
            title: risk.title,
          },
          select: { id: true },
        });

        if (!existingRisk) {
          await tx.risk.create({
            data: {
              tenantId,
              riskAssessmentId: assessment.id,
              title: risk.title,
              context: risk.context,
              likelihood: risk.likelihood,
              consequence: risk.consequence,
              score: calculateRiskScore(risk.likelihood, risk.consequence),
              ownerId: ownerCandidate.userId,
              category: risk.category,
              description: risk.context,
              existingControls: risk.controls,
              riskStatement: risk.context,
            },
          });
        }
      }
      }

      if (packageConfig.industry === "elektro") {
        await tx.sjaTemplate.updateMany({
          where: {
            tenantId,
            createdByName: "System",
            name: {
              in: [
                "Arbeid på eller nær spenningssatte anlegg",
                "Vedlikehold av nødstrømsaggregat",
              ],
            },
          },
          data: { isActive: false },
        });
      }

      for (const template of sjaToProvision) {
        const existingTemplate = await tx.sjaTemplate.findFirst({
          where: {
            tenantId,
            name: template.name,
          },
          select: { id: true, createdByName: true, isLockedByGroup: true },
        });

        if (!existingTemplate) {
          await tx.sjaTemplate.create({
            data: {
              tenantId,
              name: template.name,
              description: template.description,
              workLocation: template.workLocation,
              electricalWorkType: template.electricalWorkType ?? "NOT_APPLICABLE",
              workMethod: template.workMethod ?? null,
              requiredEquipment: template.requiredEquipment ?? null,
              requiredPpe: template.requiredPpe ?? null,
              personnelRequirements: template.personnelRequirements ?? null,
              safetyConditions: template.safetyConditions ?? null,
              requiresSecondPerson: template.requiresSecondPerson ?? false,
              requiredCourseKeys: JSON.stringify(template.requiredCourseKeys ?? []),
              createdById: ownerCandidate.userId,
              createdByName: "System",
              hazards: {
                create: template.hazards.map((hazard, index) => ({
                  sortOrder: index,
                  activity: hazard.activity,
                  hazard: hazard.hazard,
                  consequence: hazard.consequence,
                  probability: hazard.probability,
                  severity: hazard.severity,
                  measures: hazard.measures,
                })),
              },
            },
          });
        } else if (
          existingTemplate.createdByName === "System" &&
          !existingTemplate.isLockedByGroup
        ) {
          await tx.sjaTemplateHazard.deleteMany({
            where: { templateId: existingTemplate.id },
          });
          await tx.sjaTemplate.update({
            where: { id: existingTemplate.id },
            data: {
              description: template.description,
              workLocation: template.workLocation,
              electricalWorkType: template.electricalWorkType ?? "NOT_APPLICABLE",
              workMethod: template.workMethod ?? null,
              requiredEquipment: template.requiredEquipment ?? null,
              requiredPpe: template.requiredPpe ?? null,
              personnelRequirements: template.personnelRequirements ?? null,
              safetyConditions: template.safetyConditions ?? null,
              requiresSecondPerson: template.requiresSecondPerson ?? false,
              requiredCourseKeys: JSON.stringify(template.requiredCourseKeys ?? []),
              isActive: true,
              hazards: {
                create: template.hazards.map((hazard, index) => ({
                  sortOrder: index,
                  activity: hazard.activity,
                  hazard: hazard.hazard,
                  consequence: hazard.consequence,
                  probability: hazard.probability,
                  severity: hazard.severity,
                  measures: hazard.measures,
                })),
              },
            },
          });
        }
      }

      for (const inspectionTemplate of inspectionsToProvision) {
        const existingInspectionTemplate = await tx.inspectionTemplate.findFirst({
          where: {
            tenantId,
            name: inspectionTemplate.name,
          },
          select: { id: true },
        });

        if (!existingInspectionTemplate) {
          await tx.inspectionTemplate.create({
            data: {
              tenantId,
              name: inspectionTemplate.name,
              description: inspectionTemplate.description,
              category: inspectionTemplate.category,
              riskCategory: inspectionTemplate.riskCategory,
              checklist: inspectionTemplate.checklist,
              isGlobal: false,
              industryScope: [packageConfig.industry],
            },
          });
        } else {
          await tx.inspectionTemplate.update({
            where: { id: existingInspectionTemplate.id },
            data: {
              industryScope: [packageConfig.industry],
            },
          });
        }
      }

      for (const course of coursesToProvision) {
        const existingCourseTemplate = await tx.courseTemplate.findFirst({
          where: {
            tenantId,
            courseKey: course.courseKey,
          },
          select: { id: true },
        });

        if (!existingCourseTemplate) {
          await tx.courseTemplate.create({
            data: {
              tenantId,
              courseKey: course.courseKey,
              title: course.title,
              description: course.description,
              isRequired: course.isRequired,
              validityYears: course.validityYears,
              isGlobal: false,
              isActive: true,
            },
          });
        } else {
          await tx.courseTemplate.update({
            where: { id: existingCourseTemplate.id },
            data: {
              title: course.title,
              description: course.description,
              isRequired: course.isRequired,
              validityYears: course.validityYears,
              isActive: true,
            },
          });
        }
      }

      for (const agent of exposureAgentsToProvision) {
        const existingChemical = await tx.chemical.findFirst({
          where: {
            tenantId,
            productName: agent.productName,
          },
          select: { id: true },
        });

        if (!existingChemical) {
          await tx.chemical.create({
            data: {
              tenantId,
              productName: agent.productName,
              casNumber: agent.casNumber ?? null,
              hazardClass: agent.hazardClass ?? null,
              notes: agent.notes,
              containsIsocyanates: agent.containsIsocyanates ?? false,
              isCMR: agent.isCMR ?? false,
              status: "ACTIVE",
            },
          });
        }
      }

      for (const legalReference of packageConfig.legalReferences) {
        const existingLegalReference = await tx.legalReference.findFirst({
          where: {
            title: legalReference.title,
            paragraphRef: legalReference.paragraphRef,
          },
          select: { id: true, industries: true },
        });

        if (!existingLegalReference) {
          await tx.legalReference.create({
            data: {
              title: legalReference.title,
              paragraphRef: legalReference.paragraphRef,
              description: legalReference.description,
              sourceUrl: legalReference.sourceUrl,
              industries: [packageConfig.industry],
              sortOrder: 100,
              lastVerifiedAt: new Date(),
            },
          });
        } else {
          const existingIndustries = Array.isArray(existingLegalReference.industries)
            ? (existingLegalReference.industries as string[])
            : [];
          const normalizedIndustries = existingIndustries.map((item) => item.toLowerCase());
          if (!normalizedIndustries.includes(packageConfig.industry)) {
            await tx.legalReference.update({
              where: { id: existingLegalReference.id },
              data: {
                industries: [...existingIndustries, packageConfig.industry],
                lastVerifiedAt: new Date(),
              },
            });
          }
        }
      }

      const existingSimpleMenuItems = Array.isArray(tenant.simpleMenuItems)
        ? (tenant.simpleMenuItems as string[])
        : [];
      const mergedSimpleMenuItems = [
        ...new Set([...existingSimpleMenuItems, ...packageConfig.simpleMenuHrefs]),
      ];

      if (mergedSimpleMenuItems.length > existingSimpleMenuItems.length) {
        await tx.tenant.update({
          where: { id: tenantId },
          data: {
            simpleMenuItems: mergedSimpleMenuItems,
          },
        });
      }
    });

    // Provisjoner rutinemaler som faktiske Routine-poster for tenanten
    await provisionRoutinesForTenant(
      tenantId,
      packageConfig.industry,
      ownerCandidate.userId,
      tenant.subIndustry
    );

    return {
      success: true,
      message: "Bransjepakke provisionert",
    };
  } catch (error: any) {
    console.error("Provision industry package error:", error);
    return {
      success: false,
      error: error.message || "Kunne ikke provisjonere bransjepakke",
    };
  }
}

/**
 * Kopierer relevante globale rutinemaler som faktiske Routine-poster for en tenant.
 * Idempotent: oppretter kun rutiner som ikke allerede finnes.
 * Inkluderer maler med industryScope "all" og maler som matcher tenant-bransjen.
 */
async function provisionRoutinesForTenant(
  tenantId: string,
  industry: string,
  createdByUserId: string,
  subIndustry?: string | null
): Promise<void> {
  await ensureGlobalRoutineTemplateLibrarySeeded();

  const globalTemplates = await prisma.routineTemplate.findMany({
    where: { isGlobal: true, isActive: true },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      content: true,
      legalReference: true,
      industryScope: true,
    },
  });

  const selectedWorkshopTypes =
    industry === "automotive" ? parseWorkshopTypes(subIndustry) : [];

  const matchingTemplates = globalTemplates.filter((tpl) => {
    if (industry === "automotive") {
      return routineScopeMatchesAutomotiveProvision(tpl.industryScope, selectedWorkshopTypes);
    }
    return matchesIndustryScope(tpl.industryScope, industry);
  });

  for (const template of matchingTemplates) {
    const exists = await prisma.routine.findFirst({
      where: {
        tenantId,
        templateId: template.id,
      },
      select: { id: true },
    });

    if (!exists) {
      await prisma.routine.create({
        data: {
          tenantId,
          templateId: template.id,
          title: template.title,
          description: template.description,
          category: template.category,
          content: template.content as any,
          legalReference: template.legalReference,
          createdBy: createdByUserId,
          status: "ACTIVE",
          reviewIntervalMonths: 12,
        },
      });
    }
  }
}

/** IK-HMS § 5 nr. 5: felles organisering. Eksisterende avdelinger og orgkart beholdes. */
async function seedFrimurerlogeStructure(tenantId: string): Promise<void> {
  const existingDepartments = await prisma.department.findMany({
    where: { tenantId },
    select: { name: true },
  });
  const names = new Set(existingDepartments.map((department) => department.name));
  for (const department of FRIMURERLOGE_DEPARTMENTS) {
    if (names.has(department.name)) continue;
    await prisma.department.create({
      data: {
        tenantId,
        name: department.name,
        code: department.code,
        sortOrder: department.sortOrder,
        isActive: true,
      },
    });
  }

  const orgCount = await prisma.orgChartNode.count({ where: { tenantId } });
  if (orgCount > 0) return;

  async function createNode(node: FrimurerOrgNode, parentId: string | null, sortOrder: number) {
    const created = await prisma.orgChartNode.create({
      data: {
        tenantId,
        parentId,
        title: node.title,
        department: node.department,
        kind: "PERSON",
        sortOrder,
      },
      select: { id: true },
    });
    for (const [index, child] of (node.children ?? []).entries()) {
      await createNode(child, created.id, index);
    }
  }

  await createNode(FRIMURERLOGE_ORG, null, 0);
  await prisma.tenant.update({
    where: { id: tenantId },
    data: { orgChartManual: true },
  });
}

/**
 * Admin/HMS kan legge inn bransjemal for risikovurdering.
 * AML § 3-1 / IK-HMS § 5: malen er utgangspunkt, ikke ferdig vurdering.
 * Deltakere er påkrevd (IK-HMS § 5 nr. 3 + AML § 3-1) — systemet skal ikke finne på hvem som deltok.
 */
export async function applyIndustryRiskTemplate(
  participants: string
): Promise<ProvisionIndustryPackageResult> {
  try {
    const parsed = applyIndustryRiskTemplateSchema.parse({ participants });
    const { tenantId } = await getRequiredTenantContext();
    return provisionIndustryPackage(tenantId, { participants: parsed.participants });
  } catch (error) {
    return {
      success: false,
      error: formatActionError(error, "Ikke autorisert"),
    };
  }
}

