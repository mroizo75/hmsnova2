"use server";

import { prisma } from "@/lib/db";
import { getAuthContext } from "@/lib/server-authorization";
import { canAccessPersonnelFile } from "@/features/personnel/lib/personnel-categories";
import { isLeaderScopedRole } from "@/features/personnel/lib/leader-scope";
import { canViewEmployee, leaderEmployeeWhere } from "@/server/lib/leader-employees";
import type { EmergencyRosterEmployee } from "@/features/personnel/lib/emergency-roster";
import { isHrDocumentCategory } from "@/lib/document-module-scope";
import { matchesIndustryScope } from "@/lib/industry-scope";

export type PersonnelEmployeeRow = {
  userId: string;
  name: string | null;
  email: string;
  department: string | null;
  position: string | null;
  employmentType: "FAST" | "MIDLERTIDIG" | "SKOLEUNGDOM";
  documentCount: number;
  expiredCount: number;
};

export type PersonnelDocumentRow = {
  id: string;
  category: string;
  title: string;
  fileName: string;
  mime: string;
  fileSize: number;
  legalRef: string | null;
  retainUntil: string | null;
  notes: string | null;
  createdAt: string;
  uploadedBy: { id: string; name: string | null };
};

export type NextOfKinRow = {
  name: string;
  relation: string | null;
  phone: string | null;
};

export type HrProfileRow = {
  nationality: string | null;
  languages: string[];
  hrNotes: string | null;
  startedAt: string | null;
  dateOfBirth: string | null;
  employmentType: "FAST" | "MIDLERTIDIG" | "SKOLEUNGDOM";
  temporaryBasis: "MIDLERTIDIG_KARAKTER" | "VIKARIAT" | "PRAKSIS" | "ARBEIDSMARKEDSTILTAK" | "IDRETT" | null;
  employmentEndsAt: string | null;
  employeeNumber: string | null;
  phone: string | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  position: string | null;
  nextOfKin: NextOfKinRow[];
  canReadHrNotes: boolean;
};

export type PersonnelFolder = {
  userId: string;
  name: string | null;
  email: string;
  department: string | null;
  departmentId: string | null;
  managerId: string | null;
  position: string | null;
  documents: PersonnelDocumentRow[];
  hrProfile: HrProfileRow | null;
};

function serializeDoc(doc: {
  id: string;
  category: string;
  title: string;
  fileName: string;
  mime: string;
  fileSize: number;
  legalRef: string | null;
  retainUntil: Date | null;
  notes: string | null;
  createdAt: Date;
  uploadedBy: { id: string; name: string | null };
}): PersonnelDocumentRow {
  return {
    id: doc.id,
    category: doc.category,
    title: doc.title,
    fileName: doc.fileName,
    mime: doc.mime,
    fileSize: doc.fileSize,
    legalRef: doc.legalRef,
    retainUntil: doc.retainUntil ? doc.retainUntil.toISOString() : null,
    notes: doc.notes,
    createdAt: doc.createdAt.toISOString(),
    uploadedBy: doc.uploadedBy,
  };
}

function parseLanguages(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export async function fetchPersonnelEmployees(): Promise<PersonnelEmployeeRow[]> {
  const auth = await getAuthContext();
  if (!auth) return [];

  const canAll = auth.permissions.canReadAllPersonnelFiles;
  const canDept = auth.permissions.canReadDepartmentPersonnelFiles && auth.departmentId;
  const leaderScope = isLeaderScopedRole(auth.role);
  if (!canAll && !canDept && !leaderScope) return [];

  const memberships = await prisma.userTenant.findMany({
    where: {
      tenantId: auth.tenantId,
      isExternalConsultant: false,
      ...(leaderScope
        ? await leaderEmployeeWhere(auth.tenantId, auth.userId, auth.departmentId)
        : canAll
          ? {}
          : { departmentId: auth.departmentId }),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      orgDepartment: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const counts = await prisma.personnelDocument.groupBy({
    by: ["userId"],
    where: { tenantId: auth.tenantId },
    _count: { id: true },
  });

  const expired = await prisma.personnelDocument.groupBy({
    by: ["userId"],
    where: { tenantId: auth.tenantId, retainUntil: { lt: new Date() } },
    _count: { id: true },
  });

  const countMap = new Map(counts.map((c) => [c.userId, c._count.id]));
  const expiredMap = new Map(expired.map((c) => [c.userId, c._count.id]));

  return memberships.map((m) => ({
    userId: m.user.id,
    name: m.user.name,
    email: m.user.email,
    department: m.orgDepartment?.name ?? m.department,
    position: m.position,
    employmentType: m.employmentType,
    documentCount: countMap.get(m.user.id) ?? 0,
    expiredCount: expiredMap.get(m.user.id) ?? 0,
  }));
}

export async function fetchEmergencyRoster(): Promise<{
  tenantName: string;
  logoUrl: string | null;
  orgNumber: string | null;
  address: string | null;
  scopeLabel: string;
  employees: EmergencyRosterEmployee[];
} | null> {
  const auth = await getAuthContext();
  if (!auth) return null;

  const canAll = auth.permissions.canReadAllPersonnelFiles;
  const canDept = auth.permissions.canReadDepartmentPersonnelFiles && auth.departmentId;
  const leaderScope = isLeaderScopedRole(auth.role);
  if (!canAll && !canDept && !leaderScope) return null;

  const [tenant, memberships] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: auth.tenantId },
      select: { name: true, logoUrl: true, orgNumber: true, address: true },
    }),
    prisma.userTenant.findMany({
      where: {
        tenantId: auth.tenantId,
        isExternalConsultant: false,
        ...(leaderScope
          ? await leaderEmployeeWhere(auth.tenantId, auth.userId, auth.departmentId)
          : canAll
            ? {}
            : { departmentId: auth.departmentId }),
      },
      select: {
        phone: true,
        position: true,
        department: true,
        user: { select: { name: true, email: true, phone: true } },
        orgDepartment: { select: { name: true } },
        nextOfKin: {
          orderBy: { sortOrder: "asc" },
          select: { name: true, relation: true, phone: true },
        },
      },
    }),
  ]);

  return {
    tenantName: tenant?.name ?? "Bedrift",
    logoUrl: tenant?.logoUrl ?? null,
    orgNumber: tenant?.orgNumber ?? null,
    address: tenant?.address ?? null,
    scopeLabel: leaderScope || !canAll ? "Ansatte du har ansvar for" : "Alle ansatte",
    employees: memberships.map((membership) => ({
      name: membership.user.name ?? membership.user.email,
      phone: membership.phone?.trim() || membership.user.phone?.trim() || null,
      department: membership.orgDepartment?.name ?? membership.department,
      position: membership.position,
      nextOfKin: membership.nextOfKin,
    })),
  };
}

export async function fetchPersonnelFolder(userId: string): Promise<PersonnelFolder | null> {
  const auth = await getAuthContext();
  if (!auth) return null;

  const membership = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId, tenantId: auth.tenantId } },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          address: true,
          postalCode: true,
          city: true,
        },
      },
      orgDepartment: { select: { name: true } },
      hrProfile: true,
      nextOfKin: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!membership) return null;

  const isDirectManager = membership.managerId === auth.userId;
  const allowed = isLeaderScopedRole(auth.role)
    ? await canViewEmployee({
        tenantId: auth.tenantId,
        viewerId: auth.userId,
        role: auth.role,
        employeeId: userId,
        departmentId: auth.departmentId,
      })
    : canAccessPersonnelFile({
        viewerId: auth.userId,
        employeeId: userId,
        canReadOwn: auth.permissions.canReadOwnPersonnelFile,
        canReadAll: auth.permissions.canReadAllPersonnelFiles,
        canReadDepartment: auth.permissions.canReadDepartmentPersonnelFiles,
        viewerDepartmentId: auth.departmentId,
        employeeDepartmentId: membership.departmentId,
      });
  if (!allowed) return null;

  const documents = await prisma.personnelDocument.findMany({
    where: { tenantId: auth.tenantId, userId },
    include: { uploadedBy: { select: { id: true, name: true } } },
    orderBy: [{ category: "asc" }, { createdAt: "desc" }],
  });

  const canReadHrNotes = auth.permissions.canReadHrNotes;
  const isSelf = auth.userId === userId;
  const canSeePersonalDetails = canReadHrNotes || isSelf || isDirectManager;

  return {
    userId: membership.user.id,
    name: membership.user.name,
    email: membership.user.email,
    department: membership.orgDepartment?.name ?? membership.department,
    departmentId: membership.departmentId,
    managerId: membership.managerId,
    position: membership.position,
    documents: documents.map(serializeDoc),
    hrProfile: {
      nationality: canSeePersonalDetails || auth.permissions.canReadAllPersonnelFiles ? membership.hrProfile?.nationality ?? null : null,
      languages:
        canSeePersonalDetails || auth.permissions.canReadDepartmentPersonnelFiles
          ? parseLanguages(membership.hrProfile?.languages)
          : [],
      hrNotes: canReadHrNotes ? membership.hrProfile?.hrNotes ?? null : null,
      startedAt: membership.hrProfile?.startedAt?.toISOString() ?? null,
      dateOfBirth: canSeePersonalDetails ? membership.hrProfile?.dateOfBirth?.toISOString() ?? null : null,
      employmentType: membership.employmentType,
      temporaryBasis: membership.temporaryBasis,
      employmentEndsAt: membership.employmentEndsAt?.toISOString() ?? null,
      employeeNumber: membership.employeeNumber,
      phone: membership.phone || membership.user.phone,
      address: canSeePersonalDetails ? membership.user.address : null,
      postalCode: canSeePersonalDetails ? membership.user.postalCode : null,
      city: canSeePersonalDetails ? membership.user.city : null,
      position: membership.position,
      nextOfKin:
        canSeePersonalDetails
          ? membership.nextOfKin.map((kin) => ({
              name: kin.name,
              relation: kin.relation,
              phone: kin.phone,
            }))
          : [],
      canReadHrNotes,
    },
  };
}

export type HrPersonnelTemplate = {
  id: string;
  name: string;
  description: string | null;
};

export async function fetchHrDocumentTemplates(): Promise<HrPersonnelTemplate[]> {
  const auth = await getAuthContext();
  if (!auth) return [];

  const tenant = await prisma.tenant.findUnique({
    where: { id: auth.tenantId },
    select: { industry: true },
  });
  const industry = tenant?.industry ?? null;

  const templates = await prisma.documentTemplate.findMany({
    where: {
      OR: [{ tenantId: auth.tenantId, isGlobal: false }, { tenantId: null, isGlobal: true }],
    },
    select: { id: true, name: true, description: true, category: true, industryScope: true, tenantId: true },
    orderBy: [{ isGlobal: "asc" }, { name: "asc" }],
  });

  const hrTemplates = templates.filter(
    (template) =>
      isHrDocumentCategory(template.category) &&
      (template.tenantId === auth.tenantId || matchesIndustryScope(template.industryScope, industry)),
  );

  const seen = new Set<string>();
  const unique: HrPersonnelTemplate[] = [];
  for (const template of hrTemplates) {
    if (seen.has(template.name)) continue;
    seen.add(template.name);
    unique.push({ id: template.id, name: template.name, description: template.description });
  }
  return unique;
}

export type PersonnelReviewRow = {
  id: string;
  scheduledDate: string;
  status: string;
  reviewerName: string | null;
  kind: string;
  templateKey: string | null;
};

export type PersonnelCompetenceRow = {
  id: string;
  dimension: "KUNNSKAP" | "FERDIGHET" | "EVNE" | "HOLDNING";
  statement: string;
  level: "MANGLER" | "DELVIS" | "INNFRIDD" | null;
  comment: string | null;
  reviewId: string | null;
};

export type PersonnelDevelopment = {
  reviews: PersonnelReviewRow[];
  statements: PersonnelCompetenceRow[];
  canCreateReview: boolean;
  canEditCompetence: boolean;
  hasProfileStatements: boolean;
};

export async function fetchPersonnelDevelopment(userId: string): Promise<PersonnelDevelopment | null> {
  const auth = await getAuthContext();
  if (!auth) return null;

  const membership = await prisma.userTenant.findUnique({
    where: { userId_tenantId: { userId, tenantId: auth.tenantId } },
    select: { departmentId: true, managerId: true },
  });
  if (!membership) return null;

  const isDirectManager = membership.managerId === auth.userId;
  const allowed = isLeaderScopedRole(auth.role)
    ? await canViewEmployee({
        tenantId: auth.tenantId,
        viewerId: auth.userId,
        role: auth.role,
        employeeId: userId,
        departmentId: auth.departmentId,
      })
    : canAccessPersonnelFile({
        viewerId: auth.userId,
        employeeId: userId,
        canReadOwn: auth.permissions.canReadOwnPersonnelFile,
        canReadAll: auth.permissions.canReadAllPersonnelFiles,
        canReadDepartment: auth.permissions.canReadDepartmentPersonnelFiles,
        viewerDepartmentId: auth.departmentId,
        employeeDepartmentId: membership.departmentId,
      });
  if (!allowed) return null;

  const [reviews, statements, profileStatementCount] = await Promise.all([
    prisma.employeeReview.findMany({
      where: { tenantId: auth.tenantId, employeeId: userId },
      include: { reviewer: { select: { name: true, email: true } } },
      orderBy: { scheduledDate: "desc" },
    }),
    prisma.competenceStatement.findMany({
      where: { tenantId: auth.tenantId, userId },
      include: {
        ratings: {
          where: { userId },
          select: { level: true, comment: true, reviewId: true },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.competenceStatement.count({
      where: {
        tenantId: auth.tenantId,
        userId: null,
        profile: { users: { some: { userId, tenantId: auth.tenantId } } },
      },
    }),
  ]);

  return {
    reviews: reviews.map((review) => ({
      id: review.id,
      scheduledDate: review.scheduledDate.toISOString(),
      status: review.status,
      reviewerName: review.reviewer.name ?? review.reviewer.email,
      kind: review.kind,
      templateKey: review.templateKey,
    })),
    statements: statements.map((row) => ({
      id: row.id,
      dimension: row.dimension,
      statement: row.statement,
      level: row.ratings[0]?.level ?? null,
      comment: row.ratings[0]?.comment ?? null,
      reviewId: row.ratings[0]?.reviewId ?? null,
    })),
    canCreateReview: auth.permissions.canCreateEmployeeReviews,
    canEditCompetence:
      auth.permissions.canCreateEmployeeReviews || auth.permissions.canReadHrNotes,
    hasProfileStatements: profileStatementCount > 0,
  };
}

export async function fetchMyPersonnelFolder(): Promise<PersonnelFolder | null> {
  const auth = await getAuthContext();
  if (!auth) return null;
  return fetchPersonnelFolder(auth.userId);
}
