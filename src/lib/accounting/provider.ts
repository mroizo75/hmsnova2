import type {
  AccountingActivityDto,
  AccountingContactDto,
  AccountingProductGroupDto,
  AccountingProductGroupMemberDto,
  CreateMileageAllowanceInput,
  AccountingCustomerDto,
  AccountingEmployeeDto,
  AccountingProductDto,
  AccountingDepartmentDto,
  AccountingEmployeePayDto,
  AccountingSalaryTypeDto,
  AccountingProjectDto,
  CreateAccountingContactInput,
  CreateAccountingCustomerInput,
  CreateAccountingProjectInput,
  CreateUnsentInvoiceInput,
  UpdateAccountingProjectInput,
  UpsertOrderLineInput,
  UpsertTimeEntryInput,
  WhoAmIResult,
} from "./types";

export interface AccountingProvider {
  testConnection(): Promise<WhoAmIResult>;
  listCustomers(): Promise<AccountingCustomerDto[]>;
  getCustomer(externalId: string): Promise<AccountingCustomerDto | null>;
  createCustomer(input: CreateAccountingCustomerInput): Promise<AccountingCustomerDto>;
  listContacts(customerExternalId?: string): Promise<AccountingContactDto[]>;
  createContact(input: CreateAccountingContactInput): Promise<AccountingContactDto>;
  listProducts(): Promise<AccountingProductDto[]>;
  getProduct(externalId: string): Promise<AccountingProductDto | null>;
  listProductGroups(): Promise<AccountingProductGroupDto[]>;
  listProductGroupMembers(): Promise<AccountingProductGroupMemberDto[]>;
  getProductImage(externalId: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
  listActivities(): Promise<AccountingActivityDto[]>;
  listSalaryTypes(): Promise<AccountingSalaryTypeDto[]>;
  listDepartments(): Promise<AccountingDepartmentDto[]>;
  listEmployeePay(): Promise<AccountingEmployeePayDto[]>;
  listEmployees(): Promise<AccountingEmployeeDto[]>;
  listProjects(): Promise<AccountingProjectDto[]>;
  /** Id-er for avsluttede prosjekter. Brukes til å ta dem ut av timelisten, uten å laste hele prosjektet. */
  listClosedProjectIds(): Promise<string[]>;
  getProject(externalId: string): Promise<AccountingProjectDto | null>;
  createProject(input: CreateAccountingProjectInput): Promise<{ externalId: string; number?: string }>;
  updateProject(externalId: string, input: UpdateAccountingProjectInput): Promise<void>;
  upsertTimeEntry(input: UpsertTimeEntryInput): Promise<{ externalId: string }>;
  deleteTimeEntry(externalId: string): Promise<void>;
  upsertOrderLine(input: UpsertOrderLineInput): Promise<{ orderExternalId: string; lineExternalId: string }>;
  copyProjectPricing(sourceExternalId: string, targetExternalId: string): Promise<void>;
  createMileageAllowance(input: CreateMileageAllowanceInput): Promise<{ externalId: string; rateTypeExternalId: string }>;
  listMileageRateTypes(): Promise<Array<{ externalId: string; name: string }>>;
  createUnsentInvoice(input: CreateUnsentInvoiceInput): Promise<{
    invoiceId: string;
    number: string | null;
    amountExclVat?: number;
  }>;
  subscribeWebhooks(targetUrl: string, authHeaderValue: string): Promise<void>;
}

export class AccountingProviderNotImplementedError extends Error {
  constructor(provider: string) {
    super(`${provider}-adapteren er ikke implementert ennå`);
    this.name = "AccountingProviderNotImplementedError";
  }
}

/** Leverandøren har ikke denne funksjonen. Kalleren kan fortsette uten den. */
export class AccountingCapabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccountingCapabilityError";
  }
}
