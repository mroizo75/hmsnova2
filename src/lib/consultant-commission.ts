/**
 * Provisjon tas av grunnprisen på 300 kr/mnd.
 * AI-tillegget inngår ikke, og telles derfor ikke her.
 * Gratis konsernskall (pris 0) er ikke en betalende kunde.
 */

export const DEFAULT_COMMISSION_ORE = 10_000;

export type CommissionLinkStatus = "ACTIVE" | "SUSPENDED" | "REMOVED";
export type CommissionSubscriptionStatus = "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELLED";

export interface CommissionTenant {
  linkStatus: CommissionLinkStatus;
  subscriptionStatus: CommissionSubscriptionStatus | null;
  /** Måneds- eller årspris på abonnementet. 0 er konsernskallet, ikke en fakturert kunde. */
  subscriptionPrice: number | null;
}

export function isBillableConsultantTenant(tenant: CommissionTenant): boolean {
  return (
    tenant.linkStatus === "ACTIVE" &&
    tenant.subscriptionStatus === "ACTIVE" &&
    typeof tenant.subscriptionPrice === "number" &&
    tenant.subscriptionPrice > 0
  );
}

export function consultantCommission(input: {
  commissionOrePerTenantMonth: number;
  tenants: CommissionTenant[];
}): { billableCount: number; totalOre: number } {
  const rate = Math.max(0, Math.round(input.commissionOrePerTenantMonth));
  const billableCount = input.tenants.filter(isBillableConsultantTenant).length;
  return { billableCount, totalOre: billableCount * rate };
}

export function formatCommissionKr(ore: number): string {
  const kroner = ore / 100;
  return `${kroner.toLocaleString("nb-NO", { minimumFractionDigits: kroner % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })} kr`;
}
