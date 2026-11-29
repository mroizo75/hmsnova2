import { prisma } from "@/lib/db";
import {
  consultantCommission,
  isBillableConsultantTenant,
  type CommissionLinkStatus,
  type CommissionSubscriptionStatus,
  type CommissionTenant,
} from "@/lib/consultant-commission";

export interface SettlementLine {
  tenantId: string;
  name: string;
  orgNumber: string | null;
  billable: boolean;
}

export interface ConsultantSettlement {
  groupId: string;
  name: string;
  orgNumber: string | null;
  approved: boolean;
  commissionOrePerTenantMonth: number;
  billableCount: number;
  totalOre: number;
  lines: SettlementLine[];
}

function asLinkStatus(status: string): CommissionLinkStatus {
  if (status === "SUSPENDED" || status === "REMOVED") return status;
  return "ACTIVE";
}

function asSubscriptionStatus(status: string | undefined): CommissionSubscriptionStatus | null {
  if (status === "TRIAL" || status === "ACTIVE" || status === "PAST_DUE" || status === "CANCELLED") {
    return status;
  }
  return null;
}

export async function listConsultantSettlements(): Promise<ConsultantSettlement[]> {
  const groups = await prisma.corporateGroup.findMany({
    where: { kind: "CONSULTANT" },
    orderBy: { name: "asc" },
    include: {
      tenants: {
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
              orgNumber: true,
              subscription: { select: { status: true, price: true } },
            },
          },
        },
      },
    },
  });

  return groups.map((group) => toSettlement(group));
}

function toSettlement(group: {
  id: string;
  name: string;
  orgNumber: string | null;
  consultantApproved: boolean;
  commissionOrePerTenantMonth: number;
  tenants: Array<{
    status: string;
    tenant: {
      id: string;
      name: string;
      orgNumber: string | null;
      subscription: { status: string; price: number } | null;
    };
  }>;
}): ConsultantSettlement {
  const tenants: CommissionTenant[] = group.tenants.map((link) => ({
    linkStatus: asLinkStatus(link.status),
    subscriptionStatus: asSubscriptionStatus(link.tenant.subscription?.status),
    subscriptionPrice: link.tenant.subscription?.price ?? null,
  }));
  const commission = consultantCommission({
    commissionOrePerTenantMonth: group.commissionOrePerTenantMonth,
    tenants,
  });
  const lines: SettlementLine[] = group.tenants
    .map((link, index) => ({
      tenantId: link.tenant.id,
      name: link.tenant.name,
      orgNumber: link.tenant.orgNumber,
      billable: tenants[index] ? isBillableConsultantTenant(tenants[index]) : false,
    }))
    .filter((line) => line.billable)
    .sort((a, b) => a.name.localeCompare(b.name, "nb"));

  return {
    groupId: group.id,
    name: group.name,
    orgNumber: group.orgNumber,
    approved: group.consultantApproved,
    commissionOrePerTenantMonth: group.commissionOrePerTenantMonth,
    billableCount: commission.billableCount,
    totalOre: commission.totalOre,
    lines,
  };
}

export async function settlementForGroup(groupId: string): Promise<ConsultantSettlement | null> {
  const group = await prisma.corporateGroup.findFirst({
    where: { id: groupId, kind: "CONSULTANT" },
    include: {
      tenants: {
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
              orgNumber: true,
              subscription: { select: { status: true, price: true } },
            },
          },
        },
      },
    },
  });
  if (!group) return null;
  return toSettlement(group);
}
