/**
 * Demologe med utfylt fasit: håndbok, mål, rutiner, vernerunde, brann,
 * el-kontroll, opplæring, stoffkartotek og årshjul.
 *
 * Kjør: LOGE_DEMO_PASSWORD="..." npm run db:seed:loge
 * Passordet settes i LOGE_DEMO_PASSWORD og skal ikke ligge i kildekoden.
 * Dette er en demo, ikke en ekte loge. Ikke kjør den i produksjon.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { FRIMURERLOGE_MENU } from "../src/lib/frimurerloge-package";
import { provisionIndustryPackage } from "../src/server/actions/industry-provision.actions";
import { ensureTenantHandbook } from "../src/server/actions/hms-handbok.actions";

export const prisma = new PrismaClient();

const SLUG = "loge-demo";

const ROLE_NAMES: Record<string, string> = {
  "Ordførende Mester / ansvarlig leder": "Erik Holm",
  "Deputert Mester": "Lars Aas",
  "HMS-ansvarlig": "Nina Solberg",
  "Fungerende CM / brannansvarlig": "Anders Lie",
  Husinspektør: "Per Dahl",
  "Driftsansvarlig / vaktmester": "Ole Vik",
  Restauratør: "Mari Moen",
  Kokk: "Jonas Berg",
  Renholdsansvarlig: "Kari Lund",
};

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(12, 0, 0, 0);
  return date;
}

async function main() {
  const plainPassword = process.env.LOGE_DEMO_PASSWORD ?? "";
  if (plainPassword.length < 12) {
    throw new Error("Sett LOGE_DEMO_PASSWORD med minst 12 tegn.");
  }
  const password = await bcrypt.hash(plainPassword, 10);
  const existing = await prisma.tenant.findUnique({ where: { slug: SLUG } });
  if (existing) {
    await prisma.tenant.delete({ where: { id: existing.id } });
  }

  const tenant = await prisma.tenant.create({
    data: {
      name: "Demologe Nova",
      slug: SLUG,
      status: "ACTIVE",
      contactPerson: "Erik Holm",
      contactEmail: "om@loge-demo.hmsnova.no",
      address: "Logeveien 1",
      city: "Oslo",
      postalCode: "0150",
      industry: "frimurerloge",
      employeeCount: 6,
      onboardingStatus: "COMPLETED",
      onboardingCompletedAt: new Date(),
      startpakkeCompleted: true,
      setupGuideHidden: true,
      serviceOfferDismissed: true,
      tavleBannerDismissed: true,
      orgChartManual: true,
      simpleMenuItems: [...FRIMURERLOGE_MENU],
      hmsAnnualPlanEnabled: true,
      hmsContactName: "Nina Solberg",
      hmsContactEmail: "hms@loge-demo.hmsnova.no",
      aiEnabled: false,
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

  const om = await upsertUser("om@loge-demo.hmsnova.no", "Erik Holm", password);
  const hms = await upsertUser("hms@loge-demo.hmsnova.no", "Nina Solberg", password);
  const vaktmester = await upsertUser("vaktmester@loge-demo.hmsnova.no", "Ole Vik", password);
  const kokk = await upsertUser("kokk@loge-demo.hmsnova.no", "Jonas Berg", password);

  await membership(om.id, tenant.id, "ADMIN", "Ordførende Mester");
  await membership(hms.id, tenant.id, "HMS", "HMS-ansvarlig");
  await membership(vaktmester.id, tenant.id, "ANSATT", "Vaktmester");
  await membership(kokk.id, tenant.id, "ANSATT", "Kokk");

  const provision = await provisionIndustryPackage(tenant.id);
  if (!provision.success) {
    throw new Error(provision.error || "Bransjepakken ble ikke lagt inn");
  }
  await ensureTenantHandbook(tenant.id);

  await seedFasit({
    tenantId: tenant.id,
    omId: om.id,
    hmsId: hms.id,
    vaktmesterId: vaktmester.id,
    kokkId: kokk.id,
  });

  const nodes = await prisma.orgChartNode.findMany({
    where: { tenantId: tenant.id },
    select: { id: true, title: true },
  });
  for (const node of nodes) {
    const name = ROLE_NAMES[node.title];
    if (!name) continue;
    await prisma.orgChartNode.update({
      where: { id: node.id },
      data: { name },
    });
  }

  const handbook = await prisma.handbookSection.count({
    where: { version: { handbook: { tenantId: tenant.id } } },
  });
  const risks = await prisma.risk.count({ where: { tenantId: tenant.id } });
  const routines = await prisma.routine.count({ where: { tenantId: tenant.id } });
  const inspections = await prisma.inspection.count({ where: { tenantId: tenant.id } });
  const drills = await prisma.fireDrill.count({ where: { tenantId: tenant.id } });

  console.log("Demologe Nova er klar, med utfylt fasit.");
  console.log("Adresse: http://localhost:3000/login");
  console.log("Passordet er det du satte i LOGE_DEMO_PASSWORD.");
  console.log("Ordførende Mester: om@loge-demo.hmsnova.no");
  console.log("HMS-ansvarlig: hms@loge-demo.hmsnova.no");
  console.log("Vaktmester: vaktmester@loge-demo.hmsnova.no");
  console.log("Kokk: kokk@loge-demo.hmsnova.no");
  console.log("Håndbokkapitler: " + handbook);
  console.log("Risikopunkter: " + risks);
  console.log("Rutiner: " + routines);
  console.log("Vernerunder og kontroller: " + inspections);
  console.log("Brannøvelser: " + drills);
}

export async function seedFasit(input: {
  tenantId: string;
  omId: string;
  hmsId: string;
  vaktmesterId: string;
  kokkId: string;
}) {
  const { tenantId, omId, hmsId, vaktmesterId, kokkId } = input;
  const year = new Date().getFullYear();

  await prisma.routine.deleteMany({
    where: {
      tenantId,
      title: {
        in: [
          "Årlig sakkyndig kontroll av arbeidsutstyr",
          "Avviksbehandling og korrigerende tiltak",
          "Brannvernrutine",
          "Daglig kontroll før bruk av gaffeltruck og kran",
          "Debrief etter hvert oppdrag",
          "Elektrisk sikkerhet, anlegg og elektrisk arbeidsutstyr",
          "Opplæring av nye konsulenter",
        ],
      },
    },
  });

  const departments = await prisma.department.findMany({
    where: { tenantId },
    select: { id: true, name: true },
  });
  const departmentId = (name: string) => departments.find((item) => item.name === name)?.id;
  await prisma.userTenant.update({
    where: { userId_tenantId: { userId: vaktmesterId, tenantId } },
    data: { departmentId: departmentId("Drift og hus") },
  });
  await prisma.userTenant.update({
    where: { userId_tenantId: { userId: kokkId, tenantId } },
    data: { departmentId: departmentId("Kjøkken og servering") },
  });
  await prisma.userTenant.update({
    where: { userId_tenantId: { userId: hmsId, tenantId } },
    data: { departmentId: departmentId("Embedskollegium") },
  });

  await prisma.goal.createMany({
    data: [
      {
        tenantId,
        title: "Ingen alvorlige skader i logen",
        description: "Skader og ulykker skal ikke forekomme. Målet er satt av Ordførende Mester sammen med embedsverket. IK-HMS § 5 nr. 4.",
        category: "HMS",
        targetValue: 0,
        currentValue: 0,
        unit: "alvorlige skader",
        year,
        ownerId: omId,
        status: "ACTIVE",
      },
      {
        tenantId,
        title: "Vernerunde gjennomført",
        description: "Minst én vernerunde i året, med Ordførende Mester, HMS-ansvarlig og husinspektør eller driftsansvarlig.",
        category: "HMS",
        targetValue: 1,
        currentValue: 1,
        unit: "runder",
        year,
        ownerId: omId,
        status: "ACHIEVED",
      },
      {
        tenantId,
        title: "Brannutstyr og varslere kontrollert",
        description: "Årlig kontroll av slokkeutstyr, varslere og rømningsveier i ordenshuset.",
        category: "HMS",
        targetValue: 1,
        currentValue: 1,
        unit: "kontroller",
        year,
        ownerId: hmsId,
        status: "ACHIEVED",
      },
    ],
  });

  const routine = async (title: string, category: string, legalReference: string, formaal: string, ansvar: string[], gjennomforing: string[]) => {
    await prisma.routine.create({
      data: {
        tenantId,
        documentKind: "RUTINE",
        title,
        description: formaal,
        category,
        legalReference,
        status: "ACTIVE",
        responsibleId: hmsId,
        reviewIntervalMonths: 12,
        lastReviewedAt: daysFromNow(-40),
        nextReviewAt: daysFromNow(325),
        createdBy: omId,
        content: {
          formaal,
          omfang: "Demologe Nova og fellesarealene logen bruker i ordenshuset.",
          ansvar,
          gjennomforing,
          dokumentasjon: ["Utført arbeid registreres i HMS Nova og kan vises ved gjennomgang."],
          revisjon: "Minst årlig, og når lokalene eller arbeidet endres.",
        },
      },
    });
  };

  await routine(
    "Avviksbehandling",
    "HMS",
    "IK-HMS § 5 nr. 7, AML § 5-2",
    "Feil og mangler skal meldes, rettes og brukes til å hindre gjentakelse.",
    ["Den som oppdager forholdet, melder det.", "HMS-ansvarlig vurderer saken.", "Ordførende Mester er ansvarlig for at fristen holdes."],
    ["Stans umiddelbar fare.", "Registrer avviket med sted og hva som er gjort med en gang.", "Alvorlig personskade og dødsfall varsles straks til Arbeidstilsynet og politiet."],
  );
  await routine(
    "Vernerunde",
    "HMS",
    "IK-HMS § 5 nr. 6 og nr. 7",
    "Kartlegge lokaler, ergonomi, kjemikalier og rømning minst én gang i året.",
    ["Ordførende Mester kaller inn.", "HMS-ansvarlig fører sjekklisten.", "Husinspektør eller vaktmester deltar der huset er felles."],
    ["Gå logesal, garderobe, kjøkken, lager og rømningsveier.", "Hvert funn får ansvarlig og frist.", "Neste runde settes opp før denne lukkes."],
  );
  await routine(
    "Brann, rømning og slokkeutstyr",
    "Brann",
    "Forskrift om brannforebygging",
    "De som er i huset under møte, skal komme seg ut, og slokkeutstyret skal virke.",
    ["Fungerende CM leder evakuering under møte.", "Brannansvarlig følger opp utstyr.", "HMS-ansvarlig tar vare på dokumentasjonen."],
    ["Rømningsveier holdes frie.", "Slokkeutstyr og varslere kontrolleres årlig.", "Evakuering øves, og forbedringer skrives ned."],
  );
  await routine(
    "El-kontroll av egne lokaler",
    "HMS",
    "El-tilsynsloven",
    "Det elektriske anlegget skal kontrolleres av registrert installatør.",
    ["Ordførende Mester sørger for at kontrollen blir avtalt.", "Vaktmester følger installatøren i huset."],
    ["Avtal kontroll minst én gang i året.", "Feil utbedres av installatør.", "Rapporten lagres og avvik meldes hvis noe er utrygt."],
  );
  await routine(
    "Hjertestarter",
    "Beredskap",
    "AML § 3-1 og § 4-2",
    "Hjertestarteren skal virke, og de som skal bruke den, skal ha øvd.",
    ["Ordførende Mester er ansvarlig.", "Fungerende CM øver brukerne."],
    ["Kontroller apparatet to ganger i året.", "Gjennomfør opplæring to ganger i året.", "Noter dato, deltaker og neste frist."],
  );
  await routine(
    "Opplæring i logens HMS",
    "Opplæring",
    "AML § 3-2 og § 3-5",
    "Den som har et ansvar, og den som utfører arbeid, skal kunne oppgaven.",
    ["Ordførende Mester har egen HMS-opplæring.", "HMS-ansvarlig holder logens gjennomgang minst årlig."],
    ["Nye ansatte får gjennomgang før de arbeider alene.", "Kokk får opplæring i mattrygghet.", "Den som bruker kjemikalier, får gjennomgang av stoffkartoteket."],
  );
  await routine(
    "Stoffkartotek",
    "Kjemikalier",
    "AML § 4-5",
    "Farlige stoffer i renhold og på kjøkken skal være kjent der de brukes.",
    ["Vaktmester og kokk melder nye produkter.", "HMS-ansvarlig holder oversikten."],
    ["Krev sikkerhetsdatablad ved innkjøp.", "Oppbevar stoffet i originalemballasje.", "Databladet skal også ligge der stoffet brukes."],
  );
  await routine(
    "Innleie av firma",
    "HMS",
    "AML § 2-2",
    "Innleid kjøkken, renhold og vedlikehold skal ha et HMS-system i bruk.",
    ["Ordførende Mester stiller kravet før arbeidet starter."],
    ["Be om bekreftelse på at firmaet arbeider systematisk med HMS.", "Elektrisk arbeid utføres av registrert installatør.", "Lagre bekreftelsen sammen med oppdraget."],
  );
  await routine(
    "Orden og renhold",
    "Drift",
    "Arbeidsplassforskriften",
    "Fellesarealer, kjøkken og rømningsveier skal være ryddige.",
    ["Renholdsansvarlig følger renholdet.", "Vaktmester følger orden i lager og ute."],
    ["Renhold etter møte og servering.", "Lager skal ikke sperre nødutgang.", "Avvik meldes når noe blir stående."],
  );

  const templates = await prisma.inspectionTemplate.findMany({
    where: { tenantId },
    select: { id: true, name: true, checklist: true, riskCategory: true },
  });
  const vernerundeTemplate = templates.find((item) => item.name.startsWith("Vernerunde"));
  const brannTemplate = templates.find((item) => item.name.startsWith("Brann"));

  const vernerunde = await prisma.inspection.create({
    data: {
      tenantId,
      title: "Vernerunde i logesal, garderobe og kjøkken",
      description: "Årlig runde. Ordførende Mester, HMS-ansvarlig og vaktmester deltok. Ett forhold står åpent.",
      type: "VERNERUNDE",
      status: "COMPLETED",
      scheduledDate: daysFromNow(-80),
      completedDate: daysFromNow(-80),
      location: "Ordenshuset, Demologe Nova",
      area: "Logesal, garderobe, kjøkken og lager",
      riskCategory: vernerundeTemplate?.riskCategory ?? "SAFETY",
      templateId: vernerundeTemplate?.id,
      conductedBy: omId,
      participants: JSON.stringify([omId, hmsId, vaktmesterId]),
      checklist: markChecklist(vernerundeTemplate?.checklist, "Lager sperrer ikke nødutgang"),
      followUpById: hmsId,
      nextInspection: daysFromNow(280),
      createdBy: hmsId,
      findings: {
        create: [
          {
            title: "Kasser sperrer delvis nødutgangen i garderoben",
            description: "Tomgods og stoler står foran den innerste rømningsdøren. Døren kan åpnes, men veien er ikke fri.",
            severity: 3,
            location: "Garderobe",
            status: "OPEN",
            responsibleId: vaktmesterId,
            dueDate: daysFromNow(14),
          },
          {
            title: "Løst trinn i trappen til kjøkkenet",
            description: "Trinnet ble skrudd fast samme kveld. Ny kontroll ved neste runde.",
            severity: 2,
            location: "Trapp til kjøkken",
            status: "CLOSED",
            responsibleId: vaktmesterId,
            dueDate: daysFromNow(-70),
            resolvedAt: daysFromNow(-70),
            resolutionNotes: "Trinnet er festet. Området er ryddet.",
          },
        ],
      },
    },
  });

  await prisma.inspection.create({
    data: {
      tenantId,
      title: "Neste vernerunde",
      description: "Planlagt oppfølging. Det åpne funnet i garderoben skal være lukket før runden.",
      type: "VERNERUNDE",
      status: "PLANNED",
      scheduledDate: daysFromNow(280),
      location: "Ordenshuset, Demologe Nova",
      templateId: vernerundeTemplate?.id,
      conductedBy: omId,
      checklist: vernerundeTemplate?.checklist ?? undefined,
      createdBy: hmsId,
    },
  });

  await prisma.inspection.create({
    data: {
      tenantId,
      title: "Kontroll av slokkeutstyr, varslere og rømning",
      description: "Årlig kontroll. Alle punkter er i orden. Rømningsveien i garderoben følges som eget funn fra vernerunden.",
      type: "HMS_INSPEKSJON",
      status: "COMPLETED",
      scheduledDate: daysFromNow(-50),
      completedDate: daysFromNow(-50),
      location: "Ordenshuset",
      riskCategory: "SAFETY",
      templateId: brannTemplate?.id,
      conductedBy: hmsId,
      checklist: markChecklist(brannTemplate?.checklist, ""),
      createdBy: hmsId,
    },
  });

  await prisma.inspection.create({
    data: {
      tenantId,
      title: "El-kontroll utført av installatør",
      description: "Registrert installatør har kontrollert anlegget. Ingen feil som krevde utkobling. Rapporten er mottatt av vaktmester.",
      type: "HMS_INSPEKSJON",
      status: "COMPLETED",
      scheduledDate: daysFromNow(-100),
      completedDate: daysFromNow(-100),
      location: "Egne lokaler i ordenshuset",
      riskCategory: "SAFETY",
      conductedBy: omId,
      participants: JSON.stringify([vaktmesterId]),
      createdBy: hmsId,
    },
  });

  await prisma.fireDrill.create({
    data: {
      tenantId,
      title: "Evakuering under møte",
      drillType: "EVACUATION",
      isAnnounced: true,
      status: "EVALUATED",
      plannedDate: daysFromNow(-60),
      location: "Logesal",
      responsibleId: hmsId,
      objectives: "Alle som er i salen, skal kjenne nærmeste rømningsvei og samlingsplass.",
      scenario: "Brannalarm under møte. Fungerende CM leder evakueringen.",
      sharedPremises: true,
      buildingOwnerCoordinated: true,
      buildingOwnerName: "Husinspektøren i ordenshuset",
      otherTenantsInformed: true,
      fullBuildingEvacuation: false,
      completedAt: daysFromNow(-60),
      actualParticipantCount: 42,
      evacuationTimeSeconds: 180,
      observations: "Samlingsplassen var kjent. Døren i garderoben var delvis blokkert og er tatt inn i vernerunden.",
      objectivesAchieved: "PARTIAL",
      evaluation: "Evakueringen virket. Rømningsveien i garderoben må holdes fri før neste møte.",
      improvementPoints: "Flytt kassene foran nødutgangen. Gjenta gjennomgangen for servering som kommer etter at møtet har startet.",
      procedureChangesNeeded: false,
      evaluatedBy: hmsId,
      evaluatedAt: daysFromNow(-58),
    },
  });

  await prisma.fireDrill.create({
    data: {
      tenantId,
      title: "Slokkeøvelse og kontroll av hjertestarter",
      drillType: "FIRE_SUPPRESSION",
      isAnnounced: true,
      status: "PLANNED",
      plannedDate: daysFromNow(90),
      location: "Gårdsrommet",
      responsibleId: hmsId,
      objectives: "Andre gjennomgang i år av slokkeutstyr og hjertestarter.",
      sharedPremises: true,
      buildingOwnerCoordinated: true,
      buildingOwnerName: "Husinspektøren i ordenshuset",
    },
  });

  await prisma.incident.create({
    data: {
      tenantId,
      avviksnummer: `AV-${year}-001`,
      type: "NESTEN",
      title: "Rømningsvei delvis blokkert i garderoben",
      description: "Kasser sto foran nødutgangen da salen ble ryddet etter møte. Ingen ble skadet. Forholdet er det samme som det åpne funnet på vernerunden.",
      severity: 3,
      occurredAt: daysFromNow(-80),
      reportedBy: vaktmesterId,
      responsibleId: hmsId,
      location: "Garderobe",
      immediateAction: "Noe av godset ble flyttet slik at døren kan åpnes. Resten har frist.",
      status: "ACTION_TAKEN",
      stage: "ACTIONS_DEFINED",
    },
  });

  await prisma.chemical.createMany({
    data: [
      {
        tenantId,
        productName: "Gulvrenhold, konsentrat",
        supplier: "Lokal grossist",
        hazardClass: "Irriterende",
        location: "Låst skap i vaskerommet",
        quantity: 5,
        unit: "liter",
        status: "ACTIVE",
        notes: "Sikkerhetsdatablad ligger i skapet og i stoffkartoteket. Brukes av renhold.",
        lastVerifiedAt: daysFromNow(-40),
        lastVerifiedBy: hmsId,
      },
      {
        tenantId,
        productName: "Maskinoppvask",
        supplier: "Lokal grossist",
        hazardClass: "Etsende",
        location: "Under benken på oppvasken, originaldunk",
        quantity: 10,
        unit: "liter",
        status: "ACTIVE",
        notes: "Bare kokk og restauratør bruker dunken. Hansker ligger ved benken.",
        lastVerifiedAt: daysFromNow(-40),
        lastVerifiedBy: kokkId,
      },
    ],
  });

  const courses: Array<{ userId: string; courseKey: string; title: string; provider: string; daysAgo: number }> = [
    { userId: omId, courseKey: "frimurer_hms_om", title: "HMS-opplæring for Ordførende Mester", provider: "Intern opplæring", daysAgo: 200 },
    { userId: hmsId, courseKey: "frimurer_hms_rutiner", title: "Opplæring i logens HMS-rutiner", provider: "Demologe Nova", daysAgo: 40 },
    { userId: hmsId, courseKey: "frimurer_brann", title: "Brann og evakuering", provider: "Demologe Nova", daysAgo: 60 },
    { userId: hmsId, courseKey: "frimurer_forstehjelp", title: "Førstehjelp og hjertestarter", provider: "Demologe Nova", daysAgo: 60 },
    { userId: vaktmesterId, courseKey: "frimurer_kjemikalier", title: "Stoffkartotek for renhold og kjøkken", provider: "Demologe Nova", daysAgo: 30 },
    { userId: kokkId, courseKey: "frimurer_mat", title: "Mattrygghet for kjøkken og servering", provider: "Demologe Nova", daysAgo: 25 },
    { userId: kokkId, courseKey: "frimurer_brann", title: "Brann og evakuering", provider: "Demologe Nova", daysAgo: 60 },
  ];
  await prisma.training.createMany({
    data: courses.map((course) => ({
      tenantId,
      userId: course.userId,
      courseKey: course.courseKey,
      title: course.title,
      provider: course.provider,
      completedAt: daysFromNow(-course.daysAgo),
      isRequired: true,
      createdBy: hmsId,
    })),
  });

  const done = [
    "management_review",
    "risk_assessment",
    "hms_goals",
    "document_review",
    "chemical_inventory",
    "inspections",
    "training",
    "emergency_drill",
    "whistleblowing",
    "legal_changes",
    "frimurer_kollegium",
    "frimurer_el_kontroll",
    "frimurer_brannutstyr",
    "frimurer_hjertestarter",
    "frimurer_om_opplaering",
  ];
  await prisma.hmsAnnualPlanCompletion.createMany({
    data: done.map((stepKey) => ({
      tenantId,
      year,
      stepKey,
      status: "COMPLETED" as const,
      completedAt: daysFromNow(-20),
      completedByUserId: hmsId,
      note: "Gjennomført i årets fasit for Demologe Nova.",
    })),
  });

  const version = await prisma.handbookVersion.findFirst({
    where: { handbook: { tenantId } },
    select: { id: true, handbookId: true },
  });
  if (version) {
    await prisma.handbookVersion.update({
      where: { id: version.id },
      data: {
        status: "APPROVED",
        changeNote: "Godkjent fasit for hvordan logen driver HMS.",
        approvedById: omId,
        approvedAt: daysFromNow(-20),
        publishedAt: daysFromNow(-20),
      },
    });
    await prisma.hmsHandbook.update({
      where: { id: version.handbookId },
      data: { currentVersionId: version.id, lastReviewedAt: daysFromNow(-20), reviewedById: omId },
    });
  }

  void vernerunde;
}

function markChecklist(checklist: unknown, openTitle: string) {
  if (!checklist || typeof checklist !== "object" || !("items" in checklist)) return undefined;
  const items = (checklist as { items: Array<{ type: string; title: string; checked?: boolean }> }).items;
  return {
    items: items.map((item) =>
      item.type === "item" ? { ...item, checked: item.title !== openTitle } : item,
    ),
  };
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
  role: "ADMIN" | "HMS" | "ANSATT",
  position: string,
) {
  await prisma.userTenant.create({
    data: { userId, tenantId, role, position },
  });
  await prisma.user.update({ where: { id: userId }, data: { lastTenantId: tenantId } });
}

const entry = process.argv[1]?.replaceAll("\\", "/") ?? "";
if (entry.endsWith("prisma/seed-frimurerloge.ts")) {
  main()
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
