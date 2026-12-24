"use server";

import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { measureListSourceWhere } from "@/features/measures/lib/measure-source";

export async function fetchMeasures(source?: string) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { tenants: true },
  });

  if (!user || user.tenants.length === 0) {
    return null;
  }

  const selectedMembership = user.tenants.find(
    (membership) => membership.tenantId === session.user.tenantId,
  );
  if (!selectedMembership) {
    return null;
  }

  const tenantId = selectedMembership.tenantId;

  const measures = await prisma.measure.findMany({
    where: {
      tenantId,
      ...measureListSourceWhere(source),
    },
    include: {
      risk: { select: { id: true, title: true } },
      incident: { select: { id: true, title: true, avviksnummer: true } },
      audit: { select: { id: true, title: true } },
      goal: { select: { id: true, title: true } },
      inspectionFindings: {
        select: {
          id: true,
          title: true,
          inspection: { select: { id: true, title: true } },
        },
      },
      decisionMeasures: {
        select: {
          id: true,
          title: true,
          meeting: { select: { id: true, title: true } },
        },
      },
      fireDrill: { select: { id: true, title: true } },
      moc: { select: { id: true, number: true, title: true } },
      sja: { select: { id: true, title: true, sjaNummer: true } },
      environmentalAspect: { select: { id: true, title: true } },
    },
    orderBy: [
      { status: "asc" },
      { dueAt: "asc" },
    ],
  });

  const tenantUsers = await prisma.user.findMany({
    where: {
      tenants: {
        some: { tenantId },
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
  });

  const now = new Date();
  const stats = {
    total: measures.length,
    pending: measures.filter((m: any) => m.status === "PENDING").length,
    inProgress: measures.filter((m: any) => m.status === "IN_PROGRESS").length,
    done: measures.filter((m: any) => m.status === "DONE").length,
    overdue: measures.filter((m: any) => m.status !== "DONE" && new Date(m.dueAt) < now).length,
  };

  return JSON.parse(JSON.stringify({
    measures,
    tenantUsers,
    tenantId,
    stats,
  }));
}
