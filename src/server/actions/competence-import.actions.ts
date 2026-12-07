"use server";

import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import { Role } from "@prisma/client";

import { prisma } from "@/lib/db";
import { getAuthContext } from "@/lib/server-authorization";
import { getSubscriptionLimits } from "@/lib/subscription";
import { triggerRealtimeEvent } from "@/lib/pusher-server";
import { normalizePersonName } from "@/lib/competence-directory";
import {
  IMPORTED_COMPETENCE_NOTE,
  competenceDirectoryEmail,
  parseCompetenceGrid,
  resolveImportPerson,
  type CompetenceParseResult,
  type ParsedPerson,
} from "@/features/training/lib/competence-import";
import { createdByForEmployerEntry } from "@/features/training/lib/training-approval";

const IMPORT_ROLES: Role[] = ["ADMIN", "HR", "HMS", "HMS_KOORDINATOR"];
const MAX_FILE_BYTES = 2 * 1024 * 1024;

export type CompetenceImportPreview =
  | {
      success: true;
      format: CompetenceParseResult["format"];
      people: Array<{ name: string; status: "new" | "existing"; qualifications: string[] }>;
      errors: string[];
    }
  | { success: false; error: string };

export type CompetenceImportResult =
  | {
      success: true;
      createdPeople: number;
      matchedPeople: number;
      createdQualifications: number;
      skippedQualifications: number;
      errors: string[];
    }
  | { success: false; error: string };

function formatDateCell(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function excelCellToString(cell: ExcelJS.CellValue): string {
  if (cell == null) return "";
  if (cell instanceof Date) return formatDateCell(cell);
  if (typeof cell === "string" || typeof cell === "number" || typeof cell === "boolean") {
    return String(cell).trim();
  }
  if (typeof cell === "object") {
    const value = cell as {
      text?: unknown;
      result?: unknown;
      richText?: Array<{ text?: string }>;
    };
    if (value.result instanceof Date) return formatDateCell(value.result);
    if (typeof value.text === "string") return value.text.trim();
    if (typeof value.result === "string" || typeof value.result === "number") {
      return String(value.result).trim();
    }
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text ?? "").join("").trim();
    }
  }
  return "";
}

async function readCompetenceGrid(file: File): Promise<{ grid: string[][] } | { error: string }> {
  const name = file.name.toLowerCase();
  if (!name.endsWith(".xlsx")) {
    return { error: "Bruk en Excel-fil (.xlsx)." };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { error: "Filen er større enn 2 MB." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0]);
  } catch {
    return { error: "Kunne ikke lese Excel-filen. Lagre den som .xlsx og prøv igjen." };
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) return { error: "Filen har ingen ark." };

  const grid: string[][] = [];
  for (let rowIndex = 1; rowIndex <= sheet.rowCount; rowIndex += 1) {
    const row = sheet.getRow(rowIndex);
    const cells: string[] = [];
    for (let column = 1; column <= sheet.columnCount; column += 1) {
      cells.push(excelCellToString(row.getCell(column).value));
    }
    grid.push(cells);
  }
  return { grid };
}

async function authorizeImport() {
  const auth = await getAuthContext();
  if (!auth) return { error: "Du må være innlogget." } as const;
  if (!IMPORT_ROLES.includes(auth.role)) {
    return { error: "Kun administrator, HR eller HMS kan importere kompetanse." } as const;
  }
  return { auth } as const;
}

async function loadMembers(tenantId: string) {
  return prisma.userTenant.findMany({
    where: { tenantId },
    select: {
      userId: true,
      displayName: true,
      user: { select: { name: true, email: true } },
    },
  });
}

function dateOrNull(value: string | null): Date | null {
  if (!value) return null;
  return new Date(`${value}T12:00:00.000Z`);
}

export async function previewCompetenceImport(formData: FormData): Promise<CompetenceImportPreview> {
  try {
    const authorized = await authorizeImport();
    if ("error" in authorized) return { success: false, error: authorized.error };

    const file = formData.get("file");
    if (!(file instanceof File)) return { success: false, error: "Ingen fil valgt." };

    const read = await readCompetenceGrid(file);
    if ("error" in read) return { success: false, error: read.error };

    const parsed = parseCompetenceGrid(read.grid);
    if (parsed.people.length === 0) {
      return { success: false, error: parsed.errors[0] ?? "Fant ingen kvalifikasjoner i filen." };
    }

    const members = await loadMembers(authorized.auth.tenantId);
    const directory = members.map((member) => ({
      userId: member.userId,
      name: member.user.name,
      email: member.user.email,
      displayName: member.displayName,
    }));

    const people: Array<{ name: string; status: "new" | "existing"; qualifications: string[] }> = [];
    const errors = [...parsed.errors];
    for (const person of parsed.people) {
      const resolved = resolveImportPerson(person, directory);
      if (resolved.error) {
        errors.push(resolved.error);
        continue;
      }
      people.push({
        name: person.name,
        status: resolved.userId ? "existing" : "new",
        qualifications: person.qualifications.map((item) => item.title),
      });
    }

    if (people.length === 0) {
      return { success: false, error: errors[0] ?? "Ingen personer kunne leses inn." };
    }

    return { success: true, format: parsed.format, people, errors };
  } catch {
    return { success: false, error: "Kunne ikke lese filen." };
  }
}

async function createDirectoryUser(
  tenantId: string,
  person: ParsedPerson,
): Promise<{ id: string } | { error: string }> {
  const email = competenceDirectoryEmail(tenantId, person.name);
  const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (taken) {
    const membership = await prisma.userTenant.findUnique({
      where: { userId_tenantId: { userId: taken.id, tenantId } },
      select: { userId: true },
    });
    if (membership) return { id: taken.id };
    return { error: `${person.name} kunne ikke opprettes fordi adressen er i bruk.` };
  }

  const created = await prisma.user.create({
    data: {
      email,
      name: person.name,
      notifyByEmail: false,
      tenants: {
        create: {
          tenantId,
          role: "ANSATT",
          displayName: person.name,
          invitationSentAt: null,
          notifyByEmail: false,
          notificationsMuted: true,
        },
      },
    },
    select: { id: true },
  });
  return created;
}

export async function importCompetenceFromFile(formData: FormData): Promise<CompetenceImportResult> {
  try {
    const authorized = await authorizeImport();
    if ("error" in authorized) return { success: false, error: authorized.error };
    const { auth } = authorized;

    const file = formData.get("file");
    if (!(file instanceof File)) return { success: false, error: "Ingen fil valgt." };

    const read = await readCompetenceGrid(file);
    if ("error" in read) return { success: false, error: read.error };

    const parsed = parseCompetenceGrid(read.grid);
    if (parsed.people.length === 0) {
      return { success: false, error: parsed.errors[0] ?? "Fant ingen kvalifikasjoner i filen." };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: auth.tenantId },
      select: { pricingTier: true },
    });
    if (!tenant) return { success: false, error: "Bedrift ikke funnet." };

    const members = await loadMembers(auth.tenantId);
    const directory = members.map((member) => ({
      userId: member.userId,
      name: member.user.name,
      email: member.user.email,
      displayName: member.displayName,
    }));

    const newPeople = parsed.people.filter((person) => {
      const resolved = resolveImportPerson(person, directory);
      return resolved.userId === null && resolved.error === null;
    });
    const limits = getSubscriptionLimits(tenant.pricingTier);
    if (members.length + newPeople.length > limits.maxUsers && limits.maxUsers !== 999) {
      return {
        success: false,
        error: `Importen vil overskride brukergrensen (${limits.maxUsers}). Du har ${members.length} ansatte.`,
      };
    }

    let createdPeople = 0;
    let matchedPeople = 0;
    let createdQualifications = 0;
    let skippedQualifications = 0;
    const errors = [...parsed.errors];

    for (const person of parsed.people) {
      try {
        const resolved = resolveImportPerson(person, directory);
        if (resolved.error) {
          errors.push(resolved.error);
          continue;
        }

        let userId = resolved.userId;
        if (!userId && person.email) {
          const outside = await prisma.user.findUnique({
            where: { email: person.email },
            select: { id: true },
          });
          if (outside) {
            errors.push(`${person.name} (${person.email}) finnes allerede og er ikke i denne bedriften.`);
            continue;
          }
        }

        if (!userId) {
          const created = person.email
            ? await prisma.user.create({
                data: {
                  email: person.email,
                  name: person.name,
                  notifyByEmail: false,
                  tenants: {
                    create: {
                      tenantId: auth.tenantId,
                      role: "ANSATT",
                      displayName: person.name,
                      invitationSentAt: null,
                      notifyByEmail: false,
                      notificationsMuted: true,
                    },
                  },
                },
                select: { id: true },
              })
            : await createDirectoryUser(auth.tenantId, person);
          if ("error" in created) {
            errors.push(created.error);
            continue;
          }
          userId = created.id;
          directory.push({
            userId,
            name: person.name,
            email: person.email ?? competenceDirectoryEmail(auth.tenantId, person.name),
            displayName: person.name,
          });
          createdPeople += 1;
        } else {
          matchedPeople += 1;
        }

        const existing = await prisma.training.findMany({
          where: { tenantId: auth.tenantId, userId },
          select: { title: true },
        });
        const seen = new Set(existing.map((item) => normalizePersonName(item.title)));

        for (const qualification of person.qualifications) {
          if (seen.has(normalizePersonName(qualification.title))) {
            skippedQualifications += 1;
            continue;
          }
          seen.add(normalizePersonName(qualification.title));
          await prisma.training.create({
            data: {
              tenantId: auth.tenantId,
              userId,
              courseKey: qualification.courseKey,
              title: qualification.title,
              provider: qualification.provider,
              description: IMPORTED_COMPETENCE_NOTE,
              completedAt: dateOrNull(qualification.completedAt),
              validUntil: dateOrNull(qualification.validUntil),
              isRequired: false,
              createdBy: createdByForEmployerEntry(auth.userId, userId),
            },
          });
          createdQualifications += 1;
        }
      } catch {
        errors.push(`${person.name} ble ikke importert.`);
      }
    }

    await prisma.auditLog.create({
      data: {
        tenantId: auth.tenantId,
        userId: auth.userId,
        action: "COMPETENCE_IMPORTED",
        resource: "Training",
        metadata: JSON.stringify({
          createdPeople,
          matchedPeople,
          createdQualifications,
          skippedQualifications,
        }),
      },
    });

    revalidatePath("/dashboard/training");
    revalidatePath("/dashboard/brukere");
    revalidatePath("/dashboard/settings");
    triggerRealtimeEvent(auth.tenantId, "training-updated");

    return {
      success: true,
      createdPeople,
      matchedPeople,
      createdQualifications,
      skippedQualifications,
      errors,
    };
  } catch {
    return { success: false, error: "Kunne ikke importere kvalifikasjonene." };
  }
}
