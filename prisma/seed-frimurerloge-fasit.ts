/**
 * Fasitloge i den databasen DATABASE_URL peker på.
 * Brukes til visningen 4. januar. Rører bare slug loge-fasit.
 *
 * På serveren:
 *   SEED_FRIMURERLOGE_FASIT=1 FRIMURERLOGE_FASIT_PASSWORD="et-langt-passord" npm run db:seed:loge-fasit
 *
 * Finnes logen fra før, stoppes skriptet. Bygg den på nytt med FRIMURERLOGE_FASIT_RESET=1.
 * Passordet skrives ikke i kildekoden og skrives ikke ut.
 */
import { FRIMURERLOGE_MENU } from "../src/lib/frimurerloge-package";
import { provisionIndustryPackage } from "../src/server/actions/industry-provision.actions";
import { ensureTenantHandbook } from "../src/server/actions/hms-handbok.actions";
import { prisma, seedFasit } from "./seed-frimurerloge";
import bcrypt from "bcryptjs";

const SLUG = "loge-fasit";
const EMAILS = {
  om: "om@loge-fasit.hmsnova.no",
  hms: "hms@loge-fasit.hmsnova.no",
  vaktmester: "vaktmester@loge-fasit.hmsnova.no",
  kokk: "kokk@loge-fasit.hmsnova.no",
} as const;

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

function databaseHost(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL mangler");
  return new URL(raw).hostname;
}

async function assertEmailsAreFree() {
  const users = await prisma.user.findMany({
    where: { email: { in: Object.values(EMAILS) } },
    select: { email: true, tenants: { select: { tenant: { select: { slug: true } } } } },
  });
  for (const user of users) {
    const other = user.tenants.filter((membership) => membership.tenant.slug !== SLUG);
    if (other.length > 0) {
      throw new Error(user.email + " brukes allerede av en annen bedrift. Avbryter.");
    }
  }
}

async function upsertUser(email: string, name: string, password: string) {
  return prisma.user.upsert({
    where: { email },
    update: { name, password, preferredLocale: "nb", emailVerified: new Date() },
    create: { email, name, password, preferredLocale: "nb", emailVerified: new Date() },
  });
}

async function main() {
  if (process.env.SEED_FRIMURERLOGE_FASIT !== "1") {
    throw new Error("Sett SEED_FRIMURERLOGE_FASIT=1. Skriptet skriver til databasen i DATABASE_URL.");
  }
  const plainPassword = process.env.FRIMURERLOGE_FASIT_PASSWORD ?? "";
  if (plainPassword.length < 12) {
    throw new Error("Sett FRIMURERLOGE_FASIT_PASSWORD med minst 12 tegn.");
  }

  const host = databaseHost();
  console.log("Databasevert: " + host);
  console.log("Skriver bare til slug: " + SLUG);

  await assertEmailsAreFree();

  const existing = await prisma.tenant.findUnique({ where: { slug: SLUG } });
  if (existing && process.env.FRIMURERLOGE_FASIT_RESET !== "1") {
    throw new Error("Fasitlogen finnes allerede. Kjør på nytt med FRIMURERLOGE_FASIT_RESET=1 for å bygge den om.");
  }
  if (existing) {
    if (existing.slug !== SLUG) throw new Error("Feil bedrift. Avbryter.");
    await prisma.tenant.delete({ where: { id: existing.id } });
  }

  const password = await bcrypt.hash(plainPassword, 10);
  const tenant = await prisma.tenant.create({
    data: {
      name: "Fasitloge",
      slug: SLUG,
      status: "ACTIVE",
      contactPerson: "Erik Holm",
      contactEmail: EMAILS.om,
      address: "Logeveien 1",
      city: "Oslo",
      postalCode: "0150",
      industry: "frimurerloge",
      employeeCount: 6,
      notes: "Visningsloge for 4. januar. Fasit for hvordan en loge driver HMS. Ikke en ekte loge.",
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
      hmsContactEmail: EMAILS.hms,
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

  const om = await upsertUser(EMAILS.om, "Erik Holm", password);
  const hms = await upsertUser(EMAILS.hms, "Nina Solberg", password);
  const vaktmester = await upsertUser(EMAILS.vaktmester, "Ole Vik", password);
  const kokk = await upsertUser(EMAILS.kokk, "Jonas Berg", password);

  await prisma.userTenant.createMany({
    data: [
      { userId: om.id, tenantId: tenant.id, role: "ADMIN", position: "Ordførende Mester" },
      { userId: hms.id, tenantId: tenant.id, role: "HMS", position: "HMS-ansvarlig" },
      { userId: vaktmester.id, tenantId: tenant.id, role: "ANSATT", position: "Vaktmester" },
      { userId: kokk.id, tenantId: tenant.id, role: "ANSATT", position: "Kokk" },
    ],
  });
  await prisma.user.updateMany({
    where: { id: { in: [om.id, hms.id, vaktmester.id, kokk.id] } },
    data: { lastTenantId: tenant.id },
  });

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
    await prisma.orgChartNode.update({ where: { id: node.id }, data: { name } });
  }

  console.log("Fasitloge er klar.");
  console.log("Logg inn som " + EMAILS.om);
  console.log("HMS: " + EMAILS.hms);
  console.log("Passordet er det du satte i FRIMURERLOGE_FASIT_PASSWORD.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
