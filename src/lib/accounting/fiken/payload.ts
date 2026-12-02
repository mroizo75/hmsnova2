import type { CreateAccountingProjectInput, UpsertTimeEntryInput } from "../types";

export function fikenId(value: string): number {
  if (!/^\d+$/.test(value)) {
    throw new Error("Ugyldig Fiken-id");
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id)) {
    throw new Error("Ugyldig Fiken-id");
  }
  return id;
}

export function kronerToOre(amount: number | null | undefined): number | undefined {
  if (amount == null || !Number.isFinite(amount)) return undefined;
  return Math.round(amount * 100);
}

export function oreToKroner(amount: number | null | undefined): number | null {
  if (amount == null || !Number.isFinite(amount)) return null;
  return amount / 100;
}

/** Fiken krever prosjektnummer. Eksisterende prosjektkode brukes når den finnes. */
export function fikenProjectNumber(code: string | null | undefined, startDate: string): string {
  const trimmed = code?.trim();
  if (trimmed) return trimmed.slice(0, 40);
  const day = startDate.replace(/-/g, "").slice(0, 8) || "00000000";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `HN-${day}-${suffix}`;
}

export function buildFikenTimeEntryBody(input: UpsertTimeEntryInput): {
  date: string;
  hours: number;
  description?: string;
  activityId: number;
  projectId: number;
  timeUserId: number;
} {
  const description = input.comment?.trim();
  return {
    date: input.date,
    hours: Math.round(input.hours * 100) / 100,
    ...(description ? { description: description.slice(0, 500) } : {}),
    activityId: fikenId(input.activityExternalId),
    projectId: fikenId(input.projectExternalId),
    timeUserId: fikenId(input.employeeExternalId),
  };
}

export function buildFikenProjectBody(input: CreateAccountingProjectInput): {
  name: string;
  number: string;
  description?: string;
  startDate: string;
  contactId?: number;
  completed: boolean;
} {
  const description = input.description?.trim();
  return {
    name: input.name,
    number: fikenProjectNumber(input.number, input.startDate),
    ...(description ? { description } : {}),
    startDate: input.startDate,
    ...(input.customerExternalId ? { contactId: fikenId(input.customerExternalId) } : {}),
    completed: false,
  };
}

export function idFromLocation(location: string | null): string {
  if (!location) {
    throw new Error("Fiken returnerte ikke id");
  }
  const id = location.split("?")[0]?.split("/").filter(Boolean).pop() ?? "";
  if (!/^\d+$/.test(id)) {
    throw new Error("Fiken returnerte ikke id");
  }
  return id;
}
