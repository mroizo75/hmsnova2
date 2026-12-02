import { prisma } from "@/lib/db";
import { encryptField } from "@/lib/field-encryption";
import { getAccountingProvider } from "../factory";
import { ensureDefaultKmProducts, ensureDefaultTimesheetActivities, pullAccountingMaster } from "../sync";
import { FikenAccountingAdapter } from "./adapter";
import { exchangeFikenAuthorizationCode, pickFikenCompany, type FikenCompany } from "./oauth";
import { fikenApiBase } from "./env";
import { randomBytes } from "crypto";

export async function connectFikenTenant(input: {
  tenantId: string;
  userId: string;
  code: string;
  fetchImpl?: typeof fetch;
}): Promise<{ companyName?: string; companySlug: string }> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const tokens = await exchangeFikenAuthorizationCode(input.code, fetchImpl);
  const companies = await fikenGet<FikenCompany[]>(tokens.accessToken, "/companies", fetchImpl);
  const tenant = await prisma.tenant.findUnique({
    where: { id: input.tenantId },
    select: { orgNumber: true },
  });
  const company = pickFikenCompany(companies, tenant?.orgNumber);
  const slug = company.slug;
  if (!slug) {
    throw new Error("Fiken ga ikke tilgang til noe foretak");
  }

  const other = await prisma.tenant.findFirst({
    where: { fikenCompanySlug: slug, NOT: { id: input.tenantId } },
    select: { id: true },
  });
  if (other) {
    throw new Error("Dette Fiken-foretaket er allerede koblet til en annen virksomhet i HMS Nova");
  }

  await prisma.tenant.update({
    where: { id: input.tenantId },
    data: {
      accountingProvider: "FIKEN",
      fikenCompanySlug: slug,
      fikenRefreshToken: encryptField(tokens.refreshToken),
      tripletexEmployeeToken: null,
      tripletexCompanyId: null,
      timeRegistrationEnabled: true,
    },
  });

  const provider = await getAccountingProvider(input.tenantId);
  if (!(provider instanceof FikenAccountingAdapter)) {
    throw new Error("Fiken ble ikke lagret");
  }
  await provider.ensureTimeActivities().catch(() => undefined);

  await pullAccountingMaster(input.tenantId);
  const fikenEmployees = await provider.listEmployees().catch(() => []);
  const memberships = await prisma.userTenant.findMany({
    where: { tenantId: input.tenantId },
    include: { user: { select: { email: true } } },
  });
  for (const membership of memberships) {
    const match = fikenEmployees.find(
      (employee) =>
        employee.email &&
        membership.user.email &&
        employee.email.toLowerCase() === membership.user.email.toLowerCase()
    );
    if (match) {
      await prisma.userTenant.update({
        where: { id: membership.id },
        data: { externalEmployeeId: match.externalId },
      });
    }
  }

  const who = await provider.testConnection().catch(() => null);
  if (who?.employeeId) {
    await prisma.userTenant.updateMany({
      where: { tenantId: input.tenantId, userId: input.userId, externalEmployeeId: null },
      data: { externalEmployeeId: who.employeeId },
    });
  }

  await ensureDefaultTimesheetActivities(input.tenantId, provider);
  await ensureDefaultKmProducts(input.tenantId);

  return { companyName: company.name, companySlug: slug };
}

export function newFikenOauthNonce(): string {
  return randomBytes(16).toString("hex");
}

async function fikenGet<T>(accessToken: string, path: string, fetchImpl: typeof fetch): Promise<T> {
  const response = await fetchImpl(`${fikenApiBase()}${path}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error("Kunne ikke hente foretak fra Fiken");
  }
  return JSON.parse(text) as T;
}
