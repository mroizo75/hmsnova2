import { prisma } from "@/lib/db";
import { generateSequenceNumber } from "@/lib/sequence";
import { inheritedInspectionProjectId } from "@/features/inspections/lib/inspection-project";
import {
  notifyCreatedIncident,
  resolveIncidentDepartmentId,
} from "@/lib/incident-notification-routing.server";

interface InspectionIncidentSource {
  id: string;
  tenantId: string;
  title: string;
  location: string | null;
  projectId: string | null;
}

interface FindingIncidentSource {
  id: string;
  title: string;
  description: string;
  severity: number | null;
  location: string | null;
}

export async function createIncidentFromInspectionFinding(input: {
  inspection: InspectionIncidentSource;
  finding: FindingIncidentSource;
  reporterId: string;
  fieldLabel?: string | null;
  answer?: string | null;
  drawingNumber?: string | null;
}): Promise<{ id: string; title: string; avviksnummer: string | null }> {
  const occurredAt = new Date();
  const avviksnummer = await generateSequenceNumber(
    input.inspection.tenantId,
    "AVVIK",
    occurredAt.getFullYear(),
  );
  const inspectionContext = `Kilde: Vernerunde "${input.inspection.title}"`;
  const drawingContext = input.drawingNumber ? `\nTegning: ${input.drawingNumber}` : "";
  const fieldContext = input.fieldLabel ? `\nSjekkpunkt: ${input.fieldLabel}` : "";
  const answerContext = input.answer ? `\nSvar i skjema: ${input.answer}` : "";
  const locationContext =
    !input.fieldLabel && input.finding.location
      ? `\nLokasjon i funn: ${input.finding.location}`
      : "";
  const incidentDescription = `${inspectionContext}${drawingContext}${fieldContext}${answerContext}${locationContext}\n\n${input.finding.description}`;

  const departmentId = await resolveIncidentDepartmentId(
    input.inspection.tenantId,
    input.reporterId,
    null,
  );
  const incident = await prisma.incident.create({
    data: {
      tenantId: input.inspection.tenantId,
      avviksnummer,
      type: "AVVIK",
      title: `[Vernerunde] ${input.finding.title}`,
      description: incidentDescription,
      severity: input.finding.severity,
      occurredAt,
      reportedBy: input.reporterId,
      location: input.finding.location || input.inspection.location || null,
      projectId: inheritedInspectionProjectId(input.inspection.projectId),
      departmentId,
    },
  });

  await prisma.inspectionFinding.update({
    where: { id: input.finding.id },
    data: { linkedIncidentId: incident.id },
  });

  await prisma.drawingPin.updateMany({
    where: {
      tenantId: input.inspection.tenantId,
      sourceType: "INSPECTION_FINDING",
      sourceId: input.finding.id,
      incidentId: null,
    },
    data: { incidentId: incident.id },
  });

  await notifyCreatedIncident({
    tenantId: input.inspection.tenantId,
    reporterId: input.reporterId,
    incidentId: incident.id,
    title: incident.title,
  });

  return {
    id: incident.id,
    title: incident.title,
    avviksnummer: incident.avviksnummer,
  };
}
