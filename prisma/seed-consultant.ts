/**
 * Demo: Miljøfyrtårn-konsulenten Grønn Kurs AS.
 * Tre betalende kunder i ulik fremdrift, én på prøve, og konsulentens eget skall uten faktura.
 *
 * Kjør: npm run db:seed:konsulent
 * Innlogging: Demo2026!
 */

import { PrismaClient, type EcoLighthouseStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { ECO_LIGHTHOUSE_CRITERIA } from "../src/lib/eco-lighthouse-criteria";

const prisma = new PrismaClient();

const PASSWORD = "Demo2026!";
const GROUP_SLUG = "gronn-kurs";
const INVITE_CODE = "gronn-kurs";

const shell = {
  slug: "gronn-kurs-as",
  name: "Grønn Kurs AS",
  orgNumber: "933000001",
  city: "Bergen",
  adminEmail: "konsulent@gronnkurs.no",
  adminName: "Nora Konsulent",
};

const customers = [
  {
    key: "ready",
    slug: "demo-fjordkontoret",
    name: "Fjordkontoret AS",
    orgNumber: "933000101",
    city: "Bergen",
    employeeCount: 14,
    adminEmail: "leder@fjordkontoret.no",
    adminName: "Ida Fjord",
    subscriptionStatus: "ACTIVE" as const,
    price: 3600,
    aiEnabled: true,
  },
  {
    key: "mid",
    slug: "demo-kystbygg",
    name: "Kystbygg AS",
    orgNumber: "933000102",
    city: "Ålesund",
    employeeCount: 22,
    adminEmail: "leder@kystbygg.no",
    adminName: "Per Kyst",
    subscriptionStatus: "ACTIVE" as const,
    price: 3600,
    aiEnabled: false,
  },
  {
    key: "behind",
    slug: "demo-havna-renhold",
    name: "Havna Renhold AS",
    orgNumber: "933000103",
    city: "Florø",
    employeeCount: 9,
    adminEmail: "leder@havnarenhold.no",
    adminName: "Mari Havn",
    subscriptionStatus: "ACTIVE" as const,
    price: 3600,
    aiEnabled: false,
  },
  {
    key: "trial",
    slug: "demo-trialverkstedet",
    name: "Trialverkstedet AS",
    orgNumber: "933000104",
    city: "Stord",
    employeeCount: 6,
    adminEmail: "leder@trialverkstedet.no",
    adminName: "Jon Prøve",
    subscriptionStatus: "TRIAL" as const,
    price: 3600,
    aiEnabled: false,
  },
];

async function userWithPassword(email: string, name: string) {
  const password = await bcrypt.hash(PASSWORD, 10);
  return prisma.user.upsert({
    where: { email },
    update: { name, password, emailVerified: new Date() },
    create: { email, name, password, emailVerified: new Date() },
  });
}

async function main() {
  console.log("Grønn Kurs – konsulentdemo\n");
  const now = new Date();
  const recent = new Date(now);
  recent.setMonth(recent.getMonth() - 2);
  const priorYear = new Date(now.getFullYear() - 1, 5, 12);
  const overdue = new Date(now);
  overdue.setDate(overdue.getDate() - 40);
  const periodEnd = new Date(now);
  periodEnd.setFullYear(periodEnd.getFullYear() + 1);

  const group = await prisma.corporateGroup.upsert({
    where: { slug: GROUP_SLUG },
    update: {
      name: "Grønn Kurs AS",
      orgNumber: shell.orgNumber,
      contactEmail: shell.adminEmail,
      kind: "CONSULTANT",
      commissionOrePerTenantMonth: 10_000,
      consultantApproved: true,
      inviteCode: INVITE_CODE,
    },
    create: {
      name: "Grønn Kurs AS",
      slug: GROUP_SLUG,
      orgNumber: shell.orgNumber,
      contactEmail: shell.adminEmail,
      contactPhone: "+47 55 10 20 30",
      kind: "CONSULTANT",
      commissionOrePerTenantMonth: 10_000,
      consultantApproved: true,
      inviteCode: INVITE_CODE,
    },
  });

  const consultant = await userWithPassword(shell.adminEmail, shell.adminName);
  const shellTenant = await prisma.tenant.upsert({
    where: { slug: shell.slug },
    update: {
      name: shell.name,
      status: "ACTIVE",
      onboardingStatus: "COMPLETED",
      industry: "consulting",
    },
    create: {
      name: shell.name,
      slug: shell.slug,
      orgNumber: shell.orgNumber,
      industry: "consulting",
      status: "ACTIVE",
      city: shell.city,
      contactEmail: shell.adminEmail,
      contactPerson: shell.adminName,
      employeeCount: 4,
      onboardingStatus: "COMPLETED",
      onboardingCompletedAt: new Date("2026-08-01"),
      startpakkeCompleted: true,
      setupGuideHidden: true,
      termsAcceptedAt: new Date("2026-08-01"),
    },
  });
  await prisma.subscription.upsert({
    where: { tenantId: shellTenant.id },
    update: { status: "ACTIVE", price: 0, plan: "ENTERPRISE", billingInterval: "YEARLY" },
    create: {
      tenantId: shellTenant.id,
      plan: "ENTERPRISE",
      status: "ACTIVE",
      price: 0,
      billingInterval: "YEARLY",
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
    },
  });
  await prisma.userTenant.upsert({
    where: { userId_tenantId: { userId: consultant.id, tenantId: shellTenant.id } },
    update: { role: "ADMIN" },
    create: { userId: consultant.id, tenantId: shellTenant.id, role: "ADMIN", position: "Miljøfyrtårn-konsulent" },
  });
  await prisma.user.update({ where: { id: consultant.id }, data: { lastTenantId: shellTenant.id } });
  await prisma.corporateGroupUser.upsert({
    where: { groupId_userId: { groupId: group.id, userId: consultant.id } },
    update: { role: "GROUP_ADMIN" },
    create: { groupId: group.id, userId: consultant.id, role: "GROUP_ADMIN" },
  });

  for (const customer of customers) {
    const admin = await userWithPassword(customer.adminEmail, customer.adminName);
    const tenant = await prisma.tenant.upsert({
      where: { slug: customer.slug },
      update: {
        name: customer.name,
        status: "ACTIVE",
        aiEnabled: customer.aiEnabled,
        onboardingStatus: "COMPLETED",
        industry: "office",
      },
      create: {
        name: customer.name,
        slug: customer.slug,
        orgNumber: customer.orgNumber,
        industry: "office",
        status: "ACTIVE",
        city: customer.city,
        contactEmail: customer.adminEmail,
        contactPerson: customer.adminName,
        employeeCount: customer.employeeCount,
        aiEnabled: customer.aiEnabled,
        onboardingStatus: "COMPLETED",
        onboardingCompletedAt: new Date("2026-09-01"),
        startpakkeCompleted: true,
        setupGuideHidden: true,
        termsAcceptedAt: new Date("2026-09-01"),
      },
    });
    await prisma.subscription.upsert({
      where: { tenantId: tenant.id },
      update: {
        status: customer.subscriptionStatus,
        price: customer.price,
        plan: "PROFESSIONAL",
        billingInterval: "YEARLY",
      },
      create: {
        tenantId: tenant.id,
        plan: "PROFESSIONAL",
        status: customer.subscriptionStatus,
        price: customer.price,
        billingInterval: "YEARLY",
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });
    await prisma.userTenant.upsert({
      where: { userId_tenantId: { userId: admin.id, tenantId: tenant.id } },
      update: { role: "ADMIN" },
      create: {
        userId: admin.id,
        tenantId: tenant.id,
        role: "ADMIN",
        position: "Daglig leder",
      },
    });
    await prisma.user.update({ where: { id: admin.id }, data: { lastTenantId: tenant.id } });
    await prisma.corporateGroupTenant.upsert({
      where: { groupId_tenantId: { groupId: group.id, tenantId: tenant.id } },
      update: { status: "ACTIVE" },
      create: { groupId: group.id, tenantId: tenant.id, status: "ACTIVE" },
    });
    await prisma.userTenant.upsert({
      where: { userId_tenantId: { userId: consultant.id, tenantId: tenant.id } },
      update: {
        role: "HMS",
        isExternalConsultant: true,
        consultantAccessSource: "SUPERADMIN",
        consultantAccessGrantedAt: now,
      },
      create: {
        userId: consultant.id,
        tenantId: tenant.id,
        role: "HMS",
        isExternalConsultant: true,
        consultantAccessSource: "SUPERADMIN",
        consultantAccessGrantedAt: now,
        position: "HMS-konsulent",
      },
    });

    await clearCustomer(tenant.id);
    await seedChecklist(tenant.id, admin.id);
    if (customer.key === "ready") await seedReady(tenant.id, admin.id, recent, priorYear);
    if (customer.key === "mid") await seedMid(tenant.id, admin.id, recent, overdue);
    if (customer.key === "behind") await seedBehind(tenant.id, overdue);
    if (customer.key === "trial") await seedTrial(tenant.id, admin.id, recent);
    console.log(`  ${customer.name} – ${customer.adminEmail}`);
  }

  console.log("\nDemoen er klar.");
  console.log("Passord for alle: Demo2026!");
  console.log("Konsulent (åpne Konsern i menyen): konsulent@gronnkurs.no");
  console.log("Invitasjonslenke: /registrer-bedrift?konsulent=gronn-kurs");
  console.log("Nesten klar kunde: leder@fjordkontoret.no");
  console.log("På vei, mangler årsdata: leder@kystbygg.no");
  console.log("Henger etter: leder@havnarenhold.no");
  console.log("Prøveperiode, teller ikke i provisjon: leder@trialverkstedet.no");
  console.log("Oppgjør i admin: /admin/konsulenter — 3 bedrifter × 100 kr = 300 kr.");
  console.log("Fjordkontoret har AI på. Det endrer ikke provisjonen.");
}

async function clearCustomer(tenantId: string) {
  await prisma.ecoLighthouseItem.deleteMany({ where: { tenantId } });
  await prisma.kpiMeasurement.deleteMany({ where: { tenantId } });
  await prisma.environmentalMeasurement.deleteMany({ where: { tenantId } });
  await prisma.goal.deleteMany({ where: { tenantId, category: "ENVIRONMENT" } });
  await prisma.environmentalAspect.deleteMany({ where: { tenantId } });
  await prisma.inspectionFinding.deleteMany({ where: { inspection: { tenantId } } });
  await prisma.inspection.deleteMany({ where: { tenantId } });
  await prisma.fireDrill.deleteMany({ where: { tenantId } });
  await prisma.training.deleteMany({ where: { tenantId, courseKey: "first-aid" } });
  await prisma.managementReview.deleteMany({ where: { tenantId } });
  await prisma.document.deleteMany({
    where: { tenantId, slug: { in: ["miljopolicy", "lover-miljo"] } },
  });
  await prisma.supplier.deleteMany({ where: { tenantId, name: "Kontorleverandøren AS" } });
  await prisma.hmsHandbook.deleteMany({ where: { tenantId } });
}

async function seedChecklist(tenantId: string, ownerId: string) {
  await prisma.ecoLighthouseItem.createMany({
    data: ECO_LIGHTHOUSE_CRITERIA.map((criterion) => ({
      tenantId,
      criterionId: criterion.id,
      theme: criterion.theme,
      title: criterion.title,
      summary: criterion.summary,
      ownerId,
    })),
  });
}

async function mark(
  tenantId: string,
  criterionId: string,
  status: EcoLighthouseStatus,
  extra?: { comment?: string; dueDate?: Date }
) {
  await prisma.ecoLighthouseItem.update({
    where: { tenantId_criterionId: { tenantId, criterionId } },
    data: {
      status,
      comment: extra?.comment,
      dueDate: extra?.dueDate,
    },
  });
}

async function seedReady(tenantId: string, userId: string, recent: Date, priorYear: Date) {
  await prisma.document.createMany({
    data: [
      {
        tenantId,
        kind: "POLICY",
        title: "Policy for klima, miljø og arbeidsmiljø",
        slug: "miljopolicy",
        version: "1.0",
        status: "APPROVED",
        fileKey: "demo/miljopolicy.pdf",
        approvedAt: recent,
        approvedBy: userId,
      },
      {
        tenantId,
        kind: "LAW",
        title: "Lover og forskrifter for klima og arbeidsmiljø",
        slug: "lover-miljo",
        version: "1.0",
        status: "APPROVED",
        fileKey: "demo/lover-miljo.pdf",
        approvedAt: recent,
        approvedBy: userId,
      },
    ],
  });
  const energy = await prisma.environmentalAspect.create({
    data: {
      tenantId,
      title: "Strøm i kontorlokalene",
      category: "ENERGY",
      severity: 3,
      likelihood: 3,
      significanceScore: 9,
      ownerId: userId,
      contextClimate: true,
    },
  });
  await prisma.environmentalAspect.create({
    data: {
      tenantId,
      title: "Restavfall og papir",
      category: "WASTE",
      severity: 2,
      likelihood: 3,
      significanceScore: 6,
      ownerId: userId,
    },
  });
  await prisma.environmentalAspect.create({
    data: {
      tenantId,
      title: "Uteareal ved inngangen",
      category: "BIODIVERSITY",
      severity: 1,
      likelihood: 2,
      significanceScore: 2,
      contextBiodiversity: true,
      ownerId: userId,
    },
  });
  await prisma.environmentalMeasurement.create({
    data: {
      tenantId,
      aspectId: energy.id,
      parameter: "Strømforbruk",
      unit: "kWh",
      measuredValue: 18400,
      measurementDate: priorYear,
      responsibleId: userId,
    },
  });
  const goal = await prisma.goal.create({
    data: {
      tenantId,
      title: "Ingen miljøhendelser",
      category: "ENVIRONMENT",
      targetValue: 0,
      currentValue: 0,
      unit: "antall",
      year: priorYear.getFullYear(),
      deadline: new Date(priorYear.getFullYear(), 11, 31),
      ownerId: userId,
      status: "ACHIEVED",
    },
  });
  await prisma.kpiMeasurement.create({
    data: {
      tenantId,
      goalId: goal.id,
      value: 0,
      measurementDate: priorYear,
      measurementType: "MANUAL",
      measuredById: userId,
    },
  });
  await prisma.inspection.create({
    data: {
      tenantId,
      title: "Vernerunde kontor",
      type: "VERNERUNDE",
      status: "COMPLETED",
      scheduledDate: recent,
      completedDate: recent,
      conductedBy: userId,
    },
  });
  await prisma.fireDrill.create({
    data: {
      tenantId,
      title: "Brannøvelse høst",
      status: "EVALUATED",
      plannedDate: recent,
      completedAt: recent,
      location: "Kontor",
      responsibleId: userId,
      objectives: "Alle kjenner rømningsveiene.",
    },
  });
  await prisma.training.create({
    data: {
      tenantId,
      userId,
      courseKey: "first-aid",
      title: "Grunnleggende førstehjelp",
      provider: "Røde Kors",
      completedAt: recent,
    },
  });
  await prisma.managementReview.create({
    data: {
      tenantId,
      title: "Ledelsens gjennomgang av miljøarbeidet",
      reviewDate: recent,
      period: String(recent.getFullYear()),
      conductedBy: userId,
      status: "APPROVED",
      environmentSummary: "Målene for året er vurdert. Null miljøhendelser er holdt.",
    },
  });
  await prisma.hmsHandbook.upsert({
    where: { tenantId },
    update: { lastReviewedAt: recent, reviewedById: userId },
    create: { tenantId, lastReviewedAt: recent, reviewedById: userId },
  });
  await prisma.supplier.create({
    data: {
      tenantId,
      name: "Kontorleverandøren AS",
      status: "APPROVED",
      requirements: "Leverandøren skal dokumentere miljømerking og arbeidsvilkår i leverandørkjeden.",
    },
  });

  const documented = ["2154", "2164", "2166", "2167", "2172", "2247", "2163", "2165", "2148"];
  for (const id of documented) {
    await mark(tenantId, id, "DOCUMENTED", { comment: "Ligger i miljøpermen som nå føres her." });
  }
  await mark(tenantId, "2180", "NOT_RELEVANT", { comment: "Ingen datterselskaper." });
  await mark(tenantId, "2170", "NOT_RELEVANT", { comment: "Vi leier lokalene og er ikke byggeier." });
}

async function seedMid(tenantId: string, userId: string, recent: Date, overdue: Date) {
  await prisma.document.create({
    data: {
      tenantId,
      kind: "POLICY",
      title: "Miljøpolicy",
      slug: "miljopolicy",
      version: "1.0",
      status: "APPROVED",
      fileKey: "demo/miljopolicy.pdf",
      approvedBy: userId,
      approvedAt: recent,
    },
  });
  await prisma.environmentalAspect.create({
    data: {
      tenantId,
      title: "Drivstoff på servicebiler",
      category: "EMISSIONS",
      severity: 4,
      likelihood: 3,
      significanceScore: 12,
      contextClimate: true,
      ownerId: userId,
    },
  });
  await prisma.goal.create({
    data: {
      tenantId,
      title: "Kutt drivstofforbruk med 10 prosent",
      category: "ENVIRONMENT",
      targetValue: 10,
      unit: "prosent",
      year: new Date().getFullYear(),
      deadline: new Date(new Date().getFullYear(), 11, 31),
      ownerId: userId,
      status: "ACTIVE",
    },
  });
  await prisma.inspection.create({
    data: {
      tenantId,
      title: "Vernerunde verksted",
      type: "VERNERUNDE",
      status: "COMPLETED",
      scheduledDate: recent,
      completedDate: recent,
      conductedBy: userId,
    },
  });
  await prisma.fireDrill.create({
    data: {
      tenantId,
      title: "Brannøvelse",
      status: "COMPLETED",
      plannedDate: recent,
      completedAt: recent,
      location: "Verksted",
      responsibleId: userId,
      objectives: "Øve evakuering.",
    },
  });
  await prisma.training.create({
    data: {
      tenantId,
      userId,
      courseKey: "first-aid",
      title: "Grunnleggende førstehjelp",
      provider: "Internt",
      completedAt: recent,
    },
  });
  await prisma.hmsHandbook.upsert({
    where: { tenantId },
    update: { lastReviewedAt: recent },
    create: { tenantId, lastReviewedAt: recent, reviewedById: userId },
  });
  await mark(tenantId, "2161", "IN_PROGRESS", {
    comment: "Venter på strømtall fra utleier for i fjor.",
    dueDate: overdue,
  });
  await mark(tenantId, "2167", "NOT_STARTED", { dueDate: overdue });
  await mark(tenantId, "2180", "NOT_RELEVANT", { comment: "Ingen datterselskaper." });
  await mark(tenantId, "2170", "NOT_RELEVANT", { comment: "Ikke byggeier." });
}

async function seedBehind(tenantId: string, overdue: Date) {
  await mark(tenantId, "2157", "NOT_STARTED", { dueDate: overdue, comment: "Målene er ikke skrevet ned." });
  await mark(tenantId, "2161", "NOT_STARTED", { dueDate: overdue, comment: "Ingen tall for fjoråret." });
  await mark(tenantId, "2155", "IN_PROGRESS", { comment: "Policyen er påbegynt, ikke vedtatt." });
}

async function seedTrial(tenantId: string, userId: string, recent: Date) {
  await prisma.inspection.create({
    data: {
      tenantId,
      title: "Første vernerunde",
      type: "VERNERUNDE",
      status: "COMPLETED",
      scheduledDate: recent,
      completedDate: recent,
      conductedBy: userId,
    },
  });
  await mark(tenantId, "2154", "IN_PROGRESS", { comment: "Én ansvarlig er pekt ut. Den andre mangler." });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
