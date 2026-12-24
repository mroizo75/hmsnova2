import { Prisma } from "@prisma/client";

/**
 * Kopierer HMS-oppsettet fra en bedrift til en ny.
 * Personopplysninger, hendelser og bevis på utført arbeid kopieres ikke
 * (GDPR art. 5). Risikovurderingen må godkjennes av den nye virksomheten
 * (IK-HMS § 5 nr. 6), og ansatte signerer håndboken selv.
 */

export type DuplicateTenantCounts = {
  departments: number;
  routines: number;
  risks: number;
  forms: number;
  checklists: number;
  handbook: boolean;
};

type CopyInput = {
  sourceTenantId: string;
  targetTenantId: string;
  sourceName: string;
  targetName: string;
  adminUserId: string;
  adminName: string;
};

type Tx = Prisma.TransactionClient;

export function slugFromTenantName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "bedrift";
}

export function nextAvailableSlug(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  throw new Error("Klarte ikke å lage en unik adresse for bedriften");
}

export function replaceTenantName(value: string, sourceName: string, targetName: string): string {
  const from = sourceName.trim();
  const to = targetName.trim();
  if (!from || from === to) return value;
  return value.split(from).join(to);
}

export function replaceNameInJson(
  value: unknown,
  sourceName: string,
  targetName: string,
): Prisma.InputJsonValue {
  return walkJson(value, sourceName, targetName) as Prisma.InputJsonValue;
}

function walkJson(value: unknown, sourceName: string, targetName: string): unknown {
  if (typeof value === "string") return replaceTenantName(value, sourceName, targetName);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.map((item) => walkJson(item, sourceName, targetName));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      out[key] = walkJson(child, sourceName, targetName);
    }
    return out;
  }
  return null;
}

function jsonOrNull(value: unknown, sourceName: string, targetName: string): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return replaceNameInJson(value, sourceName, targetName);
}

async function copyTree<T extends { id: string; parentId: string | null }>(
  rows: T[],
  create: (row: T, parentId: string | null) => Promise<string>,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const pending = [...rows];
  let guard = 0;
  while (pending.length > 0 && guard <= rows.length) {
    guard += 1;
    let createdThisRound = 0;
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      const row = pending[i];
      if (row.parentId && !map.has(row.parentId)) continue;
      const newId = await create(row, row.parentId ? (map.get(row.parentId) ?? null) : null);
      map.set(row.id, newId);
      pending.splice(i, 1);
      createdThisRound += 1;
    }
    if (createdThisRound === 0) {
      for (const row of pending) {
        const newId = await create(row, null);
        map.set(row.id, newId);
      }
      break;
    }
  }
  return map;
}

export async function copyTenantSetup(tx: Tx, input: CopyInput): Promise<DuplicateTenantCounts> {
  const { sourceTenantId, targetTenantId, sourceName, targetName, adminUserId, adminName } = input;
  const text = (value: string | null | undefined) =>
    value == null ? null : replaceTenantName(value, sourceName, targetName);
  const json = (value: unknown) => jsonOrNull(value, sourceName, targetName);

  const counts: DuplicateTenantCounts = {
    departments: 0,
    routines: 0,
    risks: 0,
    forms: 0,
    checklists: 0,
    handbook: false,
  };

  const departmentMap = await copyDepartments(tx, input, text);
  counts.departments = departmentMap.size;
  await copyOrgChart(tx, input, text);
  await copyDocumentTemplates(tx, input, text, json);
  const inspectionMap = await copyInspectionTemplates(tx, input, text, json);
  await copyCourseTemplates(tx, input, text);
  const routineMap = await copyRoutines(tx, input, text, json, departmentMap);
  counts.routines = routineMap.size;
  counts.forms = await copyFormTemplates(tx, input, text);
  counts.checklists = await copyChecklists(tx, input, text, json);
  await copySjaTemplates(tx, input, text, adminName);
  const goalMap = await copyGoals(tx, input, text, adminUserId);
  const riskMap = await copyRisks(tx, input, text, {
    adminUserId,
    inspectionMap,
    goalMap,
    routineMap,
  });
  counts.risks = riskMap.size;
  await copyMeasures(tx, input, text, adminUserId, riskMap, goalMap);
  await copyNavigation(tx, input, text);
  await copyIncidentSubcategories(tx, sourceTenantId, targetTenantId);
  await copyCompetence(tx, input, text);
  await copyBoardingTemplates(tx, input, text);
  await copyQms(tx, input, text, adminUserId, routineMap);
  counts.handbook = await copyHandbook(tx, input, text);
  await copyRegulatorySetup(tx, input, json);
  return counts;
}

async function copyDepartments(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const rows = await tx.department.findMany({
    where: { tenantId: input.sourceTenantId },
    select: { id: true, parentId: true, name: true, code: true, isActive: true, sortOrder: true },
  });
  return copyTree(rows, async (row, parentId) => {
    const created = await tx.department.create({
      data: {
        tenantId: input.targetTenantId,
        parentId,
        name: text(row.name) ?? row.name,
        code: row.code,
        isActive: row.isActive,
        sortOrder: row.sortOrder,
      },
      select: { id: true },
    });
    return created.id;
  });
}

async function copyOrgChart(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const rows = await tx.orgChartNode.findMany({
    where: { tenantId: input.sourceTenantId },
    select: {
      id: true,
      parentId: true,
      title: true,
      department: true,
      kind: true,
      sortOrder: true,
    },
  });
  await copyTree(rows, async (row, parentId) => {
    const created = await tx.orgChartNode.create({
      data: {
        tenantId: input.targetTenantId,
        parentId,
        title: text(row.title) ?? row.title,
        name: null,
        department: text(row.department),
        kind: row.kind,
        sortOrder: row.sortOrder,
      },
      select: { id: true },
    });
    return created.id;
  });
}

async function copyDocumentTemplates(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  json: (value: unknown) => Prisma.InputJsonValue | typeof Prisma.JsonNull,
) {
  const rows = await tx.documentTemplate.findMany({ where: { tenantId: input.sourceTenantId } });
  if (rows.length === 0) return;
  await tx.documentTemplate.createMany({
    data: rows.map((row) => ({
      tenantId: input.targetTenantId,
      name: text(row.name) ?? row.name,
      category: row.category,
      description: text(row.description),
      bodyHtml: text(row.bodyHtml),
      variables: json(row.variables),
      industryScope: json(row.industryScope),
      pdcaGuidance: json(row.pdcaGuidance),
      defaultReviewIntervalMonths: row.defaultReviewIntervalMonths,
      isGlobal: false,
    })),
  });
}

async function copyInspectionTemplates(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  json: (value: unknown) => Prisma.InputJsonValue | typeof Prisma.JsonNull,
) {
  const rows = await tx.inspectionTemplate.findMany({ where: { tenantId: input.sourceTenantId } });
  const map = new Map<string, string>();
  for (const row of rows) {
    const created = await tx.inspectionTemplate.create({
      data: {
        tenantId: input.targetTenantId,
        name: text(row.name) ?? row.name,
        description: text(row.description),
        category: row.category,
        riskCategory: row.riskCategory,
        checklist: json(row.checklist),
        industryScope: json(row.industryScope),
        isGlobal: false,
      },
      select: { id: true },
    });
    map.set(row.id, created.id);
  }
  return map;
}

async function copyCourseTemplates(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const rows = await tx.courseTemplate.findMany({ where: { tenantId: input.sourceTenantId } });
  if (rows.length === 0) return;
  await tx.courseTemplate.createMany({
    data: rows.map((row) => ({
      tenantId: input.targetTenantId,
      courseKey: row.courseKey,
      title: text(row.title) ?? row.title,
      description: text(row.description),
      provider: row.provider,
      isRequired: row.isRequired,
      validityYears: row.validityYears,
      isGlobal: false,
      isActive: row.isActive,
    })),
  });
}

async function copyRoutines(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  json: (value: unknown) => Prisma.InputJsonValue | typeof Prisma.JsonNull,
  departmentMap: Map<string, string>,
) {
  const folders = await tx.routineFolder.findMany({ where: { tenantId: input.sourceTenantId } });
  const folderMap = new Map<string, string>();
  for (const folder of folders) {
    const created = await tx.routineFolder.create({
      data: { tenantId: input.targetTenantId, name: text(folder.name) ?? folder.name },
      select: { id: true },
    });
    folderMap.set(folder.id, created.id);
  }

  const templates = await tx.routineTemplate.findMany({ where: { tenantId: input.sourceTenantId } });
  const templateMap = new Map<string, string>();
  for (const row of templates) {
    const created = await tx.routineTemplate.create({
      data: {
        tenantId: input.targetTenantId,
        title: text(row.title) ?? row.title,
        description: text(row.description),
        category: row.category,
        content: json(row.content),
        legalReference: row.legalReference,
        isGlobal: false,
        isActive: row.isActive,
        industryScope: json(row.industryScope),
        createdBy: input.adminUserId,
      },
      select: { id: true },
    });
    templateMap.set(row.id, created.id);
  }

  const routines = await tx.routine.findMany({
    where: { tenantId: input.sourceTenantId },
    include: { departmentLinks: { select: { departmentId: true } } },
  });
  const globalTemplateIds = await globalIds(
    tx.routineTemplate,
    routines.map((row) => row.templateId),
  );
  const routineMap = new Map<string, string>();
  for (const row of routines) {
    const created = await tx.routine.create({
      data: {
        tenantId: input.targetTenantId,
        templateId: mappedOrGlobal(row.templateId, templateMap, globalTemplateIds),
        folderId: row.folderId ? (folderMap.get(row.folderId) ?? null) : null,
        documentKind: row.documentKind,
        title: text(row.title) ?? row.title,
        description: text(row.description),
        category: row.category,
        content: json(row.content),
        legalReference: row.legalReference,
        status: row.status,
        reviewIntervalMonths: row.reviewIntervalMonths,
        nextReviewAt: row.nextReviewAt,
        createdBy: input.adminUserId,
      },
      select: { id: true },
    });
    routineMap.set(row.id, created.id);
    const links = row.departmentLinks
      .map((link) => departmentMap.get(link.departmentId))
      .filter((id): id is string => Boolean(id));
    if (links.length > 0) {
      await tx.routineDepartment.createMany({
        data: links.map((departmentId) => ({ routineId: created.id, departmentId })),
      });
    }
  }
  return routineMap;
}

async function copyFormTemplates(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const rows = await tx.formTemplate.findMany({
    where: { tenantId: input.sourceTenantId },
    include: { fields: { orderBy: { order: "asc" } } },
  });
  for (const row of rows) {
    const accessType =
      row.accessType === "USERS" || row.accessType === "ROLES_AND_USERS" ? "ALL" : row.accessType;
    await tx.formTemplate.create({
      data: {
        tenantId: input.targetTenantId,
        title: text(row.title) ?? row.title,
        description: text(row.description),
        numberPrefix: row.numberPrefix,
        category: row.category,
        isActive: row.isActive,
        requiresSignature: row.requiresSignature,
        requiresApproval: row.requiresApproval,
        isRecurring: row.isRecurring,
        recurrenceRule: row.recurrenceRule,
        isGlobal: false,
        allowTenantDeletion: row.allowTenantDeletion,
        industryScope: jsonOrNull(row.industryScope, input.sourceName, input.targetName),
        allowAnonymousResponses: row.allowAnonymousResponses,
        accessType,
        allowedRoles: accessType === "ROLES" ? row.allowedRoles : null,
        allowedUsers: null,
        createdBy: input.adminUserId,
        fields: {
          create: row.fields.map((field) => ({
            fieldType: field.fieldType,
            label: text(field.label) ?? field.label,
            helpText: text(field.helpText),
            illustrationUrl: field.illustrationUrl,
            placeholder: text(field.placeholder),
            isRequired: field.isRequired,
            order: field.order,
            validation: field.validation,
            options: field.options,
            conditionalLogic: field.conditionalLogic,
          })),
        },
      },
    });
  }
  return rows.length;
}

async function copyChecklists(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  json: (value: unknown) => Prisma.InputJsonValue | typeof Prisma.JsonNull,
) {
  const rows = await tx.checklist.findMany({
    where: { tenantId: input.sourceTenantId },
    include: { sections: { orderBy: { sortOrder: "asc" }, include: { items: { orderBy: { sortOrder: "asc" } } } } },
  });
  for (const row of rows) {
    const access = row.access === "USERS" || row.access === "ROLES_AND_USERS" ? "ALL" : row.access;
    await tx.checklist.create({
      data: {
        tenantId: input.targetTenantId,
        title: text(row.title) ?? row.title,
        description: text(row.description),
        usageNote: text(row.usageNote),
        status: row.status,
        access,
        allowedRoles: access === "ROLES" ? json(row.allowedRoles) : Prisma.JsonNull,
        createdById: input.adminUserId,
        sections: {
          create: row.sections.map((section) => ({
            title: text(section.title) ?? section.title,
            sortOrder: section.sortOrder,
            items: {
              create: section.items.map((item) => ({
                prompt: text(item.prompt) ?? item.prompt,
                helpText: text(item.helpText),
                required: item.required,
                sortOrder: item.sortOrder,
              })),
            },
          })),
        },
      },
    });
  }
  return rows.length;
}

async function copySjaTemplates(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  adminName: string,
) {
  const rows = await tx.sjaTemplate.findMany({
    where: { tenantId: input.sourceTenantId },
    include: { hazards: { orderBy: { sortOrder: "asc" } } },
  });
  for (const row of rows) {
    await tx.sjaTemplate.create({
      data: {
        tenantId: input.targetTenantId,
        name: text(row.name) ?? row.name,
        description: text(row.description),
        workLocation: text(row.workLocation),
        isActive: row.isActive,
        electricalWorkType: row.electricalWorkType,
        workMethod: text(row.workMethod),
        requiredEquipment: text(row.requiredEquipment),
        requiredPpe: text(row.requiredPpe),
        personnelRequirements: text(row.personnelRequirements),
        safetyConditions: text(row.safetyConditions),
        requiresSecondPerson: row.requiresSecondPerson,
        requiredCourseKeys: row.requiredCourseKeys,
        createdById: input.adminUserId,
        createdByName: adminName,
        hazards: {
          create: row.hazards.map((hazard) => ({
            sortOrder: hazard.sortOrder,
            activity: text(hazard.activity) ?? hazard.activity,
            hazard: text(hazard.hazard) ?? hazard.hazard,
            consequence: text(hazard.consequence),
            probability: hazard.probability,
            severity: hazard.severity,
            measures: text(hazard.measures) ?? hazard.measures,
            responsibleName: text(hazard.responsibleName),
          })),
        },
      },
    });
  }
}

async function copyGoals(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  adminUserId: string,
) {
  const rows = await tx.goal.findMany({ where: { tenantId: input.sourceTenantId } });
  const map = new Map<string, string>();
  for (const row of rows) {
    const created = await tx.goal.create({
      data: {
        tenantId: input.targetTenantId,
        title: text(row.title) ?? row.title,
        description: text(row.description),
        category: row.category,
        targetValue: row.targetValue,
        currentValue: row.baseline,
        unit: row.unit,
        baseline: row.baseline,
        year: row.year,
        quarter: row.quarter,
        startDate: row.startDate,
        deadline: row.deadline,
        ownerId: adminUserId,
        status: "ACTIVE",
      },
      select: { id: true },
    });
    map.set(row.id, created.id);
  }
  return map;
}

async function copyRisks(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  refs: {
    adminUserId: string;
    inspectionMap: Map<string, string>;
    goalMap: Map<string, string>;
    routineMap: Map<string, string>;
  },
) {
  const assessments = await tx.riskAssessment.findMany({ where: { tenantId: input.sourceTenantId } });
  const assessmentMap = new Map<string, string>();
  for (const row of assessments) {
    const created = await tx.riskAssessment.create({
      data: {
        tenantId: input.targetTenantId,
        title: text(row.title) ?? row.title,
        assessmentYear: row.assessmentYear,
        createdBy: refs.adminUserId,
      },
      select: { id: true },
    });
    assessmentMap.set(row.id, created.id);
  }

  const risks = await tx.risk.findMany({
    where: { tenantId: input.sourceTenantId },
    include: {
      controls: true,
      trainingRequirements: true,
      routineLinks: { select: { routineId: true } },
    },
  });
  const globalInspectionIds = await globalIds(
    tx.inspectionTemplate,
    risks.map((risk) => risk.inspectionTemplateId),
  );
  const riskMap = new Map<string, string>();
  for (const row of risks) {
    const created = await tx.risk.create({
      data: {
        tenantId: input.targetTenantId,
        riskAssessmentId: row.riskAssessmentId
          ? (assessmentMap.get(row.riskAssessmentId) ?? null)
          : null,
        title: text(row.title) ?? row.title,
        context: text(row.context) ?? row.context,
        likelihood: row.likelihood,
        consequence: row.consequence,
        score: row.score,
        ownerId: refs.adminUserId,
        status: row.status,
        category: row.category,
        location: text(row.location),
        area: text(row.area),
        description: text(row.description),
        existingControls: text(row.existingControls),
        residualLikelihood: row.residualLikelihood,
        residualConsequence: row.residualConsequence,
        residualScore: row.residualScore,
        nextReviewDate: row.nextReviewDate,
        controlFrequency: row.controlFrequency,
        riskStatement: text(row.riskStatement),
        kpiId: row.kpiId ? (refs.goalMap.get(row.kpiId) ?? null) : null,
        inspectionTemplateId: mappedOrGlobal(row.inspectionTemplateId, refs.inspectionMap, globalInspectionIds),
        linkedProcess: text(row.linkedProcess),
        riskAppetite: text(row.riskAppetite),
        riskTolerance: text(row.riskTolerance),
        responseStrategy: row.responseStrategy,
        assessmentDate: row.assessmentDate,
        createdBy: refs.adminUserId,
      },
      select: { id: true },
    });
    riskMap.set(row.id, created.id);
    if (row.controls.length > 0) {
      await tx.riskControl.createMany({
        data: row.controls.map((control) => ({
          tenantId: input.targetTenantId,
          riskId: created.id,
          title: text(control.title) ?? control.title,
          description: text(control.description),
          controlType: control.controlType,
          status: control.status,
          effectiveness: "NOT_TESTED" as const,
          frequency: control.frequency,
          nextTestDate: control.nextTestDate,
          monitoringMethod: text(control.monitoringMethod),
        })),
      });
    }
    if (row.trainingRequirements.length > 0) {
      await tx.riskTrainingRequirement.createMany({
        data: row.trainingRequirements.map((requirement) => ({
          tenantId: input.targetTenantId,
          riskId: created.id,
          courseKey: requirement.courseKey,
          isMandatory: requirement.isMandatory,
          reason: text(requirement.reason),
        })),
      });
    }
    const routineLinks = row.routineLinks
      .map((link) => refs.routineMap.get(link.routineId))
      .filter((id): id is string => Boolean(id));
    if (routineLinks.length > 0) {
      await tx.riskRoutineLink.createMany({
        data: routineLinks.map((routineId) => ({ riskId: created.id, routineId })),
      });
    }
  }
  return riskMap;
}

async function copyMeasures(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  adminUserId: string,
  riskMap: Map<string, string>,
  goalMap: Map<string, string>,
) {
  if (riskMap.size === 0 && goalMap.size === 0) return;
  const or: Prisma.MeasureWhereInput[] = [];
  if (riskMap.size > 0) or.push({ riskId: { in: [...riskMap.keys()] } });
  if (goalMap.size > 0) or.push({ goalId: { in: [...goalMap.keys()] } });
  const rows = await tx.measure.findMany({
    where: {
      tenantId: input.sourceTenantId,
      incidentId: null,
      auditId: null,
      fireDrillId: null,
      mocId: null,
      OR: or,
    },
  });
  for (const row of rows) {
    const riskId = row.riskId ? (riskMap.get(row.riskId) ?? null) : null;
    const goalId = row.goalId ? (goalMap.get(row.goalId) ?? null) : null;
    if (!riskId && !goalId) continue;
    await tx.measure.create({
      data: {
        tenantId: input.targetTenantId,
        riskId,
        goalId,
        title: text(row.title) ?? row.title,
        description: text(row.description),
        dueAt: row.dueAt,
        responsibleId: adminUserId,
        status: "PENDING",
        category: row.category,
        followUpFrequency: row.followUpFrequency,
        costEstimate: row.costEstimate,
        benefitEstimate: row.benefitEstimate,
      },
    });
  }
}

async function copyNavigation(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const rows = await tx.navigationItem.findMany({ where: { tenantId: input.sourceTenantId } });
  if (rows.length === 0) return;
  await tx.navigationItem.createMany({
    data: rows.map((row) => ({
      tenantId: input.targetTenantId,
      key: row.key,
      label: text(row.label) ?? row.label,
      icon: row.icon,
      href: row.href,
      permission: row.permission,
      isSimpleMode: row.isSimpleMode,
      isActive: row.isActive,
      order: row.order,
      parentKey: row.parentKey,
    })),
  });
}

async function copyIncidentSubcategories(tx: Tx, sourceTenantId: string, targetTenantId: string) {
  const rows = await tx.incidentSubcategoryOption.findMany({ where: { tenantId: sourceTenantId } });
  if (rows.length === 0) return;
  await tx.incidentSubcategoryOption.createMany({
    data: rows.map((row) => ({
      tenantId: targetTenantId,
      incidentType: row.incidentType,
      industry: row.industry,
      key: row.key,
      label: row.label,
      isActive: row.isActive,
      sortOrder: row.sortOrder,
    })),
  });
}

async function copyCompetence(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const profiles = await tx.competenceProfile.findMany({
    where: { tenantId: input.sourceTenantId },
    include: { requirements: true },
  });
  const profileMap = new Map<string, string>();
  for (const profile of profiles) {
    const created = await tx.competenceProfile.create({
      data: {
        tenantId: input.targetTenantId,
        name: text(profile.name) ?? profile.name,
        description: text(profile.description),
        industry: profile.industry,
        isDefault: profile.isDefault,
        requirements: {
          create: profile.requirements.map((requirement) => ({
            courseKey: requirement.courseKey,
            requiredLevel: requirement.requiredLevel,
            priority: requirement.priority,
            legalRef: requirement.legalRef,
            notes: text(requirement.notes),
          })),
        },
      },
      select: { id: true },
    });
    profileMap.set(profile.id, created.id);
  }

  const statements = await tx.competenceStatement.findMany({
    where: { tenantId: input.sourceTenantId, userId: null },
  });
  if (statements.length === 0) return;
  await tx.competenceStatement.createMany({
    data: statements.map((row) => ({
      tenantId: input.targetTenantId,
      profileId: row.profileId ? (profileMap.get(row.profileId) ?? null) : null,
      dimension: row.dimension,
      statement: text(row.statement) ?? row.statement,
      sortOrder: row.sortOrder,
    })),
  });
}

async function copyBoardingTemplates(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const rows = await tx.boardingTemplate.findMany({
    where: { tenantId: input.sourceTenantId },
    include: { tasks: { orderBy: { sortOrder: "asc" } } },
  });
  for (const row of rows) {
    await tx.boardingTemplate.create({
      data: {
        tenantId: input.targetTenantId,
        name: text(row.name) ?? row.name,
        type: row.type,
        description: text(row.description),
        sourceKey: row.sourceKey,
        tasks: {
          create: row.tasks.map((task) => ({
            title: text(task.title) ?? task.title,
            description: text(task.description),
            assigneeRole: task.assigneeRole,
            daysOffset: task.daysOffset,
            sortOrder: task.sortOrder,
            category: task.category,
            isRequired: task.isRequired,
            legalRef: task.legalRef,
            sourceKey: task.sourceKey,
          })),
        },
      },
    });
  }
}

async function copyQms(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
  adminUserId: string,
  routineMap: Map<string, string>,
) {
  const rows = await tx.qmsProcess.findMany({
    where: { tenantId: input.sourceTenantId },
    include: { steps: { orderBy: { sortOrder: "asc" } }, outgoing: true },
  });
  const processMap = new Map<string, string>();
  for (const row of rows) {
    const created = await tx.qmsProcess.create({
      data: {
        tenantId: input.targetTenantId,
        sourceKey: row.sourceKey,
        name: text(row.name) ?? row.name,
        kind: row.kind,
        status: row.status,
        sortOrder: row.sortOrder,
        purpose: text(row.purpose),
        inputs: text(row.inputs),
        outputs: text(row.outputs),
        criteria: text(row.criteria),
        resources: text(row.resources),
        risksAndOpportunities: text(row.risksAndOpportunities),
        scopeReason: text(row.scopeReason),
        moduleHref: row.moduleHref,
        nextReviewAt: row.nextReviewAt,
        routineId: row.routineId ? (routineMap.get(row.routineId) ?? null) : null,
        createdById: adminUserId,
        steps: {
          create: row.steps.map((step) => ({
            tenantId: input.targetTenantId,
            sortOrder: step.sortOrder,
            title: text(step.title) ?? step.title,
            description: text(step.description),
          })),
        },
      },
      select: { id: true },
    });
    processMap.set(row.id, created.id);
  }
  const links = rows.flatMap((row) => row.outgoing);
  const data = links.flatMap((link) => {
    const fromProcessId = processMap.get(link.fromProcessId);
    const toProcessId = processMap.get(link.toProcessId);
    if (!fromProcessId || !toProcessId) return [];
    return [{ tenantId: input.targetTenantId, fromProcessId, toProcessId }];
  });
  if (data.length > 0) {
    await tx.qmsProcessLink.createMany({ data });
  }
}

async function copyHandbook(
  tx: Tx,
  input: CopyInput,
  text: (value: string | null | undefined) => string | null,
) {
  const handbook = await tx.hmsHandbook.findUnique({
    where: { tenantId: input.sourceTenantId },
    include: {
      branding: true,
      versions: {
        include: { sections: { orderBy: { sortOrder: "asc" } } },
      },
    },
  });
  if (!handbook) return false;

  const versions = handbook.versions.filter(
    (version) => version.status !== "ARCHIVED" || version.id === handbook.currentVersionId,
  );
  if (versions.length === 0 && !handbook.branding) return false;

  const createdHandbook = await tx.hmsHandbook.create({
    data: { tenantId: input.targetTenantId },
    select: { id: true },
  });

  let currentVersionId: string | null = null;
  for (const version of versions) {
    const createdVersion = await tx.handbookVersion.create({
      data: {
        handbookId: createdHandbook.id,
        version: version.version,
        status: version.status,
        changeNote:
          version.id === handbook.currentVersionId
            ? [`Kopiert fra «${input.sourceName}».`, text(version.changeNote)].filter(Boolean).join(" ")
            : text(version.changeNote),
        publishedAt: version.publishedAt,
        basedOnTemplateId: version.basedOnTemplateId,
      },
      select: { id: true },
    });
    if (version.id === handbook.currentVersionId) currentVersionId = createdVersion.id;
    const sectionRows = version.sections.map((section) => ({
      id: section.id,
      parentId: section.parentId,
      section,
    }));
    await copyTree(sectionRows, async (row, parentId) => {
      const section = row.section;
      const created = await tx.handbookSection.create({
        data: {
          versionId: createdVersion.id,
          parentId,
          sectionKey: section.sectionKey,
          sectionNumber: section.sectionNumber,
          title: text(section.title) ?? section.title,
          content: text(section.content) ?? section.content,
          legalRef: section.legalRef,
          category: section.category,
          sortOrder: section.sortOrder,
          isEnabled: section.isEnabled,
          externalRef: text(section.externalRef),
          moduleLink: section.moduleLink,
        },
        select: { id: true },
      });
      return created.id;
    });
  }

  if (currentVersionId) {
    await tx.hmsHandbook.update({
      where: { id: createdHandbook.id },
      data: { currentVersionId },
    });
  }

  if (handbook.branding) {
    await tx.handbookBranding.create({
      data: {
        handbookId: createdHandbook.id,
        logoUrl: handbook.branding.logoUrl,
        headerText: text(handbook.branding.headerText),
        footerText: text(handbook.branding.footerText),
        primaryColor: handbook.branding.primaryColor,
      },
    });
  }

  return true;
}

async function copyRegulatorySetup(
  tx: Tx,
  input: CopyInput,
  json: (value: unknown) => Prisma.InputJsonValue | typeof Prisma.JsonNull,
) {
  const activity = await tx.tenantActivityProfile.findUnique({
    where: { tenantId: input.sourceTenantId },
  });
  if (activity) {
    await tx.tenantActivityProfile.create({
      data: {
        tenantId: input.targetTenantId,
        answers: json(activity.answers) ?? {},
        activeActivities: json(activity.activeActivities) ?? [],
        completedAt: activity.completedAt,
      },
    });
  }

  const regulatory = await tx.tenantRegulatoryProfile.findUnique({
    where: { tenantId: input.sourceTenantId },
  });
  if (regulatory) {
    await tx.tenantRegulatoryProfile.create({
      data: {
        tenantId: input.targetTenantId,
        generatedAt: regulatory.generatedAt,
        requirements: json(regulatory.requirements) ?? [],
      },
    });
  }

  const overrides = await tx.tenantRequirementOverride.findMany({
    where: { tenantId: input.sourceTenantId },
  });
  if (overrides.length === 0) return;
  await tx.tenantRequirementOverride.createMany({
    data: overrides.map((row) => ({
      tenantId: input.targetTenantId,
      regulatoryRequirementId: row.regulatoryRequirementId,
      customTitle: row.customTitle,
      customDescription: row.customDescription,
      customLegalBasis: row.customLegalBasis,
      manualStatus: row.manualStatus,
      statusNote: row.statusNote,
      documentUrl: row.documentUrl,
      documentName: row.documentName,
      isCustomRequirement: row.isCustomRequirement,
    })),
  });
}

async function globalIds(
  model: { findMany: (args: { where: { id: { in: string[] }; tenantId: null }; select: { id: true } }) => Promise<{ id: string }[]> },
  ids: Array<string | null>,
) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Set<string>();
  const rows = await model.findMany({
    where: { id: { in: unique }, tenantId: null },
    select: { id: true },
  });
  return new Set(rows.map((row) => row.id));
}

function mappedOrGlobal(
  id: string | null,
  mapped: Map<string, string>,
  globals: Set<string>,
): string | null {
  if (!id) return null;
  if (mapped.has(id)) return mapped.get(id) ?? null;
  if (globals.has(id)) return id;
  return null;
}
