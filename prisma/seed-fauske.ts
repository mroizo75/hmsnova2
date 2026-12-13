/**
 * Demovirksomhet for Teams-presentasjonen til Fauske kommune.
 * Dekker scenario A–D i kravspesifikasjonens punkt 10.
 *
 * Kjør: npm run db:seed:fauske
 * Passord for alle fire brukere: FauskeDemo2026
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const SLUG = "fauske-demo";
const PASSWORD = "FauskeDemo2026";

const MENU = [
  "/dashboard",
  "/dashboard/incidents",
  "/dashboard/actions",
  "/dashboard/feedback",
  "/dashboard/whistleblowing",
  "/dashboard/documents",
  "/dashboard/prosesser",
  "/dashboard/rutiner",
  "/dashboard/risks",
  "/dashboard/sja",
  "/dashboard/forms",
  "/dashboard/sjekklister",
  "/dashboard/inspections",
  "/dashboard/avdelinger",
  "/dashboard/brukere",
  "/dashboard/settings",
];

const DASHBOARD = [
  { id: "incidents", order: 0, type: "builtin" },
  { id: "actions", order: 1, type: "builtin" },
  { id: "risks", order: 2, type: "builtin" },
  { id: "documents", order: 3, type: "builtin" },
  { id: "feedback", order: 4, type: "builtin" },
];

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(12, 0, 0, 0);
  return date;
}

async function main() {
  const password = await bcrypt.hash(PASSWORD, 10);
  const existing = await prisma.tenant.findUnique({ where: { slug: SLUG } });
  if (existing) {
    await prisma.tenant.delete({ where: { id: existing.id } });
  }

  const tenant = await prisma.tenant.create({
    data: {
      name: "Fauske kommune",
      slug: SLUG,
      status: "ACTIVE",
      contactEmail: "post@fauske-demo.hmsnova.no",
      city: "Fauske",
      postalCode: "8200",
      industry: null,
      employeeCount: 900,
      onboardingStatus: "COMPLETED",
      onboardingCompletedAt: new Date(),
      startpakkeCompleted: true,
      setupGuideHidden: true,
      serviceOfferDismissed: true,
      tavleBannerDismissed: true,
      dashboardLocked: true,
      simpleMenuItems: MENU,
      lockedDashboardConfig: DASHBOARD,
      ruhModuleEnabled: false,
      aiEnabled: true,
      aiIncludedInAgreement: true,
      speechToTextEnabled: true,
      hmsContactName: "Kari Nilsen",
      hmsContactEmail: "leder@fauske-demo.hmsnova.no",
      subscription: {
        create: {
          plan: "PROFESSIONAL",
          price: 0,
          billingInterval: "YEARLY",
          status: "ACTIVE",
          currentPeriodStart: new Date(),
          currentPeriodEnd: daysFromNow(365),
        },
      },
    },
  });

  const admin = await upsertUser("system@fauske-demo.hmsnova.no", "Systemansvarlig Demo", password);
  const leader = await upsertUser("leder@fauske-demo.hmsnova.no", "Kari Nilsen", password);
  const employee = await upsertUser("ansatt@fauske-demo.hmsnova.no", "Per Olsen", password);
  const safety = await upsertUser("vern@fauske-demo.hmsnova.no", "Lise Berg", password);

  const health = await prisma.department.create({
    data: {
      tenantId: tenant.id,
      name: "Helse og omsorg",
      code: "HO",
      sortOrder: 1,
      leaderId: leader.id,
      safetyRepresentativeId: safety.id,
    },
  });
  await prisma.department.create({
    data: { tenantId: tenant.id, name: "Oppvekst og kultur", code: "OK", sortOrder: 2, leaderId: leader.id },
  });
  await prisma.department.create({
    data: { tenantId: tenant.id, name: "Teknisk", code: "TE", sortOrder: 3, leaderId: leader.id },
  });

  await membership(admin.id, tenant.id, "ADMIN", null, "Systemansvarlig", null);
  await membership(leader.id, tenant.id, "LEDER", health.id, "Enhetsleder helse og omsorg", "HMS");
  await membership(employee.id, tenant.id, "ANSATT", health.id, "Helsefagarbeider", null);
  await membership(safety.id, tenant.id, "VERNEOMBUD", health.id, "Verneombud", null);
  await prisma.userTenant.update({
    where: { userId_tenantId: { userId: employee.id, tenantId: tenant.id } },
    data: { managerId: leader.id },
  });

  const procedure = await prisma.document.create({
    data: {
      tenantId: tenant.id,
      kind: "PROCEDURE",
      title: "Prosedyre for avviksbehandling",
      slug: "prosedyre-avviksbehandling",
      version: "3.0",
      status: "APPROVED",
      fileKey: "demo/fauske/prosedyre-avviksbehandling.pdf",
      mime: "application/pdf",
      approvedBy: leader.id,
      approvedAt: daysFromNow(-40),
      ownerId: leader.id,
      createdBy: leader.id,
      nextReviewDate: daysFromNow(200),
      requiresReadConfirmation: true,
      planSummary: "Alle ansatte skal melde avvik, nestenulykker og forbedringsforslag. Gjelder hele kommunen.",
      doSummary: "Meld i HMS Nova fra PC eller mobil. Legg ved bilde når det forklarer saken. Leder vurderer, setter kategori, frist og tiltak.",
      checkSummary: "Melder ser status. Leder lukker først når tiltaket er utført.",
      actSummary: "Gjentatte avvik tas inn i risikovurderingen. Prosedyren revideres årlig.",
      versions: {
        create: {
          tenantId: tenant.id,
          version: "3.0",
          fileKey: "demo/fauske/prosedyre-avviksbehandling.pdf",
          changeComment: "Tydeligere frist og kobling til risiko.",
          uploadedBy: leader.id,
          uploadedById: leader.id,
          approvedBy: leader.id,
          approvedAt: daysFromNow(-40),
        },
      },
    },
  });

  await prisma.document.create({
    data: {
      tenantId: tenant.id,
      kind: "PROCEDURE",
      title: "Prosedyre for fallforebygging",
      slug: "prosedyre-fallforebygging",
      version: "1.2",
      status: "APPROVED",
      fileKey: "demo/fauske/prosedyre-fallforebygging.pdf",
      mime: "application/pdf",
      approvedBy: leader.id,
      approvedAt: daysFromNow(-300),
      ownerId: leader.id,
      createdBy: leader.id,
      nextReviewDate: daysFromNow(-15),
      requiresReadConfirmation: false,
      planSummary: "Forebygge fall i garderobe og korridor ved Fauske helsetun.",
      doSummary: "Tørre gulv, sklihemmende matter og nok lys. Avvik meldes med en gang.",
      versions: {
        create: {
          tenantId: tenant.id,
          version: "1.2",
          fileKey: "demo/fauske/prosedyre-fallforebygging.pdf",
          changeComment: "Lagt inn etter vernerunde.",
          uploadedBy: leader.id,
          uploadedById: leader.id,
          approvedBy: leader.id,
          approvedAt: daysFromNow(-300),
        },
      },
    },
  });

  const routine = await prisma.routine.create({
    data: {
      tenantId: tenant.id,
      documentKind: "PROSEDYRE",
      title: "Avviksbehandling",
      description: "Gjeldende prosedyre for å melde, behandle og lukke avvik.",
      category: "Kvalitet",
      legalReference: "Internkontrollforskriften § 5",
      status: "ACTIVE",
      responsibleId: leader.id,
      nextReviewAt: daysFromNow(200),
      lastReviewedAt: daysFromNow(-40),
      createdBy: leader.id,
      content: {
        formaal: "Sikre at avvik blir meldt, behandlet og brukt til forbedring.",
        omfang: "Alle tjenester i Fauske kommune.",
        ansvar: [
          "Ansatt: melder avviket og følger status.",
          "Leder: vurderer, setter frist og lukker.",
          "Verneombud: medvirker der arbeidsmiljøet er berørt.",
        ],
        gjennomforing: [
          "Meld fra PC eller mobil, med bilde når det trengs.",
          "Leder endrer kategori ved behov og knytter saken til dokument og risiko.",
          "Tiltak får ansvarlig og frist. Saken lukkes når tiltaket er utført.",
        ],
        dokumentasjon: ["Avviket, tiltakene og lenken til prosedyren ligger i HMS Nova."],
        avvikOppfolging: ["Forfalt tiltak vises på dashbordet."],
        revisjon: "Årlig, eller etter gjentatte hendelser.",
      },
    },
  });

  const process = await prisma.qmsProcess.create({
    data: {
      tenantId: tenant.id,
      sourceKey: "fauske-avvik",
      name: "Melde og behandle avvik",
      kind: "HOVED",
      status: "ACTIVE",
      purpose: "Fra melding til lukket sak, med sporbarhet.",
      inputs: "Observasjon fra ansatt, bilde og sted.",
      outputs: "Lukket avvik, tiltak og eventuell oppdatert risiko.",
      ownerId: leader.id,
      routineId: routine.id,
      moduleHref: "/dashboard/incidents",
      createdById: admin.id,
      steps: {
        create: [
          { tenantId: tenant.id, sortOrder: 1, title: "Meld", description: "Ansatt melder fra mobil eller PC." },
          { tenantId: tenant.id, sortOrder: 2, title: "Vurder", description: "Leder setter kategori, alvorlighet og frist." },
          { tenantId: tenant.id, sortOrder: 3, title: "Følg opp", description: "Tiltak tildeles og knyttes til dokument og risiko." },
          { tenantId: tenant.id, sortOrder: 4, title: "Lukk", description: "Saken lukkes når tiltaket er utført. Melder ser status." },
        ],
      },
    },
  });

  const assessment = await prisma.riskAssessment.create({
    data: {
      tenantId: tenant.id,
      title: "Fall ved Fauske helsetun",
      assessmentYear: 2026,
      participants: "Kari Nilsen, enhetsleder. Lise Berg, verneombud. Per Olsen, helsefagarbeider.",
      createdBy: leader.id,
    },
  });

  const risk = await prisma.risk.create({
    data: {
      tenantId: tenant.id,
      riskAssessmentId: assessment.id,
      title: "Fall på vått gulv i garderoben",
      context: "Garderoben ved Fauske helsetun blir glatt etter dusj og renhold.",
      description: "Ansatt eller beboer kan falle. Nestenulykke er allerede meldt.",
      likelihood: 4,
      consequence: 4,
      score: 16,
      residualLikelihood: 2,
      residualConsequence: 3,
      residualScore: 6,
      ownerId: leader.id,
      status: "OPEN",
      category: "SAFETY",
      location: "Fauske helsetun, garderobe",
      area: "Helse og omsorg",
      existingControls: "Renholdsrutine og varselskilting når gulvet er vått.",
      linkedProcess: process.name,
      responseStrategy: "REDUCE",
      nextReviewDate: daysFromNow(180),
    },
  });

  const fallDoc = await prisma.document.findFirst({
    where: { tenantId: tenant.id, slug: "prosedyre-fallforebygging" },
  });
  if (fallDoc) {
    await prisma.riskDocumentLink.create({
      data: {
        tenantId: tenant.id,
        riskId: risk.id,
        documentId: fallDoc.id,
        relation: "PROCEDURE",
        note: "Styrende prosedyre for fallforebygging.",
      },
    });
  }
  await prisma.riskDocumentLink.create({
    data: {
      tenantId: tenant.id,
      riskId: risk.id,
      documentId: procedure.id,
      relation: "PROCEDURE",
      note: "Avvik på fall meldes etter prosedyren for avviksbehandling.",
    },
  });

  await prisma.measure.create({
    data: {
      tenantId: tenant.id,
      riskId: risk.id,
      title: "Legge sklihemmende matte i garderoben",
      description: "Tiltaket reduserer sannsynligheten for fall.",
      dueAt: daysFromNow(14),
      responsibleId: leader.id,
      status: "PENDING",
      category: "PREVENTIVE",
    },
  });
  await prisma.measure.create({
    data: {
      tenantId: tenant.id,
      riskId: risk.id,
      title: "Bedre belysning i korridoren",
      description: "Tiltaket reduserer konsekvensen ved at hinder sees tidligere.",
      dueAt: daysFromNow(-12),
      responsibleId: leader.id,
      status: "IN_PROGRESS",
      category: "PREVENTIVE",
    },
  });

  const openIncident = await prisma.incident.create({
    data: {
      tenantId: tenant.id,
      avviksnummer: "AV-2026-014",
      type: "AVVIK",
      title: "Vått gulv i garderoben på Fauske helsetun",
      description: "Gulvet var glatt etter renhold kl. 08. Ingen skade. Bilde kan legges ved i presentasjonen.",
      severity: 3,
      occurredAt: daysFromNow(-1),
      reportedBy: employee.id,
      responsibleId: leader.id,
      location: "Fauske helsetun, garderobe",
      departmentId: health.id,
      status: "OPEN",
      stage: "REPORTED",
      immediateAction: "Satte opp skilt og tørket gulvet.",
      relatedRoutineId: routine.id,
      riskReferenceId: risk.id,
    },
  });

  const overdueIncident = await prisma.incident.create({
    data: {
      tenantId: tenant.id,
      avviksnummer: "AV-2026-011",
      type: "AVVIK",
      title: "Manglende merking av våtrom",
      description: "Skilt mangler ved inngangen til garderoben.",
      severity: 2,
      occurredAt: daysFromNow(-30),
      reportedBy: employee.id,
      responsibleId: leader.id,
      location: "Fauske helsetun",
      departmentId: health.id,
      status: "INVESTIGATING",
      stage: "ACTIONS_DEFINED",
      relatedRoutineId: routine.id,
    },
  });
  await prisma.measure.create({
    data: {
      tenantId: tenant.id,
      incidentId: overdueIncident.id,
      title: "Montere varslingsskilt ved garderoben",
      description: "Fristen er passert. Vises på dashbordet.",
      dueAt: daysFromNow(-5),
      responsibleId: leader.id,
      status: "PENDING",
      category: "CORRECTIVE",
    },
  });

  await prisma.incident.create({
    data: {
      tenantId: tenant.id,
      avviksnummer: "AV-2026-008",
      type: "NESTEN",
      title: "Nestenfall i korridoren",
      description: "Ansatt skled, men holdt seg oppreist. Saken er lukket etter tørking og skilt.",
      severity: 2,
      occurredAt: daysFromNow(-50),
      reportedBy: employee.id,
      responsibleId: leader.id,
      location: "Fauske helsetun, korridor",
      departmentId: health.id,
      status: "CLOSED",
      stage: "VERIFIED",
      closedBy: leader.id,
      closedAt: daysFromNow(-40),
      rootCause: "Vått gulv uten skilt.",
    },
  });

  await prisma.customerFeedback.create({
    data: {
      tenantId: tenant.id,
      recordedById: employee.id,
      source: "OTHER",
      sentiment: "NEUTRAL",
      summary: "Tydeligere merking av våtrom før renhold starter",
      details: "Forslag fra ansatt. Kan brukes hvis forbedringsforslaget ikke skal opprettes live.",
      followUpStatus: "NEW",
      followUpOwnerId: leader.id,
      feedbackDate: daysFromNow(-2),
    },
  });

  const form = await prisma.formTemplate.create({
    data: {
      tenantId: tenant.id,
      title: "Forbedringsforslag",
      description: "Kort skjema når en ansatt vil foreslå en forbedring.",
      numberPrefix: "FORB",
      category: "CUSTOM",
      requiresSignature: false,
      requiresApproval: false,
      createdBy: admin.id,
      fields: {
        create: [
          { fieldType: "TEXT", label: "Forslaget", isRequired: true, order: 1 },
          { fieldType: "TEXTAREA", label: "Hvorfor det blir bedre", isRequired: true, order: 2 },
          { fieldType: "TEXT", label: "Hvor", isRequired: false, order: 3, placeholder: "For eksempel Fauske helsetun" },
        ],
      },
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        tenantId: tenant.id,
        userId: leader.id,
        type: "NEW_INCIDENT",
        title: "Nytt avvik",
        message: "Per Olsen har meldt «Vått gulv i garderoben på Fauske helsetun».",
        link: `/dashboard/incidents/${openIncident.id}`,
      },
      {
        tenantId: tenant.id,
        userId: leader.id,
        type: "MEASURE_OVERDUE",
        title: "Tiltak forfalt",
        message: "«Montere varslingsskilt ved garderoben» er forbi fristen.",
        link: "/dashboard/actions",
      },
      {
        tenantId: tenant.id,
        userId: employee.id,
        type: "INCIDENT_UPDATED",
        title: "Avviket ditt er tildelt",
        message: "Vått gulv i garderoben er sendt til Kari Nilsen.",
        link: `/ansatt/avvik/${openIncident.id}`,
      },
    ],
  });

  console.log("Fauske-demo er klar.");
  console.log("Virksomhet: Fauske kommune");
  console.log("Passord for alle: " + PASSWORD);
  console.log("Systemansvarlig: system@fauske-demo.hmsnova.no");
  console.log("Leder: leder@fauske-demo.hmsnova.no");
  console.log("Ansatt: ansatt@fauske-demo.hmsnova.no");
  console.log("Verneombud: vern@fauske-demo.hmsnova.no");
  console.log("Skjema: " + form.title);
}

async function upsertUser(email: string, name: string, password: string) {
  return prisma.user.upsert({
    where: { email },
    update: { name, password, preferredLocale: "nb", emailVerified: new Date() },
    create: { email, name, password, preferredLocale: "nb", emailVerified: new Date() },
  });
}

async function membership(
  userId: string,
  tenantId: string,
  role: "ADMIN" | "LEDER" | "ANSATT" | "VERNEOMBUD",
  departmentId: string | null,
  position: string,
  extraRoles: string | null,
) {
  await prisma.userTenant.create({
    data: {
      userId,
      tenantId,
      role,
      departmentId,
      position,
      extraRoles,
      displayName: undefined,
    },
  });
  await prisma.user.update({ where: { id: userId }, data: { lastTenantId: tenantId } });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
