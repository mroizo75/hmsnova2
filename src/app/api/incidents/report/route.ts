import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateSequenceNumber } from "@/lib/sequence";
import { AuditLog } from "@/lib/audit-log";
import { getStorage, generateFileKey } from "@/lib/storage";
import { createNotification } from "@/server/actions/notification.actions";
import { dispatchNewIncidentNotifications, resolveIncidentDepartmentId } from "@/lib/incident-notification-routing.server";
import { normalizeProjectReference } from "@/lib/incident-project-reference";
import { resolveIncidentProjectId } from "@/lib/incident-project-reference.server";
import {
  parseModuleVisibilityConfig,
  getNotifyRolesForModule,
} from "@/lib/module-visibility";
import { IncidentType } from "@prisma/client";
import { ensureRuhForIncident } from "@/lib/hms-closed-loop";
import {
  checkRateLimitPolicy,
  createRateLimitResponse,
} from "@/lib/rate-limit";
import {
  INCIDENT_IMAGE_MAX_COUNT,
  incidentImageRejection,
} from "@/lib/incident-image";

const allowedEmployeeIncidentTypes: IncidentType[] = [
  "ULYKKE",
  "NESTEN",
  "FARLIG_SITUASJON",
  "YRKESSYKDOM",
  "AVVIK",
  "HMS",
  "MILJO",
  "KVALITET",
  "CUSTOMER",
];

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimitPolicy({
      policy: "employeeSubmission",
      scope: "incident-report",
      identifiers: [
        session.user.id,
        session.user.tenantId,
      ],
      failClosed: true,
    });
    if (!rateLimit.success) {
      return createRateLimitResponse(rateLimit);
    }

    const formData = await request.formData();

    // Hent data fra FormData
    const tenantId = session.user.tenantId ?? (
      await prisma.userTenant.findFirst({
        where: { userId: session.user.id },
        select: { tenantId: true },
      })
    )?.tenantId;
    if (!tenantId) {
      return NextResponse.json({ error: "Ingen tenant tilgang" }, { status: 403 });
    }
    const title = (formData.get("title") as string | null)?.trim() ?? "";
    const description = (formData.get("description") as string | null)?.trim() ?? "";
    const type = (formData.get("type") as string | null)?.trim() ?? "";
    // Alvorlighetsgrad er valgfri: null betyr at leder vurderer den ved behandling
    const severityStr = (formData.get("severity") as string | null)?.trim() || null;
    const severity = severityStr ? parseInt(severityStr, 10) : null;
    const location = (formData.get("location") as string | null)?.trim() ?? "";
    const reportedBy = session.user.id;
    const occurredAtRaw = (formData.get("occurredAt") as string | null)?.trim() ?? "";
    const date = formData.get("date") as string;
    const injuryType = formData.get("injuryType") as string | null;
    const medicalAttention = formData.get("medicalAttentionRequired") as string | null;
    const suggestedActionsRaw = (formData.get("suggestedActions") as string | null)?.trim() || null;
    const lostTime = formData.get("lostTimeMinutes") as string | null;
    const involvedPersons = formData.get("involvedPersons") as string | null;
    const witnessName = formData.get("witnessName") as string | null;
    const customerName = formData.get("customerName") as string | null;
    const customerEmail = formData.get("customerEmail") as string | null;
    const customerPhone = formData.get("customerPhone") as string | null;
    const customerTicketId = formData.get("customerTicketId") as string | null;
    const responseDeadlineRaw = (formData.get("responseDeadline") as string | null)?.trim() || null;
    const customerSatisfactionRaw =
      (formData.get("customerSatisfaction") as string | null)?.trim() || null;
    const incidentContext = formData.get("incidentContext") as string | null;
    const contextDetails = (formData.get("contextDetails") as string | null)?.trim() || null;
    const rawSubcategoryKeys = formData.get("subcategoryKeys") as string | null;
    const rawDepartmentId = (formData.get("departmentId") as string | null)?.trim() || null;
    const departmentId =
      rawDepartmentId && rawDepartmentId !== "__none__" ? rawDepartmentId : null;
    const projectId = (formData.get("projectId") as string | null) || null;
    const rawAssignmentId = (formData.get("assignmentId") as string | null)?.trim() || null;
    const assignmentId = rawAssignmentId && rawAssignmentId !== "__none__" ? rawAssignmentId : null;
    const projectReference = normalizeProjectReference(formData.get("projectReference"));
    const rawEquipmentId = (formData.get("equipmentApprovalId") as string | null)?.trim() || null;
    const equipmentApprovalId =
      rawEquipmentId && rawEquipmentId !== "__none__" ? rawEquipmentId : null;
    const subcategoryKeys =
      rawSubcategoryKeys && rawSubcategoryKeys.trim().startsWith("[")
        ? rawSubcategoryKeys
        : null;
    const submitterComment = (formData.get("submitterComment") as string | null)?.trim() || null;
    const enrichedDescription = contextDetails
      ? `${description}\n\nKontekstnotat: ${contextDetails}`
      : description;
    const occurredAt = occurredAtRaw ? new Date(occurredAtRaw) : new Date(date);
    const responseDeadline = responseDeadlineRaw ? new Date(responseDeadlineRaw) : null;
    const customerSatisfaction = customerSatisfactionRaw
      ? parseInt(customerSatisfactionRaw, 10)
      : null;

    if (!title || !description || !location || !type) {
      return NextResponse.json({ error: "Mangler påkrevde felt." }, { status: 400 });
    }
    if (severity !== null && (!Number.isFinite(severity) || severity < 1 || severity > 5)) {
      return NextResponse.json({ error: "Ugyldig alvorlighetsgrad." }, { status: 400 });
    }
    if (Number.isNaN(occurredAt.getTime())) {
      return NextResponse.json({ error: "Ugyldig tidspunkt for hendelsen." }, { status: 400 });
    }
    if (responseDeadline && Number.isNaN(responseDeadline.getTime())) {
      return NextResponse.json({ error: "Ugyldig svarfrist." }, { status: 400 });
    }
    if (
      customerSatisfaction !== null &&
      (!Number.isFinite(customerSatisfaction) || customerSatisfaction < 1 || customerSatisfaction > 5)
    ) {
      return NextResponse.json({ error: "Ugyldig kundetilfredshet." }, { status: 400 });
    }

    if (!allowedEmployeeIncidentTypes.includes(type as IncidentType)) {
      return NextResponse.json(
        { error: "Ugyldig hendelsestype for ansatt-rapportering." },
        { status: 400 }
      );
    }

    const images = formData.getAll("images").filter((entry): entry is File => {
      return (
        typeof entry === "object" &&
        entry !== null &&
        "arrayBuffer" in entry &&
        typeof entry.size === "number" &&
        entry.size > 0
      );
    });
    if (images.length > INCIDENT_IMAGE_MAX_COUNT) {
      return NextResponse.json({ error: "Maks 5 bilder per avvik." }, { status: 400 });
    }
    for (const image of images) {
      const rejection = incidentImageRejection({
        name: image.name,
        type: image.type,
        size: image.size,
      });
      if (rejection) {
        return NextResponse.json({ error: rejection }, { status: 400 });
      }
    }

    const avviksnummer = await generateSequenceNumber(
      tenantId,
      "AVVIK",
      occurredAt.getFullYear()
    );
    let validatedDepartmentId: string | null = null;
    if (departmentId) {
      const department = await prisma.department.findFirst({
        where: { id: departmentId, tenantId, isActive: true },
        select: { id: true },
      });
      if (!department) {
        return NextResponse.json({ error: "Avdeling ikke funnet" }, { status: 400 });
      }
      validatedDepartmentId = department.id;
    } else {
      validatedDepartmentId = await resolveIncidentDepartmentId(tenantId, reportedBy, null);
    }

    let validatedProjectId: string | null = null;
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, tenantId },
        select: { id: true },
      });
      if (!project) {
        return NextResponse.json({ error: "Prosjekt ikke funnet" }, { status: 400 });
      }
      validatedProjectId = project.id;
    } else if (projectReference) {
      // Skrev melderen inn et nummer som finnes som prosjektkode eller ordrenummer,
      // kobles avviket slik at prosjektleder blir varslet
      validatedProjectId = await resolveIncidentProjectId({
        tenantId,
        projectId: null,
        projectReference,
      });
    }

    let validatedAssignmentId: string | null = null;
    if (assignmentId) {
      const assignment = await prisma.assignment.findFirst({
        where: { id: assignmentId, tenantId },
        select: { id: true },
      });
      if (!assignment) {
        return NextResponse.json({ error: "Oppdrag ikke funnet" }, { status: 400 });
      }
      validatedAssignmentId = assignment.id;
    }

    let validatedEquipmentId: string | null = null;
    if (equipmentApprovalId) {
      const equipment = await prisma.equipmentApproval.findFirst({
        where: { id: equipmentApprovalId, tenantId },
        select: { id: true },
      });
      if (!equipment) {
        return NextResponse.json({ error: "Arbeidsutstyr ikke funnet" }, { status: 400 });
      }
      validatedEquipmentId = equipment.id;
    }

    // Opprett avvik
    const incident = await prisma.incident.create({
      data: {
        tenantId,
        avviksnummer,
        title,
        description: enrichedDescription,
        type: type as any, // Prisma vil validere enum
        severity,
        location,
        occurredAt,
        reportedBy,
        status: "OPEN",
        stage: "REPORTED",
        witnessName,
        injuryType,
        medicalAttentionRequired: medicalAttention === "yes",
        lostTimeMinutes: lostTime ? parseInt(lostTime, 10) : undefined,
        immediateAction: (formData.get("immediateAction") as string)?.trim() || null,
        suggestedActions: suggestedActionsRaw,
        involvedPersons,
        contributingFactors: incidentContext || undefined,
        subcategoryKeys,
        departmentId: validatedDepartmentId,
        projectId: validatedProjectId,
        assignmentId: validatedAssignmentId,
        projectReference,
        equipmentApprovalId: validatedEquipmentId,
        customerName,
        customerEmail,
        customerPhone,
        customerTicketId,
        responseDeadline,
        customerSatisfaction,
        comments: submitterComment
          ? {
              create: {
                authorId: reportedBy,
                body: submitterComment,
                kind: "SUBMITTER",
              },
            }
          : undefined,
      },
    });

    // Bildene er allerede validert. Feil i lagring skal ikke skjule at avviket er registrert.
    const storage = getStorage();
    let imagesUploaded = 0;
    let imagesFailed = 0;

    for (const image of images) {
      try {
        const fileKey = generateFileKey(tenantId, "incidents", image.name);
        await storage.upload(fileKey, image);
        await prisma.attachment.create({
          data: {
            tenantId,
            incidentId: incident.id,
            fileKey,
            name: image.name || "bilde.jpg",
            mime: image.type || "image/jpeg",
            size: image.size,
          },
        });
        imagesUploaded += 1;
      } catch (imageError) {
        imagesFailed += 1;
        console.error("Incident image upload error:", imageError);
      }
    }

    await ensureRuhForIncident(incident.id, tenantId);

    // Fire-and-forget: audit + notifikasjoner skal ikke blokkere brukeren
    const userId = session.user.id;
    void (async () => {
      try {
        await AuditLog.log(tenantId, userId, "INCIDENT_REPORTED", "Incident", incident.id, {
          title,
          type,
          severity,
          imageCount: imagesUploaded,
        });
        await createNotification({
          tenantId,
          userId,
          type: "NEW_INCIDENT",
          title: "Avvik mottatt",
          message: validatedDepartmentId
            ? `Takk for rapporten! Ditt avvik "${title}" er registrert. HMS-ansvarlig og lederen for avdelingen er varslet.`
            : `Takk for rapporten! Ditt avvik "${title}" er registrert og vil bli behandlet av HMS-ansvarlig.`,
          link: `/ansatt/avvik`,
        });
        const visConfig = parseModuleVisibilityConfig(
          (
            await prisma.tenant.findUnique({
              where: { id: tenantId },
              select: { moduleVisibilityConfig: true },
            })
          )?.moduleVisibilityConfig
        );
        await dispatchNewIncidentNotifications({
          tenantId,
          reporterId: userId,
          projectId: validatedProjectId,
          departmentId: validatedDepartmentId,
          fallbackRoles: getNotifyRolesForModule(visConfig, "incidents", ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"]),
          incidentId: incident.id,
          title,
          typeLabel: type,
        });
      } catch (bgError) {
        console.error("Background notification error:", bgError);
      }
    })();

    return NextResponse.json(
      { success: true, incident, imagesUploaded, imagesFailed },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Report incident error:", error);
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    const bodyTooLarge =
      message.includes("formdata") ||
      message.includes("multipart") ||
      message.includes("unexpected end of form") ||
      message.includes("payload too large") ||
      message.includes("request body exceeded") ||
      message.includes("body exceeded");
    return NextResponse.json(
      {
        error: bodyTooLarge
          ? "Bildene er for store til å sendes. Ta færre bilder, eller prøv igjen."
          : "Kunne ikke sende rapport. Prøv igjen.",
      },
      { status: bodyTooLarge ? 413 : 500 }
    );
  }
}

