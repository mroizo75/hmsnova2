import { prisma } from "@/lib/db";
import { notifyCreatedIncident, resolveIncidentDepartmentId } from "@/lib/incident-notification-routing.server";
import { generateSequenceNumber } from "@/lib/sequence";
import type { FormDeviationReportItem } from "@/lib/form-deviation-answer";

/**
 * Oppretter avvik fra en sjekkliste utfylt som skjema.
 * Internkontrollforskriften § 5: avvik skal registreres og følges opp.
 * ISO 9001:2015 kap. 10.2: avvik og korrigerende tiltak.
 */
export async function createIncidentsFromFormChecklist(input: {
  tenantId: string;
  reporterId: string;
  formTitle: string;
  submissionNumber: string | null;
  projectId: string | null;
  items: FormDeviationReportItem[];
}): Promise<number> {
  const year = new Date().getFullYear();
  let created = 0;

  const departmentId = await resolveIncidentDepartmentId(input.tenantId, input.reporterId, null);

  for (const item of input.items) {
    const avviksnummer = await generateSequenceNumber(input.tenantId, "AVVIK", year);
    const reference = input.submissionNumber ? ` (${input.submissionNumber})` : "";
    const incident = await prisma.incident.create({
      data: {
        tenantId: input.tenantId,
        avviksnummer,
        type: "AVVIK",
        title: item.label.slice(0, 180),
        description: [
          `Meldt fra skjema «${input.formTitle}»${reference}.`,
          `Svar: ${item.answer}.`,
          "",
          item.comment,
        ].join("\n"),
        occurredAt: new Date(),
        reportedBy: input.reporterId,
        projectId: input.projectId,
        departmentId,
        source: "FORM",
        stage: "REPORTED",
      },
    });
    await notifyCreatedIncident({
      tenantId: input.tenantId,
      reporterId: input.reporterId,
      incidentId: incident.id,
      title: incident.title,
      projectId: input.projectId,
    });
    created += 1;
  }

  return created;
}
