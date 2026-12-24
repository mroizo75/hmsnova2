/**
 * Server actions for form management
 */

"use server";

import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { getAuthContext, resolveEffectivePermissions } from "@/lib/server-authorization";
import { triggerRealtimeEvent } from "@/lib/pusher-server";

/**
 * Kopierer et globalt skjema til tenant som en egendefinert kopi
 */
export async function copyGlobalFormTemplate(formId: string) {
  try {
    const context = await getAuthContext();

    if (!context) {
      return { success: false, error: "Ikke autentisert" };
    }

    // Hent det globale skjemaet med alle felt
    const globalForm = await prisma.formTemplate.findUnique({
      where: { id: formId },
      include: {
        fields: {
          orderBy: { order: "asc" },
        },
      },
    });

    if (!globalForm) {
      return { success: false, error: "Skjema ikke funnet" };
    }

    if (!globalForm.isGlobal) {
      return { success: false, error: "Kan kun kopiere globale skjemaer" };
    }

    if (globalForm.category === "BCM") {
      return { success: false, error: "Beredskapsskjemaer brukes under Beredskap, ikke som generell skjemamal." };
    }

    // Sjekk om tenanten allerede har en kopi
    const existingCopy = await prisma.formTemplate.findFirst({
      where: {
        tenantId: context.tenantId,
        title: {
          startsWith: globalForm.title,
        },
        category: globalForm.category,
      },
    });

    // Generer unikt navn hvis kopi allerede eksisterer
    let copyTitle = `${globalForm.title} (Kopi)`;
    if (existingCopy) {
      const copyCount = await prisma.formTemplate.count({
        where: {
          tenantId: context.tenantId,
          title: {
            contains: globalForm.title,
          },
        },
      });
      copyTitle = `${globalForm.title} (Kopi ${copyCount + 1})`;
    }

    // Opprett kopi med alle felt
    const copiedForm = await prisma.formTemplate.create({
      data: {
        tenantId: context.tenantId,
        title: copyTitle,
        description: globalForm.description,
        numberPrefix: globalForm.numberPrefix,
        category: globalForm.category,
        isActive: true,
        isGlobal: false, // Ikke global lenger
        requiresSignature: globalForm.requiresSignature,
        requiresApproval: globalForm.requiresApproval,
        isRecurring: globalForm.isRecurring,
        recurrenceRule: globalForm.recurrenceRule,
        accessType: globalForm.accessType,
        allowedRoles: globalForm.allowedRoles,
        allowedUsers: globalForm.allowedUsers,
        allowAnonymousResponses: globalForm.allowAnonymousResponses,
        industryScope: globalForm.industryScope ?? undefined,
        allowTenantDeletion: true,
        createdBy: context.userId,
        fields: {
          create: globalForm.fields.map((field) => ({
            fieldType: field.fieldType,
            label: field.label,
            placeholder: field.placeholder,
            helpText: field.helpText,
            illustrationUrl: field.illustrationUrl,
            isRequired: field.isRequired,
            order: field.order,
            options: field.options,
          })),
        },
      },
      include: {
        fields: true,
      },
    });

    revalidatePath("/dashboard/maler");
    revalidatePath("/dashboard/forms");
    triggerRealtimeEvent(context.tenantId, "form-updated");
    return { success: true, data: copiedForm };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Kunne ikke kopiere skjema";
    return { success: false, error: message };
  }
}

/**
 * Sletter et skjema (kun tenant-spesifikke)
 */
export async function deleteFormTemplate(formId: string, force = false) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.tenantId) {
      return { success: false, error: "Ikke autentisert" };
    }

    const userTenant = await prisma.userTenant.findFirst({
      where: { userId: session.user.id, tenantId: session.user.tenantId },
      select: { role: true },
    });
    const deletePerms = await resolveEffectivePermissions(
      session.user.tenantId,
      userTenant?.role ?? "ANSATT"
    );
    if (!deletePerms.canManageForms) {
      return { success: false, error: "Ingen tilgang til å slette skjemaer" };
    }

    const form = await prisma.formTemplate.findUnique({
      where: { id: formId },
      include: {
        _count: {
          select: { submissions: true },
        },
      },
    });

    if (!form) {
      return { success: false, error: "Skjema ikke funnet" };
    }

    if (form.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ingen tilgang til dette skjemaet" };
    }

    if (form.isGlobal) {
      return { success: false, error: "Kan ikke slette globale skjemaer" };
    }

    if (form.allowTenantDeletion === false) {
      return {
        success: false,
        error:
          "Dette skjemaet er en bransje- eller systemmal og kan ikke slettes. Opprett en kopi eller deaktiver skjemaet om du ikke skal bruke det.",
      };
    }

    if (form._count.submissions > 0 && !force) {
      return {
        success: false,
        error: `Dette skjemaet har ${form._count.submissions} utfyllinger som også vil bli slettet.`,
        requiresConfirmation: true,
        submissionCount: form._count.submissions,
      };
    }

    await prisma.formTemplate.delete({
      where: { id: formId },
    });

    triggerRealtimeEvent(session.user.tenantId, "form-updated");
    return { success: true };
  } catch (error: any) {
    console.error("Feil ved sletting av skjema:", error);
    return { success: false, error: error.message || "Kunne ikke slette skjema" };
  }
}

/**
 * Deaktiverer et skjema (setter isActive = false)
 */
export async function toggleFormTemplateActive(formId: string, isActive: boolean) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.tenantId) {
      return { success: false, error: "Ikke autentisert" };
    }

    const ut = await prisma.userTenant.findFirst({
      where: { userId: session.user.id, tenantId: session.user.tenantId },
      select: { role: true },
    });
    const togglePerms = await resolveEffectivePermissions(
      session.user.tenantId,
      ut?.role ?? "ANSATT"
    );
    if (!togglePerms.canManageForms) {
      return { success: false, error: "Ingen tilgang" };
    }

    // Hent skjemaet
    const form = await prisma.formTemplate.findUnique({
      where: { id: formId },
    });

    if (!form) {
      return { success: false, error: "Skjema ikke funnet" };
    }

    // Sjekk eierskap
    if (form.tenantId !== session.user.tenantId) {
      return { success: false, error: "Ingen tilgang til dette skjemaet" };
    }

    // Hindre deaktivering av globale skjemaer
    if (form.isGlobal) {
      return { success: false, error: "Kan ikke endre status på globale skjemaer" };
    }

    // Oppdater status
    await prisma.formTemplate.update({
      where: { id: formId },
      data: { isActive },
    });

    triggerRealtimeEvent(session.user.tenantId, "form-updated");
    return { success: true };
  } catch (error: any) {
    console.error("Feil ved endring av skjema-status:", error);
    return { success: false, error: error.message || "Kunne ikke endre status" };
  }
}
