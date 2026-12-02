import { AccountingCapabilityError, type AccountingProvider } from "../provider";
import type {
  AccountingActivityDto,
  AccountingContactDto,
  AccountingCustomerDto,
  AccountingDepartmentDto,
  AccountingEmployeeDto,
  AccountingEmployeePayDto,
  AccountingProductDto,
  AccountingProductGroupDto,
  AccountingProductGroupMemberDto,
  AccountingProjectDto,
  AccountingSalaryTypeDto,
  CreateAccountingContactInput,
  CreateAccountingCustomerInput,
  CreateAccountingProjectInput,
  CreateMileageAllowanceInput,
  CreateUnsentInvoiceInput,
  UpdateAccountingProjectInput,
  UpsertOrderLineInput,
  UpsertTimeEntryInput,
  WhoAmIResult,
} from "../types";
import { mergedTimesheetHours, timesheetKeysMatch } from "../timesheet";
import { FikenClient } from "./client";
import {
  buildFikenProjectBody,
  buildFikenTimeEntryBody,
  fikenId,
  kronerToOre,
  oreToKroner,
} from "./payload";

type FikenUser = { name?: string; email?: string };
type FikenCompany = { name?: string; slug?: string; organizationNumber?: string };
type FikenContact = {
  contactId?: number;
  name?: string;
  organizationNumber?: string;
  customerNumber?: number;
  email?: string;
  phoneNumber?: string;
  customer?: boolean;
  inactive?: boolean;
  contactPerson?: Array<{
    contactPersonId?: number;
    name?: string;
    email?: string;
    phoneNumber?: string;
  }>;
};
type FikenProduct = {
  productId?: number;
  name?: string;
  productNumber?: string;
  unitPrice?: number;
  active?: boolean;
  stock?: number | null;
};
type FikenActivity = { activityId?: number; name?: string; archived?: boolean };
type FikenTimeUser = { timeUserId?: number; name?: string; email?: string };
type FikenProject = {
  projectId?: number;
  number?: string;
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  completed?: boolean;
  contact?: { contactId?: number; name?: string };
};
type FikenTimeEntry = {
  timeEntryId?: number;
  date?: string;
  hours?: number;
  description?: string;
  activity?: { activityId?: number };
  project?: { projectId?: number };
  timeUser?: { timeUserId?: number };
};

function idOf(value: number | undefined): string {
  return value == null ? "" : String(value);
}

function splitName(name: string | undefined): { firstName: string | null; lastName: string | null } {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: null, lastName: null };
  if (parts.length === 1) return { firstName: parts[0], lastName: null };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function mapProject(project: FikenProject): AccountingProjectDto | null {
  const externalId = idOf(project.projectId);
  const name = (project.name ?? "").trim();
  if (!externalId || !name) return null;
  return {
    externalId,
    name,
    number: project.number ?? null,
    description: project.description ?? null,
    startDate: project.startDate ?? null,
    endDate: project.endDate ?? null,
    isClosed: Boolean(project.completed),
    isReadyForInvoicing: false,
    isOffer: false,
    customerExternalId: project.contact?.contactId != null ? idOf(project.contact.contactId) : null,
    customerName: project.contact?.name ?? null,
  };
}

/**
 * Kundens Fiken for timer, prosjekt og usendt fakturautkast.
 * Beløp i API-et er øre. Ett kall om gangen ligger i klienten.
 */
export class FikenAccountingAdapter implements AccountingProvider {
  constructor(private readonly client: FikenClient) {}

  private companyPath(path: string): string {
    return `/companies/${this.client.companySlug}${path}`;
  }

  async testConnection(): Promise<WhoAmIResult> {
    const [user, companies] = await Promise.all([
      this.client.get<FikenUser>("/user"),
      this.client.get<FikenCompany[]>("/companies"),
    ]);
    const company = companies.find((row) => row.slug === this.client.companySlug) ?? companies[0];
    if (!company?.slug) {
      throw new Error("Fant ikke Fiken-foretak");
    }
    let employeeId: string | undefined;
    if (user.email) {
      const employees = await this.listEmployees();
      employeeId = employees.find((row) => row.email?.toLowerCase() === user.email?.toLowerCase())?.externalId;
    }
    return { companyId: company.slug, companyName: company.name, employeeId };
  }

  async listCustomers(): Promise<AccountingCustomerDto[]> {
    const contacts = await this.client.listAll<FikenContact>(this.companyPath("/contacts"));
    return contacts
      .filter((contact) => contact.customer && contact.contactId != null && contact.name)
      .map((contact) => ({
        externalId: idOf(contact.contactId),
        name: contact.name ?? "",
        organizationNumber: contact.organizationNumber ?? null,
        customerNumber: contact.customerNumber != null ? String(contact.customerNumber) : null,
        email: contact.email ?? null,
        phone: contact.phoneNumber ?? null,
        isInactive: Boolean(contact.inactive),
      }));
  }

  async getCustomer(externalId: string): Promise<AccountingCustomerDto | null> {
    const customers = await this.listCustomers();
    return customers.find((row) => row.externalId === externalId) ?? null;
  }

  async createCustomer(input: CreateAccountingCustomerInput): Promise<AccountingCustomerDto> {
    const id = await this.client.create(this.companyPath("/contacts"), {
      name: input.name,
      organizationNumber: input.organizationNumber ?? undefined,
      email: input.email ?? undefined,
      phoneNumber: input.phone ?? undefined,
      customer: true,
      ...(input.postalAddress
        ? {
            address: {
              streetAddress: input.postalAddress.addressLine1,
              postCode: input.postalAddress.postalCode,
              city: input.postalAddress.city,
              country: "Norway",
            },
          }
        : {}),
    });
    return {
      externalId: id,
      name: input.name,
      organizationNumber: input.organizationNumber ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      isInactive: false,
    };
  }

  async listContacts(customerExternalId?: string): Promise<AccountingContactDto[]> {
    const contacts = await this.client.listAll<FikenContact>(this.companyPath("/contacts"));
    const rows: AccountingContactDto[] = [];
    for (const contact of contacts) {
      if (contact.contactId == null) continue;
      const customerId = idOf(contact.contactId);
      if (customerExternalId && customerId !== customerExternalId) continue;
      for (const person of contact.contactPerson ?? []) {
        if (person.contactPersonId == null) continue;
        const name = splitName(person.name);
        rows.push({
          externalId: idOf(person.contactPersonId),
          customerExternalId: customerId,
          firstName: name.firstName,
          lastName: name.lastName,
          email: person.email ?? null,
          phone: person.phoneNumber ?? null,
          isInactive: Boolean(contact.inactive),
        });
      }
    }
    return rows;
  }

  async createContact(input: CreateAccountingContactInput): Promise<AccountingContactDto> {
    const email = input.email?.trim();
    if (!email) {
      throw new Error("Kontaktperson i Fiken krever e-post");
    }
    const name = [input.firstName, input.lastName].filter(Boolean).join(" ").trim();
    const id = await this.client.create(
      this.companyPath(`/contacts/${fikenId(input.customerExternalId)}/contactPerson`),
      { name, email, phoneNumber: input.phone ?? undefined }
    );
    return {
      externalId: id,
      customerExternalId: input.customerExternalId,
      firstName: input.firstName,
      lastName: input.lastName ?? null,
      email,
      phone: input.phone ?? null,
      isInactive: false,
    };
  }

  async listProducts(): Promise<AccountingProductDto[]> {
    const products = await this.client.listAll<FikenProduct>(this.companyPath("/products"));
    return products
      .filter((product) => product.productId != null && product.name)
      .map((product) => ({
        externalId: idOf(product.productId),
        name: product.name ?? "",
        number: product.productNumber ?? null,
        priceExclVat: oreToKroner(product.unitPrice),
        isStockItem: product.stock != null,
        isInactive: product.active === false,
      }));
  }

  async getProduct(externalId: string): Promise<AccountingProductDto | null> {
    const products = await this.listProducts();
    return products.find((row) => row.externalId === externalId) ?? null;
  }

  async listProductGroups(): Promise<AccountingProductGroupDto[]> {
    return [];
  }

  async listProductGroupMembers(): Promise<AccountingProductGroupMemberDto[]> {
    return [];
  }

  async getProductImage(): Promise<{ bytes: Uint8Array; contentType: string } | null> {
    return null;
  }

  async listActivities(): Promise<AccountingActivityDto[]> {
    const activities = await this.client.listAll<FikenActivity>(this.companyPath("/activities"));
    return activities
      .filter((activity) => activity.activityId != null && activity.name && !activity.archived)
      .map((activity) => ({
        externalId: idOf(activity.activityId),
        name: activity.name ?? "",
      }));
  }

  /** Oppretter ordinær tid og overtid bare når foretaket ikke har aktiviteter. */
  async ensureTimeActivities(): Promise<void> {
    const existing = await this.listActivities();
    if (existing.length > 0) return;
    for (const name of ["Ordinær tid", "Overtid 50 %", "Overtid 100 %"]) {
      await this.client.create(this.companyPath("/activities"), { name, billable: true });
    }
  }

  async listSalaryTypes(): Promise<AccountingSalaryTypeDto[]> {
    return [];
  }

  async listDepartments(): Promise<AccountingDepartmentDto[]> {
    return [];
  }

  async listEmployeePay(): Promise<AccountingEmployeePayDto[]> {
    return [];
  }

  async listEmployees(): Promise<AccountingEmployeeDto[]> {
    const users = await this.client.listAll<FikenTimeUser>(this.companyPath("/timeUsers"));
    return users
      .filter((user) => user.timeUserId != null)
      .map((user) => {
        const name = splitName(user.name);
        return {
          externalId: idOf(user.timeUserId),
          firstName: name.firstName,
          lastName: name.lastName,
          email: user.email ?? null,
        };
      });
  }

  async listProjects(): Promise<AccountingProjectDto[]> {
    const projects = await this.client.listAll<FikenProject>(this.companyPath("/projects"));
    return projects.map(mapProject).filter((row): row is AccountingProjectDto => row != null);
  }

  async listClosedProjectIds(): Promise<string[]> {
    const projects = await this.client.listAll<FikenProject>(this.companyPath("/projects?completed=true"));
    return projects.filter((project) => project.completed && project.projectId != null).map((project) => idOf(project.projectId));
  }

  async getProject(externalId: string): Promise<AccountingProjectDto | null> {
    const project = await this.client.get<FikenProject>(this.companyPath(`/projects/${fikenId(externalId)}`));
    return mapProject(project);
  }

  async createProject(input: CreateAccountingProjectInput): Promise<{ externalId: string; number?: string }> {
    const body = buildFikenProjectBody(input);
    const externalId = await this.client.create(this.companyPath("/projects"), body);
    return { externalId, number: body.number };
  }

  async updateProject(externalId: string, input: UpdateAccountingProjectInput): Promise<void> {
    await this.client.patch(this.companyPath(`/projects/${fikenId(externalId)}`), {
      ...(input.name ? { name: input.name } : {}),
      ...(input.description != null ? { description: input.description } : {}),
      ...(input.startDate ? { startDate: input.startDate } : {}),
      ...(input.endDate ? { endDate: input.endDate } : {}),
      ...(input.customerExternalId ? { contactId: fikenId(input.customerExternalId) } : {}),
      ...(input.isClosed != null ? { completed: input.isClosed } : {}),
    });
  }

  async upsertTimeEntry(input: UpsertTimeEntryInput): Promise<{ externalId: string }> {
    const body = buildFikenTimeEntryBody(input);
    if (input.existingExternalId) {
      await this.client.patch(this.companyPath(`/timeEntries/${fikenId(input.existingExternalId)}`), {
        date: body.date,
        hours: body.hours,
        description: body.description,
        activityId: body.activityId,
        projectId: body.projectId,
      });
      return { externalId: input.existingExternalId };
    }

    const existing = await this.client.get<FikenTimeEntry[]>(
      this.companyPath(
        `/timeEntries?date=${input.date}&projectId=${body.projectId}&activityId=${body.activityId}&timeUserId=${body.timeUserId}&page=0&pageSize=100`
      )
    );
    const match = (existing ?? []).find((row) =>
      timesheetKeysMatch(
        {
          employeeId: idOf(row.timeUser?.timeUserId),
          date: row.date ?? input.date,
          activityId: idOf(row.activity?.activityId),
          projectId: idOf(row.project?.projectId),
        },
        {
          employeeId: input.employeeExternalId,
          date: input.date,
          activityId: input.activityExternalId,
          projectId: input.projectExternalId,
        }
      )
    );
    if (match?.timeEntryId != null) {
      const hours = mergedTimesheetHours(match.hours ?? 0, input.hours);
      await this.client.patch(this.companyPath(`/timeEntries/${match.timeEntryId}`), {
        hours,
        description: body.description ?? match.description,
      });
      return { externalId: idOf(match.timeEntryId) };
    }

    const externalId = await this.client.create(this.companyPath("/timeEntries"), body);
    return { externalId };
  }

  async deleteTimeEntry(externalId: string): Promise<void> {
    await this.client.remove(this.companyPath(`/timeEntries/${fikenId(externalId)}`));
  }

  async upsertOrderLine(input: UpsertOrderLineInput): Promise<{ orderExternalId: string; lineExternalId: string }> {
    const draft = this.draftBody(input.customerExternalId, input.projectExternalId, input.orderDate, [
      {
        productId: fikenId(input.productExternalId),
        description: input.description?.slice(0, 200),
        quantity: input.count,
        unitPrice: kronerToOre(input.unitPriceExclVat),
      },
    ]);
    if (input.existingExternalId) {
      await this.client.put(this.companyPath(`/invoices/drafts/${fikenId(input.existingExternalId)}`), draft);
      return { orderExternalId: input.existingExternalId, lineExternalId: input.existingExternalId };
    }
    const id = await this.client.create(this.companyPath("/invoices/drafts"), draft);
    return { orderExternalId: id, lineExternalId: id };
  }

  async copyProjectPricing(): Promise<void> {
    return;
  }

  async createMileageAllowance(_input: CreateMileageAllowanceInput): Promise<{ externalId: string; rateTypeExternalId: string }> {
    throw new AccountingCapabilityError(
      "Fiken har ikke kjøregodtgjørelse i API-et. Kilometer føres som varelinje på fakturautkast."
    );
  }

  async listMileageRateTypes(): Promise<Array<{ externalId: string; name: string }>> {
    return [];
  }

  async createUnsentInvoice(input: CreateUnsentInvoiceInput): Promise<{
    invoiceId: string;
    number: string | null;
    amountExclVat?: number;
  }> {
    const lines = input.lines.map((line) => ({
      productId: line.productExternalId ? fikenId(line.productExternalId) : undefined,
      description: line.description.slice(0, 200),
      quantity: line.count,
      unitPrice: kronerToOre(line.unitPriceExclVat),
    }));
    const invoiceId = await this.client.create(
      this.companyPath("/invoices/drafts"),
      this.draftBody(input.customerExternalId, input.projectExternalId, input.invoiceDate, lines)
    );
    const amountExclVat = input.lines.reduce((sum, line) => sum + line.count * (line.unitPriceExclVat ?? 0), 0);
    return { invoiceId, number: null, amountExclVat };
  }

  async subscribeWebhooks(): Promise<void> {
    return;
  }

  private draftBody(
    customerExternalId: string,
    projectExternalId: string,
    issueDate: string,
    lines: Array<{ productId?: number; description?: string; quantity: number; unitPrice?: number }>
  ) {
    return {
      type: "invoice",
      customerId: fikenId(customerExternalId),
      projectId: fikenId(projectExternalId),
      issueDate,
      daysUntilDueDate: 14,
      lines,
    };
  }
}
