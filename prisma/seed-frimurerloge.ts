/**
 * Lokal demologe for å se Ordenens kvalitet-, HMS- og personalbok.
 *
 * Kjør: npm run db:seed:loge
 * Passord for alle brukere: LogeDemo2026
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { FRIMURERLOGE_MENU } from "../src/lib/frimurerloge-package";
import { provisionIndustryPackage } from "../src/server/actions/industry-provision.actions";
import { ensureTenantHandbook } from "../src/server/actions/hms-handbok.actions";

const prisma = new PrismaClient();

const SLUG = "loge-demo";
const PASSWORD = "LogeDemo2026";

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
  const password = await bcrypt.hash(PASSWORD, 10);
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

  console.log("Demologe Nova er klar.");
  console.log("Adresse: http://localhost:3000/login");
  console.log("Passord for alle: " + PASSWORD);
  console.log("Ordførende Mester: om@loge-demo.hmsnova.no");
  console.log("HMS-ansvarlig: hms@loge-demo.hmsnova.no");
  console.log("Vaktmester: vaktmester@loge-demo.hmsnova.no");
  console.log("Kokk: kokk@loge-demo.hmsnova.no");
  console.log("Håndbokkapitler: " + handbook);
  console.log("Risikopunkter: " + risks);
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

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
