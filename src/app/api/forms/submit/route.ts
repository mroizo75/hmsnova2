import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStorage, generateFileKey } from "@/lib/storage";
import {
  generateSequenceNumber,
  getFormSequenceType,
} from "@/lib/sequence";
import { notifyUsersByRoles } from "@/server/actions/notification.actions";
import { notifyCreatedIncident, resolveIncidentDepartmentId } from "@/lib/incident-notification-routing.server";
import { inheritedInspectionProjectId } from "@/features/inspections/lib/inspection-project";
import { analyzeWellbeingSubmission } from "@/server/actions/wellbeing.actions";
import { tenantCanUseGlobalFormTemplate } from "@/lib/form-template-industry";
import {
  checkRateLimitPolicy,
  createRateLimitResponse,
} from "@/lib/rate-limit";
import {
  collectChecklistDeviationReports,
  formCanReportDeviation,
  readFieldOptions,
} from "@/lib/form-deviation-answer";
import { createIncidentsFromFormChecklist } from "@/lib/form-checklist-incidents";
import { getAuthContext } from "@/lib/server-authorization";
import {
  FORM_FILE_MAX_COUNT,
  parseFormFileKeys,
  serializeFormFileKeys,
} from "@/lib/form-file-keys";
import { isInspectionImageKey } from "@/lib/inspection-image-keys";

interface SubmittedInspectionFindingInput {
  fieldId?: string;
  fieldLabel?: string;
  answer?: string;
  title?: string;
  description?: string;
  severity?: number;
  location?: string;
  imageKeys?: string[];
  pin?: { x?: number; y?: number; pageNumber?: number } | null;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimitPolicy({
      policy: "employeeSubmission",
      scope: "form-submit",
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
    const formId = formData.get("formId") as string;
    const tenantId = formData.get("tenantId") as string;
    const userId = formData.get("userId") as string;
    const status = formData.get("status") as string;
    const valuesJson = formData.get("values") as string;
    const signature = formData.get("signature") as string | null;
    const inspectionId = formData.get("inspectionId") as string | null;
    const roundId = formData.get("roundId") as string | null;
    const fieldCommentsJson = formData.get("fieldComments") as string | null;
    const inspectionFindingsJson = formData.get("inspectionFindings") as string | null;
    const inspectionImageKeysJson = formData.get("inspectionImageKeys") as string | null;
    const drawingId = (formData.get("drawingId") as string | null)?.trim() || null;
    const drawingRevisionId = (formData.get("drawingRevisionId") as string | null)?.trim() || null;
    const incidentReportsJson = formData.get("incidentReports") as string | null;

    const values = JSON.parse(valuesJson);
    const storage = getStorage();
    const sessionTenantId = session.user.tenantId;
    if (!sessionTenantId) {
      return NextResponse.json({ error: "Ingen tenant i sesjon" }, { status: 403 });
    }
    if (tenantId !== sessionTenantId) {
      return NextResponse.json({ error: "Ugyldig tenant-kontekst" }, { status: 403 });
    }

    // Hent skjemaet for å få feltene
    const form = await prisma.formTemplate.findUnique({
      where: { id: formId },
      include: { fields: true },
    });

    if (!form) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }
    const canAccessForm =
      form.tenantId === sessionTenantId || (form.isGlobal === true && form.tenantId === null);
    if (!canAccessForm) {
      return NextResponse.json({ error: "Ingen tilgang til skjema" }, { status: 403 });
    }

    if (form.isGlobal && form.tenantId === null) {
      const scopeBypass = formData.get("industryScopeBypass") === "1";
      const tenantForScope = await prisma.tenant.findUnique({
        where: { id: sessionTenantId },
        select: { industry: true },
      });
      if (
        !tenantCanUseGlobalFormTemplate(form, tenantForScope?.industry ?? null, {
          allTemplatesView: scopeBypass,
        })
      ) {
        return NextResponse.json(
          { error: "Skjemaet er ikke tilgjengelig for virksomhetens bransje" },
          { status: 403 }
        );
      }
    }

    let existingDraftId: string | null = null;
    if (inspectionId) {
      const inspectionForDraft = await prisma.inspection.findFirst({
        where: { id: inspectionId, tenantId: sessionTenantId },
        select: { formSubmissionId: true },
      });
      if (inspectionForDraft?.formSubmissionId) {
        const linked = await prisma.formSubmission.findFirst({
          where: {
            id: inspectionForDraft.formSubmissionId,
            tenantId: sessionTenantId,
            status: "DRAFT",
          },
          select: { id: true },
        });
        existingDraftId = linked?.id ?? null;
      }
      if (!existingDraftId) {
        const loose = await prisma.formSubmission.findFirst({
          where: {
            tenantId: sessionTenantId,
            formTemplateId: formId,
            status: "DRAFT",
            metadata: { contains: `"inspectionId":"${inspectionId}"` },
          },
          orderBy: { updatedAt: "desc" },
          select: { id: true },
        });
        existingDraftId = loose?.id ?? null;
      }
    }

    const sequenceType = getFormSequenceType(form.numberPrefix ?? null);
    const submissionNumber = existingDraftId
      ? undefined
      : await generateSequenceNumber(tenantId, sequenceType, new Date().getFullYear());

    // Anonyme svar for psykososiale skjemaer (ISO 45003, AML § 4-3)
    const isAnonymous =
      form.category === "WELLBEING" || form.allowAnonymousResponses;
    if (!isAnonymous && userId !== session.user.id) {
      return NextResponse.json({ error: "Ugyldig bruker-kontekst" }, { status: 403 });
    }

    // Bygg metadata-objekt
    const metadataObj: Record<string, unknown> = {};
    if (signature) {
      metadataObj.signatureData = signature;
    }
    if (fieldCommentsJson) {
      try {
        metadataObj.fieldComments = JSON.parse(fieldCommentsJson);
      } catch {
        // Ignorer ugyldig JSON
      }
    }
    if (inspectionId) {
      metadataObj.inspectionId = inspectionId;
    }
    if (inspectionId && inspectionImageKeysJson) {
      try {
        const parsed: unknown = JSON.parse(inspectionImageKeysJson);
        const keys = Array.isArray(parsed) ? parsed.filter(isInspectionImageKey) : [];
        const prefix = `tenants/${sessionTenantId}/inspections/${inspectionId}/`;
        metadataObj.inspectionImageKeys = keys.filter((key) => key.startsWith(prefix)).slice(0, FORM_FILE_MAX_COUNT);
      } catch {
        return NextResponse.json(
          { error: "Ugyldig format for bilder fra vernerunden" },
          { status: 400 },
        );
      }
    }
    if (status === "DRAFT" && inspectionFindingsJson) {
      try {
        metadataObj.inspectionFindings = JSON.parse(inspectionFindingsJson);
      } catch {
        return NextResponse.json(
          { error: "Ugyldig format for inspeksjonsfunn" },
          { status: 400 }
        );
      }
    }

    let incidentReports: ReturnType<typeof collectChecklistDeviationReports> = { items: [] };
    if (!inspectionId && incidentReportsJson && status === "SUBMITTED") {
      let parsedReports: unknown = null;
      try {
        parsedReports = JSON.parse(incidentReportsJson);
      } catch {
        return NextResponse.json({ error: "Ugyldig format for avviksmelding" }, { status: 400 });
      }
      const allowReports = formCanReportDeviation({
        category: form.category,
        fields: form.fields.map((field) => ({ options: readFieldOptions(field.options) })),
      });
      incidentReports = collectChecklistDeviationReports({
        allowReports,
        fields: form.fields.map((field) => ({ id: field.id, label: field.label })),
        values,
        reports: parsedReports,
      });
      if ("error" in incidentReports) {
        return NextResponse.json({ error: incidentReports.error }, { status: 400 });
      }
      if (incidentReports.items.length > 0) {
        const auth = await getAuthContext();
        if (!auth || auth.tenantId !== sessionTenantId || !auth.permissions.canCreateIncidents) {
          return NextResponse.json({ error: "Du kan ikke melde avvik" }, { status: 403 });
        }
      }
    }

    let selectedProjectId: string | null = null;
    let selectedProjectName: string | null = null;
    const projectField = form.fields.find((field) => field.fieldType === "PROJECT");

    if (projectField) {
      const candidateProjectId = values[projectField.id];
      if (typeof candidateProjectId === "string" && candidateProjectId.trim().length > 0) {
        const project = await prisma.project.findUnique({
          where: { id: candidateProjectId, tenantId: sessionTenantId },
          select: { id: true, name: true },
        });

        if (!project) {
          return NextResponse.json({ error: "Ugyldig prosjektvalg" }, { status: 400 });
        }

        selectedProjectId = project.id;
        selectedProjectName = project.name;
      } else if (status === "SUBMITTED" && projectField.isRequired) {
        return NextResponse.json({ error: "Prosjekt er påkrevd" }, { status: 400 });
      }
    }

    let submittedInspectionFindings: SubmittedInspectionFindingInput[] = [];
    if (inspectionFindingsJson) {
      try {
        const parsed = JSON.parse(inspectionFindingsJson) as unknown;
        if (Array.isArray(parsed)) {
          submittedInspectionFindings = parsed as SubmittedInspectionFindingInput[];
        }
      } catch {
        return NextResponse.json(
          { error: "Ugyldig format for inspeksjonsfunn" },
          { status: 400 }
        );
      }
    }

    const submissionData = {
      formTemplateId: formId,
      tenantId,
      projectId: selectedProjectId,
      submittedById: isAnonymous ? null : userId,
      status: status as "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED",
      signedAt: signature ? new Date() : null,
      metadata: Object.keys(metadataObj).length > 0 ? JSON.stringify(metadataObj) : null,
    };

    const submission = existingDraftId
      ? await prisma.formSubmission.update({
          where: { id: existingDraftId },
          data: submissionData,
        })
      : await prisma.formSubmission.create({
          data: {
            ...submissionData,
            submissionNumber,
          },
        });

    const previousFileValues = existingDraftId
      ? await prisma.formFieldValue.findMany({
          where: { submissionId: existingDraftId, fileKey: { not: null } },
          select: { fieldId: true, fileKey: true },
        })
      : [];

    if (existingDraftId) {
      await prisma.formFieldValue.deleteMany({ where: { submissionId: existingDraftId } });
    }

    // Lagre feltverdier
    for (const field of form.fields) {
      const value = values[field.id];

      if (field.fieldType === "IMAGE" || field.fieldType === "SECTION_HEADER") {
        continue;
      }

      if (field.fieldType === "PROJECT") {
        if (selectedProjectName) {
          await prisma.formFieldValue.create({
            data: {
              submissionId: submission.id,
              fieldId: field.id,
              value: selectedProjectName,
            },
          });
        }
        continue;
      }
      
      // Håndter fil-opplasting. Flere bilder fra kamera skal beholdes, jf. IK-HMS § 5.
      if (field.fieldType === "FILE") {
        const previousKeys = previousFileValues
          .filter((item) => item.fieldId === field.id)
          .flatMap((item) => parseFormFileKeys(item.fileKey));
        const retainedRaw = formData.get(`retainedFileKeys_${field.id}`);
        let retainedKeys = previousKeys;
        if (typeof retainedRaw === "string") {
          try {
            const parsed: unknown = JSON.parse(retainedRaw);
            const requested = Array.isArray(parsed)
              ? parsed.filter((item): item is string => typeof item === "string")
              : [];
            retainedKeys = requested.filter((key) => previousKeys.includes(key));
          } catch {
            retainedKeys = previousKeys;
          }
        }

        const uploadedFiles = formData
          .getAll(`file_${field.id}`)
          .filter((item): item is File => item instanceof File && item.size > 0);

        if (retainedRaw === null && uploadedFiles.length > 0) {
          retainedKeys = [];
        }

        const nextKeys = [...retainedKeys];
        for (const file of uploadedFiles) {
          if (file.size > 10 * 1024 * 1024) {
            return NextResponse.json({ error: "En av filene er større enn 10 MB." }, { status: 400 });
          }
          const fileKey = generateFileKey(tenantId, "form-files", file.name);
          await storage.upload(fileKey, file);
          nextKeys.push(fileKey);
        }

        if (nextKeys.length > FORM_FILE_MAX_COUNT) {
          return NextResponse.json(
            { error: `Maks ${FORM_FILE_MAX_COUNT} filer per felt.` },
            { status: 400 },
          );
        }

        const storedKeys = serializeFormFileKeys(nextKeys);
        if (storedKeys) {
          await prisma.formFieldValue.create({
            data: {
              submissionId: submission.id,
              fieldId: field.id,
              fileKey: storedKeys,
            },
          });
        }
        continue;
      }

      // Lagre vanlig verdi
      if (value !== undefined && value !== null && value !== "") {
        await prisma.formFieldValue.create({
          data: {
            submissionId: submission.id,
            fieldId: field.id,
            value: typeof value === "string" ? value : JSON.stringify(value),
          },
        });
      }
    }

    // Koble submission til inspeksjon og sett status COMPLETED
    if (status === "SUBMITTED" && inspectionId) {
      const inspection = await prisma.inspection.findFirst({
        where: { id: inspectionId, tenantId: sessionTenantId },
        select: {
          id: true,
          tenantId: true,
          title: true,
          location: true,
          projectId: true,
        },
      });
      if (!inspection) {
        return NextResponse.json({ error: "Inspeksjon ikke funnet" }, { status: 404 });
      }

      const drawing =
        drawingId && inspection.projectId
          ? await prisma.projectDrawing.findFirst({
              where: { id: drawingId, projectId: inspection.projectId, tenantId: sessionTenantId },
              select: { id: true, drawingNumber: true, currentRevisionId: true },
            })
          : null;
      const requestedRevisionId = drawingRevisionId || drawing?.currentRevisionId || null;
      const revision =
        drawing && requestedRevisionId
          ? await prisma.projectDrawingRevision.findFirst({
              where: {
                id: requestedRevisionId,
                drawingId: drawing.id,
                tenantId: sessionTenantId,
              },
              select: { id: true },
            })
          : null;
      const revisionId = revision?.id ?? null;

      for (const findingInput of submittedInspectionFindings) {
        const description = (findingInput.description || "").trim();
        if (!description) {
          continue;
        }
        const hasSeverity =
          typeof findingInput.severity === "number" && Number.isFinite(findingInput.severity);
        const severity = hasSeverity ? Math.max(1, Math.min(5, findingInput.severity!)) : 3;
        // Avviket får null når funnet ikke er gradert, slik at leder vurderer det
        const incidentSeverity = hasSeverity ? severity : null;
        const title = (findingInput.title || findingInput.fieldLabel || "Funn fra vernerunde").trim();
        const location = (findingInput.location || "").trim();
        const imageKeys = Array.isArray(findingInput.imageKeys)
          ? findingInput.imageKeys.filter((key): key is string => typeof key === "string")
          : [];

        const finding = await prisma.inspectionFinding.create({
          data: {
            inspectionId: inspection.id,
            title,
            description,
            severity,
            location: location || null,
            imageKeys: imageKeys.length > 0 ? JSON.stringify(imageKeys) : null,
            checklistFieldId: findingInput.fieldId || null,
            status: "OPEN",
          },
        });

        const occurredAt = new Date();
        const avviksnummer = await generateSequenceNumber(
          inspection.tenantId,
          "AVVIK",
          occurredAt.getFullYear()
        );
        const inspectionContext = `Kilde: Vernerunde "${inspection.title}"`;
        const drawingContext = drawing ? `\nTegning: ${drawing.drawingNumber}` : "";
        const fieldContext = findingInput.fieldLabel
          ? `\nSjekkpunkt: ${findingInput.fieldLabel}`
          : "";
        const answerContext = findingInput.answer
          ? `\nSvar i skjema: ${findingInput.answer}`
          : "";
        const incidentDescription = `${inspectionContext}${drawingContext}${fieldContext}${answerContext}\n\n${description}`;

        const departmentId = await resolveIncidentDepartmentId(
          inspection.tenantId,
          session.user.id,
          null,
        );
        const incident = await prisma.incident.create({
          data: {
            tenantId: inspection.tenantId,
            avviksnummer,
            type: "AVVIK",
            title: `[Vernerunde] ${finding.title}`,
            description: incidentDescription,
            severity: incidentSeverity,
            occurredAt,
            reportedBy: session.user.id,
            location: location || inspection.location || null,
            projectId: inheritedInspectionProjectId(inspection.projectId),
            departmentId,
          },
        });
        await prisma.inspectionFinding.update({
          where: { id: finding.id },
          data: { linkedIncidentId: incident.id },
        });
        const pin = findingInput.pin;
        if (
          revisionId &&
          pin &&
          typeof pin.x === "number" &&
          typeof pin.y === "number" &&
          pin.x >= 0 &&
          pin.x <= 1 &&
          pin.y >= 0 &&
          pin.y <= 1
        ) {
          await prisma.drawingPin.create({
            data: {
              tenantId: sessionTenantId,
              revisionId,
              pageNumber: typeof pin.pageNumber === "number" ? pin.pageNumber : 1,
              x: pin.x,
              y: pin.y,
              sourceType: "INSPECTION_FINDING",
              sourceId: finding.id,
              incidentId: incident.id,
            },
          });
        }
        await notifyCreatedIncident({
          tenantId: inspection.tenantId,
          reporterId: session.user.id,
          incidentId: incident.id,
          title: incident.title,
        });
      }

      await prisma.inspection.update({
        where: { id: inspection.id },
        data: {
          formSubmissionId: submission.id,
          status: "COMPLETED",
          completedDate: new Date(),
          drawingId: drawing?.id ?? undefined,
          drawingRevisionId: revisionId ?? undefined,
        },
      });
    }

    if (status === "DRAFT" && inspectionId) {
      const openInspection = await prisma.inspection.findFirst({
        where: { id: inspectionId, tenantId: sessionTenantId },
        select: { status: true },
      });
      if (openInspection && (openInspection.status === "PLANNED" || openInspection.status === "IN_PROGRESS")) {
        await prisma.inspection.update({
          where: { id: inspectionId },
          data: {
            formSubmissionId: submission.id,
            ...(openInspection.status === "PLANNED" ? { status: "IN_PROGRESS" } : {}),
          },
        });
      }
    }

    // Send varsling til lederroller hvis skjemaet sendes inn (ikke kladd)
    if (status === "SUBMITTED" && form.requiresApproval) {
      await notifyUsersByRoles(tenantId, ["ADMIN", "HMS", "HMS_KOORDINATOR", "LEDER"], {
        type: "FORM_SUBMITTED",
        title: "Nytt skjema sendt inn",
        message: `${form.title} - venter på godkjenning`,
        link: `/dashboard/wellbeing`,
      });
    }

    // Deltakelse merkes. Svaret er allerede lagret uten bruker.
    if (status === "SUBMITTED" && form.category === "WELLBEING" && session.user.id) {
      await prisma.wellbeingRoundRecipient.updateMany({
        where: {
          userId: session.user.id,
          status: "PENDING",
          round: {
            tenantId: sessionTenantId,
            formTemplateId: formId,
            status: "ACTIVE",
            ...(roundId ? { id: roundId } : {}),
          },
        },
        data: { status: "ANSWERED", answeredAt: new Date() },
      });
    }

    // AUTOMATISK VURDERING: Hvis dette er et WELLBEING-skjema
    if (status === "SUBMITTED" && form.category === "WELLBEING") {
      try {
        console.log(`🧠 [Wellbeing] Analyserer submission: ${submission.id}`);
        const analysis = await analyzeWellbeingSubmission(submission.id);
        
        console.log(`✅ [Wellbeing] Analyse ferdig:`, {
          overallScore: analysis.overallScore,
          riskLevel: analysis.riskLevel,
          requiresAction: analysis.requiresAction,
          riskId: analysis.riskId,
          measures: analysis.measures.length,
        });

        // Lagre analyse-resultatet i submission metadata
        await prisma.formSubmission.update({
          where: { id: submission.id },
          data: {
            metadata: JSON.stringify({
              ...JSON.parse(submission.metadata || "{}"),
              wellbeingAnalysis: {
                overallScore: analysis.overallScore,
                riskLevel: analysis.riskLevel,
                riskId: analysis.riskId,
                analyzedAt: new Date().toISOString(),
              }
            })
          }
        });
      } catch (error) {
        console.error("❌ [Wellbeing] Analyse feilet:", error);
        // Ikke la analyse-feil stoppe submission
      }
    }

    const incidentsCreated =
      status === "SUBMITTED" && "items" in incidentReports && incidentReports.items.length > 0
        ? await createIncidentsFromFormChecklist({
            tenantId: sessionTenantId,
            reporterId: session.user.id,
            formTitle: form.title,
            submissionNumber: submission.submissionNumber,
            projectId: selectedProjectId,
            items: incidentReports.items,
          })
        : 0;

    return NextResponse.json({ success: true, submission, incidentsCreated }, { status: 201 });
  } catch (error: any) {
    console.error("Submit form error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

