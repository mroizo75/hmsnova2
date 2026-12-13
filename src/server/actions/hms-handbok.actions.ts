"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPermissions } from "@/lib/permissions";
import { AuditLog } from "@/lib/audit-log";
import { notifyUsersByRoles } from "@/server/actions/notification.actions";
import type { HandbookVersionStatus } from "@prisma/client";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import {
  DEFAULT_HR_SECTIONS,
  DEFAULT_KS_SECTIONS,
  handbookVariablesFromTenant,
  isUntouchedHandbookStub,
  minimumHandbookSectionHtml,
  replaceTemplateVariables,
} from "@/lib/handbook-templates";
import {
  isFrimurerlogeIndustry,
  isReplaceableLodgeDraft,
  lodgeHandbookSection,
} from "@/lib/frimurerloge-handbook";
import { BRANSJE_MODULES } from "@/lib/bransje-modules";
import { canonicalHandbookCategory, type HandbookPart } from "@/lib/handbook-parts";
import {
  chapterKeyForSection,
  handbookSectionNumber,
  handbookSectionSort,
  nextCustomSectionNumber,
  sortOrderAfter,
  STANDARD_HANDBOOK_OUTLINE,
} from "@/lib/handbook-outline";
import {
  createCustomSectionKey,
  isCustomHandbookSection,
  plainTextToHandbookHtml,
} from "@/lib/handbook-section-order";
import { repairDashboardRoute } from "@/lib/legal-link-repair";

// ── Standard seksjoner (IK-HMS § 5, AML kap. 3) ─────────────────────────────

const DEFAULT_SECTIONS = [
  {
    sectionKey: "s1",
    sectionNumber: "1",
    title: "HMS-policy og mål",
    content: "<p>Bedriftens overordnede HMS-policy, konkrete mål for helse, miljø og sikkerhet, og hvordan disse følges opp. Målene skal være målbare og gjennomgås minimum årlig.</p>",
    legalRef: "IK-HMS § 5 nr. 4, AML § 3-1",
    sortOrder: 1,
    moduleLink: null,
  },
  {
    sectionKey: "s2",
    sectionNumber: "2",
    title: "Organisasjon, roller og ansvar",
    content: "<p>Daglig leder, HMS-ansvarlig, verneombud, brannvernleder og organisasjonskart. Oversikt over hvordan ansvar, oppgaver og myndighet for HMS-arbeidet er fordelt.</p>",
    legalRef: "IK-HMS § 5 nr. 5, AML § 3-1, § 6-1, § 6-2",
    sortOrder: 2,
    moduleLink: "/dashboard/organisasjonskart",
  },
  {
    sectionKey: "s2b",
    sectionNumber: "3",
    title: "Medvirkning og HMS-organisering",
    content: "<p>Hvordan ansatte medvirker i HMS-arbeidet. Verneombudets rolle, arbeidsmiljøutvalg (AMU) der det er påkrevd, og prosesser for at samlet kunnskap og erfaring utnyttes i HMS-arbeidet.</p>",
    legalRef: "IK-HMS § 5 nr. 3, AML § 6-1, § 6-2, § 7-1, § 7-2",
    sortOrder: 3,
    moduleLink: "/dashboard/meetings",
  },
  {
    sectionKey: "s2c",
    sectionNumber: "4",
    title: "Gjeldende lover og forskrifter",
    content: "<p>Oversikt over de lover og forskrifter i HMS-lovgivningen som gjelder for virksomheten, med særlig fokus på krav som er av spesiell viktighet for bedriftens bransje og aktiviteter.</p>",
    legalRef: "IK-HMS § 5 nr. 1",
    sortOrder: 4,
    moduleLink: "/dashboard/juridisk-register",
  },
  {
    sectionKey: "s3",
    sectionNumber: "5",
    title: "Risikostyring",
    content: "<p>Prinsipp for risikostyring, metode for risikovurdering og tiltaksstyring.</p>",
    legalRef: "IK-HMS § 5 nr. 6, AML § 3-1",
    sortOrder: 5,
    moduleLink: "/dashboard/risks",
  },
  {
    sectionKey: "s4",
    sectionNumber: "6",
    title: "Avvik, hendelser og forbedring",
    content: "<p>Avviksprosess, alvorlige hendelser, trendanalyse og RUH-rapportering. Meldeplikt til Arbeidstilsynet og politi ved alvorlige personskader og dødsfall.</p>",
    legalRef: "AML § 5-1, § 5-2, § 5-3, IK-HMS § 5 nr. 7",
    sortOrder: 6,
    moduleLink: "/dashboard/incidents",
  },
  {
    sectionKey: "s5",
    sectionNumber: "7",
    title: "Kompetanse og opplæring",
    content: "<p>Kompetansekartlegging, påkrevd opplæring, opplæringsplan for nyansatte og dokumentasjon av gjennomført opplæring.</p>",
    legalRef: "AML § 3-2, IK-HMS § 5 nr. 2",
    sortOrder: 7,
    moduleLink: "/dashboard/training",
  },
  {
    sectionKey: "s6",
    sectionNumber: "8",
    title: "Operasjonell kontroll",
    content: "<p>Bransje-spesifikke prosedyrer, SJA og daglige kontroller.</p>",
    legalRef: "AML § 3-1, IK-HMS § 5 nr. 7",
    sortOrder: 8,
    moduleLink: "/dashboard/sja",
  },
  {
    sectionKey: "s7",
    sectionNumber: "9",
    title: "Brannvern og beredskap",
    content: "<p>Brannvernorganisering, slokkeutstyr, evakueringsplan og øvelser.</p>",
    legalRef: "Brann- og eksplosjonsvernloven § 13, forskrift om brannforebygging § 12",
    sortOrder: 9,
    moduleLink: "/dashboard/fire-drills",
  },
  {
    sectionKey: "s8",
    sectionNumber: "10",
    title: "Vernerunder og løpende internkontroll",
    content: "<p>Frekvens, sjekklister, funn og oppfølging av vernerunder.</p>",
    legalRef: "AML § 6-2, IK-HMS § 5 nr. 7",
    sortOrder: 10,
    moduleLink: "/dashboard/inspections",
  },
  {
    sectionKey: "s9",
    sectionNumber: "11",
    title: "Ledelsens gjennomgang",
    content: "<p>Frekvens, deltakere, innhold og beslutninger fra ledelsens gjennomgang.</p>",
    legalRef: "IK-HMS § 5 nr. 8, ISO 45001 kap. 9.3",
    sortOrder: 11,
    moduleLink: "/dashboard/management-reviews",
  },
  {
    sectionKey: "s10",
    sectionNumber: "12",
    title: "Dokumentstyring og systemkontroll",
    content: "<p>Versjonskontroll, tilgang, arkivering og styrende dokumenter.</p>",
    legalRef: "IK-HMS § 5 nr. 2",
    sortOrder: 12,
    moduleLink: "/dashboard/documents",
  },
  {
    sectionKey: "s11",
    sectionNumber: "13",
    title: "Arbeidsmiljø – fysisk og psykososialt",
    content: "<p>Kartlegging av fysisk og psykososialt arbeidsmiljø, medarbeiderundersøkelser, varsling og sykefravær. Systemet for psykososialt arbeidsmiljø gir oversikt over trivsel, arbeidsmiljøundersøkelser og oppfølging.</p>",
    legalRef: "AML § 4-1, § 4-3, Varslerloven § 2",
    sortOrder: 13,
    moduleLink: "/dashboard/wellbeing",
  },
  {
    sectionKey: "s11b",
    sectionNumber: "14",
    title: "Varsling av kritikkverdige forhold",
    content: "<p>Varslingsrutiner, intern varslingskanal, behandlingsprosess for varsler og vern av varslere. Alle ansatte skal ha tilgang til informasjon om hvordan varsling foregår.</p>",
    legalRef: "AML § 2 A-1 til § 2 A-7, Varslerloven",
    sortOrder: 14,
    moduleLink: "/dashboard/whistleblowing",
  },
  {
    sectionKey: "s12",
    sectionNumber: "15",
    title: "Ytre miljø og avfall",
    content: "<p>Miljørisiko, avfallshåndtering, kjemikaliehåndtering og beredskap. Farlig avfall, inkludert kjølevæske, skal deklareres før levering til godkjent mottak.</p>",
    legalRef: "Forurensningsloven, avfallsforskriften kap. 11, AML § 4-5",
    sortOrder: 15,
    moduleLink: "/dashboard/environment",
  },
  {
    sectionKey: "s13",
    sectionNumber: "16",
    title: "Årshjul for HMS-aktiviteter",
    content: "<p>Planlagte HMS-aktiviteter gjennom året med ansvarlige og frister.</p>",
    legalRef: "IK-HMS § 5 nr. 8",
    sortOrder: 16,
    moduleLink: "/dashboard/annual-hms-plan",
  },
  {
    sectionKey: "s14",
    sectionNumber: "17",
    title: "Intern revisjon og systemevaluering",
    content: "<p>Formål, gjennomføring, rapportering og oppfølging av internrevisjoner.</p>",
    legalRef: "IK-HMS § 5 nr. 8, ISO 45001 kap. 9.2",
    sortOrder: 17,
    moduleLink: "/dashboard/audits",
  },
  {
    sectionKey: "s15",
    sectionNumber: "18",
    title: "Rutiner og prosedyrer",
    content: "<p>Oversikt over bedriftens styrende rutiner og instrukser, med lesebekreftelse og gjennomgangspåminnelser. Rutinene kobles til relevante lovkrav og oppdateres ved behov.</p>",
    legalRef: "IK-HMS § 5 nr. 5, AML § 3-1",
    sortOrder: 18,
    moduleLink: "/dashboard/rutiner",
  },
] as const;

// ── Typer ───────────────────────────────────────────────────────────────────

export type HandbookSignaturePublic = {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string;
  signedAt: Date | string;
  comment: string | null;
};

export type HandbookSectionData = {
  id: string;
  sectionKey: string;
  sectionNumber: string;
  title: string;
  content: string;
  legalRef: string | null;
  category: string;
  sortOrder: number;
  isEnabled: boolean;
  externalRef: string | null;
  moduleLink: string | null;
  children: HandbookSectionData[];
};

export type HandbookVersionData = {
  id: string;
  version: string;
  status: HandbookVersionStatus;
  changeNote: string | null;
  approvedByName: string | null;
  approvedAt: Date | string | null;
  publishedAt: Date | string | null;
  createdAt: Date | string;
  signatureCount: number;
  totalEmployees: number;
  sections: HandbookSectionData[];
};

export type HandbookData = {
  id: string;
  tenantId: string;
  lastReviewedAt: Date | string | null;
  reviewedByName: string | null;
  currentVersion: HandbookVersionData | null;
  signatures: HandbookSignaturePublic[];
  createdAt: Date | string;
  updatedAt: Date | string;
};

export type AnnualPlanProgress = {
  year: number;
  totalSteps: number;
  completedSteps: number;
  steps: Array<{
    key: string;
    title: string;
    category: string;
    completed: boolean;
    completedAt: string | null;
  }>;
};

export type LegalRequirementForHandbook = {
  id: string;
  title: string;
  legalBasis: string;
  sourceUrl: string | null;
  hmsNovaRoute: string | null;
  severity: string;
  status: "COMPLIANT" | "PARTIAL" | "MISSING" | "NOT_APPLICABLE";
  isCustom?: boolean;
  hasOverride?: boolean;
};

export type HandbookParticipationMeeting = {
  id: string;
  title: string;
  type: string;
  status: string;
  scheduledDate: string;
};

export type HandbookWasteDelivery = {
  id: string;
  wasteType: string;
  customType: string | null;
  amountKg: number;
  deliveredAt: string;
  declarationNumber: string;
  recipient: string;
};

export type LiveHandbookStats = {
  activeRiskAssessments: number;
  activeRoutines: number;
  openIncidentsLast30d: number;
  activeTrainings: number;
  lastIncidentAt: Date | string | null;
  lastRiskReviewAt: Date | string | null;
  lastRoutineReviewAt: Date | string | null;
  annualPlanProgress: AnnualPlanProgress | null;
  legalRequirements: LegalRequirementForHandbook[];
  participationMeetings: HandbookParticipationMeeting[];
  wasteDeliveries: HandbookWasteDelivery[];
};

// ── Hjelpefunksjoner ─────────────────────────────────────────────────────────

function handbookSeedVariables(tenant: {
  name: string;
  orgNumber: string | null;
  industry: string | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  contactPerson: string | null;
} | null) {
  const industry = tenant?.industry ?? null;
  return handbookVariablesFromTenant({
    name: tenant?.name ?? "",
    orgNumber: tenant?.orgNumber,
    industry,
    industryLabel: industry ? BRANSJE_MODULES[industry]?.label : null,
    address: tenant?.address,
    postalCode: tenant?.postalCode,
    city: tenant?.city,
    contactPerson: tenant?.contactPerson,
  });
}

async function getOrCreateHandbook(tenantId: string) {
  const existing = await prisma.hmsHandbook.findUnique({
    where: { tenantId },
    include: {
      versions: {
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (existing) {
    await seedDefaultVersion(existing.id, tenantId);
    // Patch: sett moduleLink for s2c-seksjoner som mangler den
    await prisma.handbookSection.updateMany({
      where: {
        sectionKey: "s2c",
        moduleLink: null,
        version: { handbook: { tenantId } },
      },
      data: { moduleLink: "/dashboard/juridisk-register" },
    });
    await prisma.handbookSection.updateMany({
      where: {
        sectionKey: "s2b",
        moduleLink: null,
        version: { handbook: { tenantId } },
      },
      data: { moduleLink: "/dashboard/meetings" },
    });
    await prisma.handbookSection.updateMany({
      where: {
        sectionKey: "s12",
        OR: [{ moduleLink: null }, { moduleLink: "/dashboard/chemicals" }],
        version: { handbook: { tenantId } },
      },
      data: { moduleLink: "/dashboard/environment" },
    });
    await prisma.handbookSection.updateMany({
      where: {
        sectionKey: "ks-leverandor",
        moduleLink: null,
        version: { handbook: { tenantId } },
      },
      data: { moduleLink: "/dashboard/leverandorer" },
    });
    return existing;
  }

  const handbook = await prisma.hmsHandbook.create({
    data: { tenantId },
  });

  await seedDefaultVersion(handbook.id, tenantId);
  return handbook;
}

async function seedDefaultVersion(handbookId: string, tenantId: string) {
  let version = await prisma.handbookVersion.findFirst({
    where: { handbookId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  if (!version) {
    version = await prisma.handbookVersion.create({
      data: {
        handbookId,
        version: "1.0",
        status: "DRAFT",
        changeNote: "Første versjon – standardseksjoner opprettet",
      },
      select: { id: true },
    });

    await prisma.hmsHandbook.update({
      where: { id: handbookId },
      data: { currentVersionId: version.id },
    });
  }

  await ensureMissingDefaultSections(version.id, tenantId);
  await upgradeUntouchedHandbookStubs(version.id, tenantId);
}

/** Fyller HMS-håndboken med minstekrav-tekst. Kalles ved registrering og ved første åpning. */
export async function ensureTenantHandbook(tenantId: string) {
  await getOrCreateHandbook(tenantId);
}

/** Legger inn manglende standardkapitler uten å overskrive eksisterende innhold. */
async function ensureMissingDefaultSections(versionId: string, tenantId: string) {
  const existing = await prisma.handbookSection.findMany({
    where: { versionId },
    select: { sectionKey: true },
  });
  const keys = new Set(existing.map((s) => s.sectionKey));

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      name: true,
      orgNumber: true,
      industry: true,
      address: true,
      postalCode: true,
      city: true,
      contactPerson: true,
    },
  });
  const variables = handbookSeedVariables(tenant);
  const industry = tenant?.industry ?? null;

  const seeded = (section: {
    sectionKey: string;
    title: string;
    content: string;
    legalRef: string;
    moduleLink: string | null;
  }) => {
    const lodge = lodgeHandbookSection(section.sectionKey, industry);
    const html = lodge?.content ?? minimumHandbookSectionHtml(section.sectionKey, industry) ?? section.content;
    return {
      title: lodge?.title ?? section.title,
      content: replaceTemplateVariables(html, variables),
      legalRef: lodge?.legalRef ?? section.legalRef,
      moduleLink: lodge && lodge.moduleLink !== undefined ? lodge.moduleLink : section.moduleLink,
    };
  };

  const missing = [
    ...DEFAULT_KS_SECTIONS.map((s) => ({
      versionId,
      sectionKey: s.sectionKey,
      sectionNumber: s.sectionNumber,
      category: "KS",
      sortOrder: s.sortOrder,
      ...seeded(s),
    })),
    ...DEFAULT_SECTIONS.map((s) => ({
      versionId,
      sectionKey: s.sectionKey,
      sectionNumber: s.sectionNumber,
      category: canonicalHandbookCategory(s.sectionKey) ?? "HMS",
      sortOrder: s.sortOrder,
      ...seeded(s),
    })),
    ...DEFAULT_HR_SECTIONS.map((s) => ({
      versionId,
      sectionKey: s.sectionKey,
      sectionNumber: s.sectionNumber,
      category: "HR",
      sortOrder: s.sortOrder,
      ...seeded(s),
    })),
  ].filter((s) => !keys.has(s.sectionKey));

  if (missing.length > 0) {
    await prisma.handbookSection.createMany({ data: missing });
  }

  await syncHandbookPartCategories(versionId);
}

/** Setter del, fast ISO-nummer og rekkefølge på kjente kapitler uten å endre tekst. */
async function syncHandbookPartCategories(versionId: string) {
  const sections = await prisma.handbookSection.findMany({
    where: { versionId },
    select: { id: true, sectionKey: true, category: true, sectionNumber: true, sortOrder: true },
  });
  const updates = sections.flatMap((section) => {
    const outline = STANDARD_HANDBOOK_OUTLINE[section.sectionKey];
    const nextCategory = canonicalHandbookCategory(section.sectionKey);
    const data: { category?: string; sectionNumber?: string; sortOrder?: number } = {};
    if (nextCategory && nextCategory !== section.category) data.category = nextCategory;
    if (outline && outline.number !== section.sectionNumber) data.sectionNumber = outline.number;
    if (outline && outline.sortOrder !== section.sortOrder) data.sortOrder = outline.sortOrder;
    if (!data.category && !data.sectionNumber && data.sortOrder == null) return [];
    return [prisma.handbookSection.update({ where: { id: section.id }, data })];
  });
  if (updates.length > 0) await Promise.all(updates);
}

/** Erstatter urørt plassholdertekst med minstekrav. Egen tekst beholdes. */
async function upgradeUntouchedHandbookStubs(versionId: string, tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      name: true,
      orgNumber: true,
      industry: true,
      address: true,
      postalCode: true,
      city: true,
      contactPerson: true,
    },
  });
  const industry = tenant?.industry ?? null;
  const lodgeIndustry = isFrimurerlogeIndustry(industry);

  const sections = await prisma.handbookSection.findMany({
    where: { versionId },
    select: { id: true, sectionKey: true, content: true },
  });
  const stubs = sections.filter(
    (section) =>
      isUntouchedHandbookStub(section.sectionKey, section.content) ||
      (lodgeIndustry && isReplaceableLodgeDraft(section.content)),
  );
  if (stubs.length === 0) return;

  const variables = handbookSeedVariables(tenant);

  await Promise.all(
    stubs.map((section) => {
      const lodge = lodgeHandbookSection(section.sectionKey, industry);
      const html = lodge?.content ?? minimumHandbookSectionHtml(section.sectionKey, industry);
      if (!html) return Promise.resolve();
      return prisma.handbookSection.update({
        where: { id: section.id },
        data: {
          content: replaceTemplateVariables(html, variables),
          ...(lodge
            ? {
                title: lodge.title,
                legalRef: lodge.legalRef,
                ...(lodge.moduleLink !== undefined ? { moduleLink: lodge.moduleLink } : {}),
              }
            : {}),
        },
      });
    }),
  );
}

function buildSectionTree(sections: Array<{
  id: string;
  sectionKey: string;
  sectionNumber: string;
  title: string;
  content: string;
  legalRef: string | null;
  category?: string | null;
  sortOrder: number;
  isEnabled?: boolean;
  externalRef?: string | null;
  moduleLink: string | null;
  parentId: string | null;
}>): HandbookSectionData[] {
  const map = new Map<string, HandbookSectionData>();
  const roots: HandbookSectionData[] = [];

  for (const s of sections) {
    map.set(s.id, {
      id: s.id,
      sectionKey: s.sectionKey,
      sectionNumber: s.sectionNumber,
      title: s.title,
      content: s.content,
      legalRef: s.legalRef,
      category: canonicalHandbookCategory(s.sectionKey) ?? s.category ?? "HMS",
      sortOrder: s.sortOrder,
      isEnabled: s.isEnabled ?? true,
      externalRef: s.externalRef ?? null,
      moduleLink: repairDashboardRoute(s.moduleLink),
      children: [],
    });
  }

  for (const s of sections) {
    const node = map.get(s.id)!;
    if (s.parentId && map.has(s.parentId)) {
      map.get(s.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  roots.sort((a, b) => a.sortOrder - b.sortOrder);
  for (const node of map.values()) {
    node.children.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  return roots;
}

// ── Actions ──────────────────────────────────────────────────────────────────

export async function getHandbookData(
  tenantId: string,
  options?: { forEmployee?: boolean },
): Promise<{
  success: true;
  handbook: HandbookData;
  stats: LiveHandbookStats;
} | { success: false; error: string }> {
  try {
    await getOrCreateHandbook(tenantId);

    const fullHandbook = await prisma.hmsHandbook.findUniqueOrThrow({
      where: { tenantId },
      include: {
        reviewedBy: { select: { id: true, name: true } },
        signatures: {
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: { signedAt: "desc" },
        },
        versions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            approvedBy: { select: { name: true } },
            sections: { orderBy: { sortOrder: "asc" } },
            signatures: true,
          },
        },
      },
    });

    let currentVersion = fullHandbook.currentVersionId
      ? await prisma.handbookVersion.findUnique({
          where: { id: fullHandbook.currentVersionId },
          include: {
            approvedBy: { select: { name: true } },
            sections: { orderBy: { sortOrder: "asc" } },
            signatures: true,
          },
        })
      : fullHandbook.versions[0] ?? null;

    if (currentVersion) {
      await ensureMissingDefaultSections(currentVersion.id, tenantId);
      if (!fullHandbook.currentVersionId) {
        await prisma.hmsHandbook.update({
          where: { id: fullHandbook.id },
          data: { currentVersionId: currentVersion.id },
        });
      }
      currentVersion = await prisma.handbookVersion.findUnique({
        where: { id: currentVersion.id },
        include: {
          approvedBy: { select: { name: true } },
          sections: { orderBy: { sortOrder: "asc" } },
          signatures: true,
        },
      });
    }

    // Ansatte ser samme gjeldende versjon som dashboard, også utkast.
    // Lesebekreftelse gjelder innholdet de faktisk får se (IK-HMS § 5).

    const totalEmployees = await prisma.userTenant.count({
      where: { tenantId },
    });

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      activeRiskAssessments,
      activeRoutines,
      openIncidentsLast30d,
      activeTrainings,
      lastIncident,
      lastRiskReview,
      lastRoutineReview,
    ] = await Promise.all([
      prisma.riskAssessment.count({ where: { tenantId } }),
      prisma.routine.count({ where: { tenantId, status: "ACTIVE" } }),
      prisma.incident.count({
        where: {
          tenantId,
          occurredAt: { gte: thirtyDaysAgo },
          status: { not: "CLOSED" },
        },
      }),
      prisma.training.count({ where: { tenantId, completedAt: null } }),
      prisma.incident.findFirst({
        where: { tenantId },
        orderBy: { occurredAt: "desc" },
        select: { occurredAt: true },
      }),
      prisma.riskAssessment.findFirst({
        where: { tenantId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
      prisma.routine.findFirst({
        where: { tenantId, status: "ACTIVE" },
        orderBy: { lastReviewedAt: "desc" },
        select: { lastReviewedAt: true },
      }),
    ]);

    const versionData: HandbookVersionData | null = currentVersion
      ? {
          id: currentVersion.id,
          version: currentVersion.version,
          status: currentVersion.status,
          changeNote: currentVersion.changeNote,
          approvedByName: currentVersion.approvedBy?.name ?? null,
          approvedAt: currentVersion.approvedAt,
          publishedAt: currentVersion.publishedAt,
          createdAt: currentVersion.createdAt,
          signatureCount: currentVersion.signatures.length,
          totalEmployees,
          sections: buildSectionTree(currentVersion.sections),
        }
      : null;

    return {
      success: true,
      handbook: {
        id: fullHandbook.id,
        tenantId: fullHandbook.tenantId,
        lastReviewedAt: fullHandbook.lastReviewedAt,
        reviewedByName: fullHandbook.reviewedBy?.name ?? null,
        currentVersion: versionData,
        signatures: fullHandbook.signatures.map((s) => ({
          id: s.id,
          userId: s.userId,
          userName: s.user.name,
          userEmail: s.user.email,
          signedAt: s.signedAt,
          comment: s.comment,
        })),
        createdAt: fullHandbook.createdAt,
        updatedAt: fullHandbook.updatedAt,
      },
      stats: {
        activeRiskAssessments,
        activeRoutines,
        openIncidentsLast30d,
        activeTrainings,
        lastIncidentAt: lastIncident?.occurredAt ?? null,
        lastRiskReviewAt: lastRiskReview?.updatedAt ?? null,
        lastRoutineReviewAt: lastRoutineReview?.lastReviewedAt ?? null,
        annualPlanProgress: await getAnnualPlanProgress(tenantId),
        legalRequirements: await getLegalRequirementsForHandbook(tenantId),
        participationMeetings: await getParticipationMeetings(tenantId),
        wasteDeliveries: await getHandbookWasteDeliveries(tenantId),
      },
    };
  } catch {
    return { success: false, error: "Kunne ikke laste HMS Håndbok" };
  }
}

async function getParticipationMeetings(tenantId: string): Promise<HandbookParticipationMeeting[]> {
  const yearStart = new Date(new Date().getFullYear(), 0, 1);
  const meetings = await prisma.meeting.findMany({
    where: {
      tenantId,
      type: { in: ["AMU", "VO"] },
      scheduledDate: { gte: yearStart },
    },
    orderBy: { scheduledDate: "desc" },
    take: 12,
    select: { id: true, title: true, type: true, status: true, scheduledDate: true },
  });
  return meetings.map((meeting) => ({
    id: meeting.id,
    title: meeting.title,
    type: meeting.type,
    status: meeting.status,
    scheduledDate: meeting.scheduledDate.toISOString(),
  }));
}

async function getHandbookWasteDeliveries(tenantId: string): Promise<HandbookWasteDelivery[]> {
  const deliveries = await prisma.hazardousWasteDelivery.findMany({
    where: { tenantId },
    orderBy: { deliveredAt: "desc" },
    take: 8,
    select: {
      id: true,
      wasteType: true,
      customType: true,
      amountKg: true,
      deliveredAt: true,
      declarationNumber: true,
      recipient: true,
    },
  });
  return deliveries.map((delivery) => ({
    id: delivery.id,
    wasteType: delivery.wasteType,
    customType: delivery.customType,
    amountKg: delivery.amountKg,
    deliveredAt: delivery.deliveredAt.toISOString(),
    declarationNumber: delivery.declarationNumber,
    recipient: delivery.recipient,
  }));
}

async function getAnnualPlanProgress(
  tenantId: string,
): Promise<AnnualPlanProgress | null> {
  try {
    const { ANNUAL_HMS_PLAN_STEPS, getCategoryLabel } = await import(
      "@/lib/annual-hms-plan-steps"
    );
    const currentYear = new Date().getFullYear();

    const completions = await prisma.hmsAnnualPlanCompletion.findMany({
      where: { tenantId, year: currentYear },
      select: { stepKey: true, completedAt: true, status: true },
    });

    const completedMap = new Map(
      completions
        .filter((completion) => completion.status === "COMPLETED")
        .map((completion) => [completion.stepKey, completion.completedAt]),
    );

    return {
      year: currentYear,
      totalSteps: ANNUAL_HMS_PLAN_STEPS.length,
      completedSteps: completedMap.size,
      steps: ANNUAL_HMS_PLAN_STEPS.map((step) => ({
        key: step.key,
        title: step.title,
        category: getCategoryLabel(step.category),
        completed: completedMap.has(step.key),
        completedAt: completedMap.get(step.key)?.toISOString() ?? null,
      })),
    };
  } catch {
    return null;
  }
}

async function getLegalRequirementsForHandbook(
  tenantId: string,
): Promise<LegalRequirementForHandbook[]> {
  try {
    const { getRegulatoryStatusForTenant } = await import(
      "@/server/actions/regulatory.actions"
    );
    const status = await getRegulatoryStatusForTenant(tenantId);
    return status.requirements.map((r: Record<string, unknown>) => ({
      id: r.id as string,
      title: r.title as string,
      legalBasis: r.legalBasis as string,
      sourceUrl: r.sourceUrl as string | null,
      hmsNovaRoute: r.hmsNovaRoute as string | null,
      severity: r.severity as string,
      status: r.status as "COMPLIANT" | "PARTIAL" | "MISSING" | "NOT_APPLICABLE",
      isCustom: (r.isCustom as boolean) ?? false,
      hasOverride: (r.hasOverride as boolean) ?? false,
    }));
  } catch {
    return [];
  }
}

// ── Versjonskontroll ────────────────────────────────────────────────────────

type HandbookSectionCopy = {
  id: string;
  parentId: string | null;
  sectionKey: string;
  sectionNumber: string;
  title: string;
  content: string;
  legalRef: string | null;
  category: string | null;
  sortOrder: number;
  isEnabled?: boolean;
  externalRef?: string | null;
  moduleLink: string | null;
};

/** Kopier kapitler til en ny versjon og behold forelder-koblingen via sectionKey. */
async function copyHandbookSections(targetVersionId: string, sections: HandbookSectionCopy[]) {
  if (sections.length === 0) return;

  await prisma.handbookSection.createMany({
    data: sections.map((section) => ({
      versionId: targetVersionId,
      parentId: null,
      sectionKey: section.sectionKey,
      sectionNumber: section.sectionNumber,
      title: section.title,
      content: section.content,
      legalRef: section.legalRef,
      category: canonicalHandbookCategory(section.sectionKey) ?? section.category ?? "HMS",
      sortOrder: section.sortOrder,
      isEnabled: section.isEnabled ?? true,
      externalRef: section.externalRef ?? null,
      moduleLink: section.moduleLink,
    })),
  });

  const created = await prisma.handbookSection.findMany({
    where: { versionId: targetVersionId },
    select: { id: true, sectionKey: true },
  });
  const newIdByKey = new Map(created.map((section) => [section.sectionKey, section.id]));
  const oldKeyById = new Map(sections.map((section) => [section.id, section.sectionKey]));

  for (const section of sections) {
    if (!section.parentId) continue;
    const parentKey = oldKeyById.get(section.parentId);
    const newId = newIdByKey.get(section.sectionKey);
    const newParentId = parentKey ? newIdByKey.get(parentKey) : undefined;
    if (!newId || !newParentId) continue;
    await prisma.handbookSection.update({
      where: { id: newId },
      data: { parentId: newParentId },
    });
  }
}

const createDraftSchema = z.object({ tenantId: z.string().min(1), changeNote: z.string().optional() });

export async function createNewDraft(
  input: z.infer<typeof createDraftSchema>,
): Promise<{ success: boolean; versionId?: string; error?: string }> {
  try {
    const { tenantId, changeNote } = createDraftSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.tenantId !== tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings) return { success: false, error: "Ingen tilgang" };

    const handbook = await getOrCreateHandbook(tenantId);

    const existingDraft = await prisma.handbookVersion.findFirst({
      where: { handbookId: handbook.id, status: "DRAFT" },
    });
    if (existingDraft) return { success: false, error: "Det finnes allerede et utkast (v" + existingDraft.version + ")" };

    const currentVersion = handbook.currentVersionId
      ? await prisma.handbookVersion.findUnique({
          where: { id: handbook.currentVersionId },
          include: { sections: true },
        })
      : await prisma.handbookVersion.findFirst({
          where: { handbookId: handbook.id },
          orderBy: { createdAt: "desc" },
          include: { sections: true },
        });

    const nextVersion = bumpVersion(currentVersion?.version ?? "0.9");

    const newVersion = await prisma.handbookVersion.create({
      data: {
        handbookId: handbook.id,
        version: nextVersion,
        status: "DRAFT",
        changeNote: changeNote ?? null,
        basedOnVersionId: currentVersion?.id ?? null,
        createdById: session.user.id,
      },
    });

    if (currentVersion?.sections && currentVersion.sections.length > 0) {
      await copyHandbookSections(newVersion.id, currentVersion.sections);
    }

    AuditLog.log(tenantId, session.user.id, "HANDBOOK_DRAFT_CREATED", "HandbookVersion", newVersion.id, { version: nextVersion }).catch(() => {});

    revalidatePath("/dashboard/hms-handbok");
    triggerRealtimeEvent(tenantId, "settings-updated");
    return { success: true, versionId: newVersion.id };
  } catch {
    return { success: false, error: "Kunne ikke opprette utkast" };
  }
}

const updateSectionSchema = z.object({
  sectionId: z.string().min(1),
  title: z.string().min(1).optional(),
  content: z.string().optional(),
  legalRef: z.string().optional(),
});

export async function updateDraftSection(
  input: z.infer<typeof updateSectionSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { sectionId, ...data } = updateSectionSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return { success: false, error: "Ikke autorisert" };

    const section = await prisma.handbookSection.findUniqueOrThrow({
      where: { id: sectionId },
      include: {
        version: {
          include: { handbook: true },
        },
      },
    });

    if (section.version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (section.version.status !== "DRAFT") {
      return { success: false, error: "Kan kun redigere seksjoner i utkast" };
    }

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings) return { success: false, error: "Ingen tilgang" };

    await prisma.handbookSection.update({
      where: { id: sectionId },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.content !== undefined && { content: data.content }),
        ...(data.legalRef !== undefined && { legalRef: data.legalRef || null }),
      },
    });

    revalidatePath("/dashboard/hms-handbok");
    revalidatePath("/ansatt/handbok");
    triggerRealtimeEvent(section.version.handbook.tenantId, "settings-updated");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke oppdatere seksjon" };
  }
}

const createCustomSectionSchema = z.object({
  versionId: z.string().min(1),
  chapter: z.string().regex(/^[1-8]$/, "Velg et kapittel"),
  style: z.enum(["decimal", "letter"]),
  part: z.enum(["KS", "HMS", "HR"]),
  title: z.string().trim().min(2, "Tittelen må ha minst 2 tegn").max(200, "Tittelen kan ha maks 200 tegn"),
  legalRef: z.string().trim().max(300, "Lovhenvisningen er for lang").optional(),
  content: z.string().max(20000, "Teksten er for lang").optional(),
  insertAfterSectionId: z.string().min(1).nullable().optional(),
});

/**
 * Bedriftens eget punkt i utkast.
 * Desimal (2.5) legges etter siste nummer i kapitlet. Bokstav (2.a) kan settes
 * etter et valgt punkt. Standardnummer etter ISO 9001/45001 og IK-HMS § 5 flyttes ikke.
 */
export async function createCustomHandbookSection(
  input: z.infer<typeof createCustomSectionSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const data = createCustomSectionSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings) return { success: false, error: "Ingen tilgang" };

    const version = await prisma.handbookVersion.findUnique({
      where: { id: data.versionId },
      include: { handbook: { select: { tenantId: true } } },
    });
    if (!version || version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (version.status !== "DRAFT") {
      return { success: false, error: "Egne punkter kan bare legges inn i et utkast" };
    }

    const roots = await prisma.handbookSection.findMany({
      where: { versionId: version.id, parentId: null },
      select: { id: true, sectionKey: true, sectionNumber: true, sortOrder: true },
    });
    const resolved = roots.map((section) => ({
      ...section,
      sectionNumber: handbookSectionNumber(section),
      sortOrder: handbookSectionSort(section),
    }));
    const inChapter = resolved.filter((section) => chapterKeyForSection(section) === data.chapter);
    const sectionNumber = nextCustomSectionNumber(
      inChapter.map((section) => section.sectionNumber),
      data.chapter,
      data.style,
    );
    if (!sectionNumber) {
      return { success: false, error: "Det er ikke flere ledige nummer i kapitlet" };
    }

    const bySort = [...inChapter].sort((a, b) => a.sortOrder - b.sortOrder);
    const lastDecimal = [...bySort].reverse().find((section) => /^\d+\.\d+$/.test(section.sectionNumber)) ?? null;
    const anchorId = data.style === "letter" ? data.insertAfterSectionId ?? bySort.at(-1)?.id ?? null : lastDecimal?.id ?? null;
    const anchor = anchorId ? resolved.find((section) => section.id === anchorId) ?? null : null;
    if (anchorId && (!anchor || chapterKeyForSection(anchor) !== data.chapter)) {
      return { success: false, error: "Valgt plassering finnes ikke i kapitlet" };
    }
    const prevSort = anchor?.sortOrder ?? Number(data.chapter) * 100;
    const sortOrder = sortOrderAfter(prevSort, resolved.map((section) => section.sortOrder));
    const part: HandbookPart = data.chapter === "8" ? "HR" : data.part === "HR" ? "HMS" : data.part;

    await prisma.handbookSection.create({
      data: {
        versionId: version.id,
        sectionKey: createCustomSectionKey(),
        sectionNumber,
        title: data.title.trim(),
        content: plainTextToHandbookHtml(data.content ?? ""),
        legalRef: data.legalRef?.trim() || null,
        category: part,
        sortOrder,
        isEnabled: true,
        moduleLink: null,
        updatedById: session.user.id,
      },
    });

    AuditLog.log(session.user.tenantId, session.user.id, "HANDBOOK_SECTION_CREATED", "HandbookVersion", version.id, {
      title: data.title.trim(),
      part,
      sectionNumber,
    }).catch(() => {});

    revalidatePath("/dashboard/hms-handbok");
    revalidatePath("/ansatt/handbok");
    triggerRealtimeEvent(session.user.tenantId, "settings-updated");
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke legge til punktet" };
  }
}

const deleteCustomSectionSchema = z.object({
  sectionId: z.string().min(1),
});

export async function deleteCustomHandbookSection(
  input: z.infer<typeof deleteCustomSectionSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { sectionId } = deleteCustomSectionSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings) return { success: false, error: "Ingen tilgang" };

    const section = await prisma.handbookSection.findUnique({
      where: { id: sectionId },
      include: { version: { include: { handbook: { select: { tenantId: true } } } } },
    });
    if (!section || section.version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (section.version.status !== "DRAFT") {
      return { success: false, error: "Egne punkter kan bare slettes i et utkast" };
    }
    if (!isCustomHandbookSection(section.sectionKey)) {
      return { success: false, error: "Standardkapitler kan ikke slettes. Skjul dem hvis de ikke gjelder." };
    }

    await prisma.handbookSection.delete({ where: { id: sectionId } });

    AuditLog.log(session.user.tenantId, session.user.id, "HANDBOOK_SECTION_DELETED", "HandbookVersion", section.versionId, {
      title: section.title,
    }).catch(() => {});

    revalidatePath("/dashboard/hms-handbok");
    revalidatePath("/ansatt/handbok");
    triggerRealtimeEvent(session.user.tenantId, "settings-updated");
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(". ") };
    }
    return { success: false, error: "Kunne ikke slette punktet" };
  }
}

const toggleSectionEnabledSchema = z.object({
  sectionId: z.string().min(1),
  enabled: z.boolean(),
});

export async function toggleSectionEnabled(
  input: z.infer<typeof toggleSectionEnabledSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { sectionId, enabled } = toggleSectionEnabledSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return { success: false, error: "Ikke autorisert" };

    const section = await prisma.handbookSection.findUniqueOrThrow({
      where: { id: sectionId },
      include: {
        version: {
          include: { handbook: true },
        },
      },
    });

    if (section.version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (section.version.status !== "DRAFT") {
      return { success: false, error: "Kan kun endre seksjoner i utkast" };
    }

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings) return { success: false, error: "Ingen tilgang" };

    await prisma.handbookSection.update({
      where: { id: sectionId },
      data: { isEnabled: enabled },
    });

    revalidatePath("/dashboard/hms-handbok");
    triggerRealtimeEvent(section.version.handbook.tenantId, "settings-updated");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke oppdatere seksjon" };
  }
}

const updateSectionExternalRefSchema = z.object({
  sectionId: z.string().min(1),
  externalRef: z.string().nullable(),
});

export async function updateSectionExternalRef(
  input: z.infer<typeof updateSectionExternalRefSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { sectionId, externalRef } = updateSectionExternalRefSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return { success: false, error: "Ikke autorisert" };

    const section = await prisma.handbookSection.findUniqueOrThrow({
      where: { id: sectionId },
      include: {
        version: {
          include: { handbook: true },
        },
      },
    });

    if (section.version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (section.version.status !== "DRAFT") {
      return { success: false, error: "Kan kun endre seksjoner i utkast" };
    }

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings) return { success: false, error: "Ingen tilgang" };

    await prisma.handbookSection.update({
      where: { id: sectionId },
      data: { externalRef: externalRef?.trim() || null },
    });

    revalidatePath("/dashboard/hms-handbok");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke oppdatere henvisning" };
  }
}

const submitForApprovalSchema = z.object({ versionId: z.string().min(1) });

export async function submitForApproval(
  input: z.infer<typeof submitForApprovalSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { versionId } = submitForApprovalSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return { success: false, error: "Ikke autorisert" };

    const version = await prisma.handbookVersion.findUniqueOrThrow({
      where: { id: versionId },
      include: { handbook: true },
    });

    if (version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (version.status !== "DRAFT") {
      return { success: false, error: "Kun utkast kan sendes til godkjenning" };
    }

    await prisma.handbookVersion.update({
      where: { id: versionId },
      data: { status: "PENDING_APPROVAL", rejectedNote: null },
    });

    AuditLog.log(version.handbook.tenantId, session.user.id, "HANDBOOK_SUBMITTED_FOR_APPROVAL", "HandbookVersion", versionId, { version: version.version }).catch(() => {});

    notifyUsersByRoles(version.handbook.tenantId, ["ADMIN", "HMS", "HMS_KOORDINATOR"], {
      type: "HANDBOOK_APPROVAL_REQUESTED",
      title: "HMS Håndbok krever godkjenning",
      message: `Versjon ${version.version} er sendt til godkjenning`,
      link: "/dashboard/hms-handbok",
    }).catch(() => {});

    revalidatePath("/dashboard/hms-handbok");
    triggerRealtimeEvent(version.handbook.tenantId, "settings-updated");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke sende til godkjenning" };
  }
}

const approveVersionSchema = z.object({ versionId: z.string().min(1) });

export async function approveVersion(
  input: z.infer<typeof approveVersionSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { versionId } = approveVersionSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return { success: false, error: "Ikke autorisert" };

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings && !permissions.canApproveDocuments) {
      return { success: false, error: "Kun admin/HMS kan godkjenne" };
    }

    const version = await prisma.handbookVersion.findUniqueOrThrow({
      where: { id: versionId },
      include: { handbook: true },
    });

    if (version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (version.status !== "PENDING_APPROVAL") {
      return { success: false, error: "Versjonen er ikke til godkjenning" };
    }

    // Arkiver tidligere godkjent versjon
    if (version.handbook.currentVersionId && version.handbook.currentVersionId !== versionId) {
      await prisma.handbookVersion.update({
        where: { id: version.handbook.currentVersionId },
        data: { status: "ARCHIVED" },
      });
    }

    const now = new Date();
    await prisma.handbookVersion.update({
      where: { id: versionId },
      data: {
        status: "APPROVED",
        approvedById: session.user.id,
        approvedAt: now,
        publishedAt: now,
      },
    });

    await prisma.hmsHandbook.update({
      where: { id: version.handbookId },
      data: {
        currentVersionId: versionId,
        lastReviewedAt: now,
        reviewedById: session.user.id,
      },
    });

    AuditLog.log(version.handbook.tenantId, session.user.id, "HANDBOOK_VERSION_APPROVED", "HandbookVersion", versionId, { version: version.version }).catch(() => {});

    notifyUsersByRoles(version.handbook.tenantId, ["ANSATT", "VERNEOMBUD", "HMS", "HMS_KOORDINATOR", "ADMIN"], {
      type: "HANDBOOK_NEW_VERSION",
      title: "Ny HMS-håndbok er publisert",
      message: `Versjon ${version.version} er godkjent. Les og signer den gjeldende håndboken.`,
      link: "/ansatt/handbok",
    }).catch(() => {});

    revalidatePath("/dashboard/hms-handbok");
    triggerRealtimeEvent(version.handbook.tenantId, "settings-updated");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke godkjenne versjonen" };
  }
}

const rejectDraftSchema = z.object({
  versionId: z.string().min(1),
  rejectedNote: z.string().min(1, "Begrunnelse er påkrevd"),
});

export async function rejectDraft(
  input: z.infer<typeof rejectDraftSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { versionId, rejectedNote } = rejectDraftSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return { success: false, error: "Ikke autorisert" };

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings && !permissions.canApproveDocuments) {
      return { success: false, error: "Kun admin/HMS kan avvise" };
    }

    const version = await prisma.handbookVersion.findUniqueOrThrow({
      where: { id: versionId },
      include: { handbook: true },
    });

    if (version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    if (version.status !== "PENDING_APPROVAL") {
      return { success: false, error: "Versjonen er ikke til godkjenning" };
    }

    await prisma.handbookVersion.update({
      where: { id: versionId },
      data: { status: "DRAFT", rejectedNote },
    });

    revalidatePath("/dashboard/hms-handbok");
    triggerRealtimeEvent(version.handbook.tenantId, "settings-updated");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke avvise utkastet" };
  }
}

// ── Signering ───────────────────────────────────────────────────────────────

const signHandbookSchema = z.object({
  tenantId: z.string().min(1),
  versionId: z.string().optional(),
  comment: z.string().max(1000).optional(),
});

export async function signHandbook(
  input: z.infer<typeof signHandbookSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { tenantId, versionId, comment } = signHandbookSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.tenantId !== tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }

    const handbook = await getOrCreateHandbook(tenantId);

    const targetVersionId = versionId ?? handbook.currentVersionId ?? undefined;

    await prisma.handbookSignature.create({
      data: {
        handbookId: handbook.id,
        versionId: targetVersionId ?? null,
        userId: session.user.id,
        comment: comment ?? null,
      },
    });

    revalidatePath("/dashboard/hms-handbok");
    revalidatePath("/ansatt/handbok");
    revalidatePath("/ansatt");
    triggerRealtimeEvent(tenantId, "settings-updated");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke lagre signatur" };
  }
}

// ── Gjennomgang ─────────────────────────────────────────────────────────────

const markReviewedSchema = z.object({ tenantId: z.string().min(1) });

export async function markHandbookReviewed(
  input: z.infer<typeof markReviewedSchema>,
): Promise<{ success: boolean; error?: string }> {
  try {
    const { tenantId } = markReviewedSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.tenantId !== tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }
    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canReadDocuments) return { success: false, error: "Ingen tilgang" };

    await getOrCreateHandbook(tenantId);
    await prisma.hmsHandbook.update({
      where: { tenantId },
      data: { lastReviewedAt: new Date(), reviewedById: session.user.id },
    });

    revalidatePath("/dashboard/hms-handbok");
    triggerRealtimeEvent(tenantId, "settings-updated");
    return { success: true };
  } catch {
    return { success: false, error: "Kunne ikke lagre gjennomgang" };
  }
}

// ── Versjonshistorikk og endringslogg ───────────────────────────────────────

export async function getVersionHistory(tenantId: string) {
  const handbook = await prisma.hmsHandbook.findUnique({
    where: { tenantId },
  });
  if (!handbook) return [];

  return prisma.handbookVersion.findMany({
    where: { handbookId: handbook.id },
    orderBy: { createdAt: "desc" },
    include: {
      approvedBy: { select: { name: true } },
      _count: { select: { signatures: true, sections: true } },
    },
  });
}

export async function getDraftVersion(tenantId: string) {
  const handbook = await prisma.hmsHandbook.findUnique({ where: { tenantId } });
  if (!handbook) return null;

  return prisma.handbookVersion.findFirst({
    where: { handbookId: handbook.id, status: { in: ["DRAFT", "PENDING_APPROVAL"] } },
    include: {
      sections: { orderBy: { sortOrder: "asc" } },
      approvedBy: { select: { name: true } },
    },
  });
}

export async function getHandbookSuggestions(tenantId: string) {
  return prisma.improvementSuggestion.findMany({
    where: {
      tenantId,
      targetSectionKey: { not: null },
      status: "PENDING",
    },
    orderBy: { priority: "desc" },
    take: 20,
  });
}

// ── Mal-import (superadmin/support) ──────────────────────────────────────────

const applyTemplateSchema = z.object({
  tenantId: z.string().min(1),
  industryKey: z.string().min(1),
  variables: z.record(z.string(), z.string()),
});

const applyTemplateBulkSchema = z.object({
  tenantIds: z.array(z.string().min(1)).min(1),
  industryKey: z.string().min(1),
  sharedVariables: z.record(z.string(), z.string()),
  perTenantOverrides: z.record(z.string(), z.record(z.string(), z.string())).optional(),
});

async function requireHandbookStaff() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, isSuperAdmin: true, isSupport: true },
  });
  if (!currentUser?.isSuperAdmin && !currentUser?.isSupport) {
    return null;
  }
  return currentUser;
}

async function applyHandbookTemplateToTenant(input: {
  tenantId: string;
  industryKey: string;
  variables: Record<string, string>;
  actorId: string;
}): Promise<{ success: true; sectionsUpdated: number } | { success: false; error: string }> {
  const { tenantId, industryKey, variables, actorId } = input;
  const { buildIndustryTemplate, replaceTemplateVariables: replaceVars } = await import(
    "@/lib/handbook-templates"
  );

  const bransjeModules = (await import("@/lib/bransje-modules")).BRANSJE_MODULES;
  const bransjeLabel = bransjeModules[industryKey]?.label ?? industryKey;
  const template = buildIndustryTemplate(industryKey, bransjeLabel);

  const handbook = await getOrCreateHandbook(tenantId);

  let draftVersion = await prisma.handbookVersion.findFirst({
    where: { handbookId: handbook.id, status: "DRAFT" },
    include: { sections: true },
  });

  if (!draftVersion) {
    const currentVersion = handbook.currentVersionId
      ? await prisma.handbookVersion.findUnique({
          where: { id: handbook.currentVersionId },
        })
      : null;

    const newVersionNumber = currentVersion
      ? bumpVersion(currentVersion.version)
      : "1.0";

    draftVersion = await prisma.handbookVersion.create({
      data: {
        handbookId: handbook.id,
        version: newVersionNumber,
        status: "DRAFT",
        changeNote: `Importert bransjemal: ${bransjeLabel}`,
      },
      include: { sections: true },
    });

    if (currentVersion) {
      const existingSections = await prisma.handbookSection.findMany({
        where: { versionId: currentVersion.id },
      });
      if (existingSections.length > 0) {
        await copyHandbookSections(draftVersion.id, existingSections);

        draftVersion = await prisma.handbookVersion.findUniqueOrThrow({
          where: { id: draftVersion.id },
          include: { sections: true },
        });
      }
    }
  }

  let updatedCount = 0;
  for (const tplSection of template.sections) {
    const processedContent = replaceVars(tplSection.content, variables);

    const existing = draftVersion.sections.find(
      (s) => s.sectionKey === tplSection.sectionKey,
    );

    if (existing) {
      await prisma.handbookSection.update({
        where: { id: existing.id },
        data: { content: processedContent },
      });
    } else {
      const defaultSection = DEFAULT_SECTIONS.find(
        (ds) => ds.sectionKey === tplSection.sectionKey,
      );
      if (defaultSection) {
        await prisma.handbookSection.create({
          data: {
            versionId: draftVersion.id,
            sectionKey: tplSection.sectionKey,
            sectionNumber: defaultSection.sectionNumber,
            title: defaultSection.title,
            content: processedContent,
            legalRef: defaultSection.legalRef,
            category: canonicalHandbookCategory(tplSection.sectionKey) ?? "HMS",
            sortOrder: defaultSection.sortOrder,
            moduleLink: defaultSection.moduleLink,
          },
        });
      }
    }
    updatedCount++;
  }

  await AuditLog.log(tenantId, actorId, "HANDBOOK_TEMPLATE_IMPORTED", "HmsHandbook", handbook.id, {
    industryKey,
    sectionsUpdated: updatedCount,
  });

  return { success: true, sectionsUpdated: updatedCount };
}

export async function applyHandbookTemplate(
  input: z.infer<typeof applyTemplateSchema>,
): Promise<{ success: boolean; error?: string; sectionsUpdated?: number }> {
  try {
    const { tenantId, industryKey, variables } = applyTemplateSchema.parse(input);
    const actor = await requireHandbookStaff();
    if (!actor) {
      return { success: false, error: "Kun superadmin/support kan importere maler" };
    }

    return applyHandbookTemplateToTenant({
      tenantId,
      industryKey,
      variables,
      actorId: actor.id,
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return { success: false, error: e.issues.map((issue) => issue.message).join(". ") };
    }
    const message = e instanceof Error ? e.message : "Ukjent feil";
    return { success: false, error: message };
  }
}

export async function applyHandbookTemplateToTenants(
  input: z.infer<typeof applyTemplateBulkSchema>,
): Promise<{
  success: boolean;
  error?: string;
  results?: Array<{ tenantId: string; success: boolean; sectionsUpdated?: number; error?: string }>;
}> {
  try {
    const parsed = applyTemplateBulkSchema.parse(input);
    const actor = await requireHandbookStaff();
    if (!actor) {
      return { success: false, error: "Kun superadmin/support kan importere maler" };
    }

    const uniqueTenantIds = [...new Set(parsed.tenantIds)];
    const results: Array<{
      tenantId: string;
      success: boolean;
      sectionsUpdated?: number;
      error?: string;
    }> = [];

    for (const tenantId of uniqueTenantIds) {
      const variables = {
        ...parsed.sharedVariables,
        ...(parsed.perTenantOverrides?.[tenantId] ?? {}),
      };
      const result = await applyHandbookTemplateToTenant({
        tenantId,
        industryKey: parsed.industryKey,
        variables,
        actorId: actor.id,
      });
      if (result.success === true) {
        results.push({ tenantId, success: true, sectionsUpdated: result.sectionsUpdated });
      } else {
        results.push({ tenantId, success: false, error: result.error });
      }
    }

    revalidatePath("/admin/hms-handbok");
    revalidatePath("/dashboard/hms-handbok");
    return { success: true, results };
  } catch (e) {
    if (e instanceof z.ZodError) {
      return { success: false, error: e.issues.map((issue) => issue.message).join(". ") };
    }
    const message = e instanceof Error ? e.message : "Ukjent feil";
    return { success: false, error: message };
  }
}

const ensureHrSectionsSchema = z.object({
  versionId: z.string().min(1),
});

/**
 * Legger manglende personal-kapitler på en eksisterende versjon.
 * Overstyrer ikke redigert HMS-innhold.
 */
export async function ensureHrSections(
  input: z.infer<typeof ensureHrSectionsSchema>,
): Promise<{ success: boolean; added?: number; error?: string }> {
  try {
    const { versionId } = ensureHrSectionsSchema.parse(input);
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !session.user.tenantId) {
      return { success: false, error: "Ikke autorisert" };
    }

    const permissions = getPermissions(session.user.role as import("@prisma/client").Role, session.user.extraRoles);
    if (!permissions.canUpdateSettings) {
      return { success: false, error: "Ingen tilgang" };
    }

    const version = await prisma.handbookVersion.findUnique({
      where: { id: versionId },
      include: {
        handbook: true,
        sections: { select: { sectionKey: true } },
      },
    });

    if (!version || version.handbook.tenantId !== session.user.tenantId) {
      return { success: false, error: "Versjon ikke funnet" };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: session.user.tenantId },
      select: { name: true, orgNumber: true, industry: true },
    });

    const variables: Record<string, string> = {
      bedriftsnavn: tenant?.name ?? "",
      orgNummer: tenant?.orgNumber ?? "",
      bransje: tenant?.industry ?? "",
    };

    const existingKeys = new Set(version.sections.map((s) => s.sectionKey));
    const toCreate = DEFAULT_HR_SECTIONS.filter((s) => !existingKeys.has(s.sectionKey));

    if (toCreate.length > 0) {
      await prisma.handbookSection.createMany({
        data: toCreate.map((s) => ({
          versionId,
          sectionKey: s.sectionKey,
          sectionNumber: s.sectionNumber,
          title: s.title,
          content: replaceTemplateVariables(s.content, variables),
          legalRef: s.legalRef,
          category: "HR",
          sortOrder: s.sortOrder,
          moduleLink: s.moduleLink,
        })),
      });
    }

    revalidatePath("/dashboard/hms-handbok");
    revalidatePath("/ansatt/handbok");
    triggerRealtimeEvent(session.user.tenantId, "settings-updated");
    return { success: true, added: toCreate.length };
  } catch {
    return { success: false, error: "Kunne ikke legge til personal-kapitler" };
  }
}

// ── Hjelpefunksjoner ────────────────────────────────────────────────────────

function bumpVersion(current: string): string {
  const parts = current.split(".");
  const major = parseInt(parts[0] ?? "1", 10);
  const minor = parseInt(parts[1] ?? "0", 10);
  return `${major}.${minor + 1}`;
}
