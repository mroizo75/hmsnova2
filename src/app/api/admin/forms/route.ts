import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeFormIllustrationUrl } from "@/lib/form-illustration";
import { toIndustryScopeJson } from "@/lib/industry-scope";

async function requireStaff() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, isSuperAdmin: true, isSupport: true },
  });
  if (!user || (!user.isSuperAdmin && !user.isSupport)) return null;
  return user;
}

function fieldCreateData(field: {
  type: string;
  label: string;
  placeholder?: string;
  helpText?: string;
  illustrationUrl?: string;
  isRequired?: boolean;
  order?: number;
  options?: unknown;
}) {
  return {
    fieldType: field.type as never,
    label: field.label,
    placeholder: field.placeholder,
    helpText: field.helpText,
    illustrationUrl: normalizeFormIllustrationUrl(field.illustrationUrl),
    isRequired: field.type === "IMAGE" || field.type === "SECTION_HEADER" ? false : !!field.isRequired,
    order: field.order ?? 0,
    options: Array.isArray(field.options) ? JSON.stringify(field.options) : null,
  };
}

export async function POST(request: NextRequest) {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const form = await prisma.formTemplate.create({
    data: {
      tenantId: null,
      title: body.title,
      description: body.description,
      numberPrefix: body.numberPrefix ?? null,
      category: body.category || "CUSTOM",
      requiresSignature: body.requiresSignature ?? true,
      requiresApproval: body.requiresApproval ?? false,
      allowAnonymousResponses: body.allowAnonymousResponses ?? false,
      isGlobal: true,
      allowTenantDeletion: false,
      industryScope: toIndustryScopeJson(["all"]),
      createdBy: user.id,
      fields: {
        create: (Array.isArray(body.fields) ? body.fields : []).map(fieldCreateData),
      },
    },
    include: { fields: true },
  });

  return NextResponse.json({ success: true, form }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const user = await requireStaff();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const existing = await prisma.formTemplate.findFirst({
    where: { id: body.id, tenantId: null, isGlobal: true },
    select: { id: true, fields: { select: { id: true } } },
  });
  if (!existing) return NextResponse.json({ error: "Skjemamal ikke funnet" }, { status: 404 });

  const incomingFields: Array<{
    id?: string;
    type: string;
    label: string;
    placeholder?: string;
    helpText?: string;
    illustrationUrl?: string;
    isRequired?: boolean;
    order?: number;
    options?: unknown;
  }> = Array.isArray(body.fields) ? body.fields : [];

  const existingFieldIds = new Set(existing.fields.map((field) => field.id));
  const incomingExistingFieldIds = incomingFields
    .map((field) => (typeof field.id === "string" ? field.id : undefined))
    .filter((id): id is string => !!id && existingFieldIds.has(id));
  const removedFieldIds = existing.fields
    .map((field) => field.id)
    .filter((id) => !incomingExistingFieldIds.includes(id));

  const form = await prisma.$transaction(async (tx) => {
    await tx.formTemplate.update({
      where: { id: existing.id },
      data: {
        title: body.title,
        description: body.description,
        numberPrefix: body.numberPrefix ?? null,
        category: body.category,
        requiresSignature: body.requiresSignature,
        requiresApproval: body.requiresApproval,
        allowAnonymousResponses: body.allowAnonymousResponses,
      },
    });

    for (let index = 0; index < incomingFields.length; index += 1) {
      const field = incomingFields[index];
      const data = fieldCreateData({ ...field, order: typeof field.order === "number" ? field.order : index });
      if (field.id && existingFieldIds.has(field.id)) {
        await tx.formField.update({ where: { id: field.id }, data });
      } else {
        await tx.formField.create({ data: { ...data, formTemplateId: existing.id } });
      }
    }

    if (removedFieldIds.length > 0) {
      await tx.formField.deleteMany({ where: { id: { in: removedFieldIds } } });
    }

    return tx.formTemplate.findUnique({
      where: { id: existing.id },
      include: { fields: true },
    });
  });

  return NextResponse.json({ success: true, form });
}
