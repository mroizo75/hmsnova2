import ExcelJS from "exceljs";
import type { PdfReportConfig, PdfSection } from "@/lib/pdf-brand";
import { calculateRiskScore } from "@/features/risks/schemas/risk.schema";

/**
 * Utskrift av risikovurdering.
 * IK-HMS § 5 nr. 6: kartlegging, risikovurdering og tilhørende planer og tiltak.
 * IK-HMS § 5 nr. 3 og AML § 3-1 (1): hvem som deltok.
 */

const LEVEL_LABELS: Record<string, string> = {
  LOW: "Lav",
  MEDIUM: "Moderat",
  HIGH: "Høy",
  CRITICAL: "Kritisk",
};

const CATEGORY_LABELS: Record<string, string> = {
  PSYCHOSOCIAL: "Psykososialt",
  ERGONOMIC: "Ergonomisk",
  ORGANISATIONAL: "Organisatorisk",
  PHYSICAL: "Fysisk",
  SAFETY: "Sikkerhet",
  HEALTH: "Helse",
  OPERATIONAL: "Operasjonell",
  ENVIRONMENTAL: "Miljø",
  STRATEGIC: "Strategisk",
  LEGAL: "Juridisk",
  INFORMATION_SECURITY: "Informasjonssikkerhet",
};

const RISK_STATUS_LABELS: Record<string, string> = {
  OPEN: "Åpen",
  MITIGATING: "Under arbeid",
  ACCEPTED: "Akseptert",
  CLOSED: "Lukket",
};

const MEASURE_STATUS_LABELS: Record<string, string> = {
  PENDING: "Ikke startet",
  IN_PROGRESS: "Under arbeid",
  DONE: "Utført",
  OVERDUE: "Forfalt",
};

export type RiskAssessmentExportMeasure = {
  title: string;
  description: string | null;
  dueAt: Date | string | null;
  status: string;
  responsibleName: string | null;
};

export type RiskAssessmentExportRisk = {
  title: string;
  category: string;
  area: string | null;
  location: string | null;
  context: string;
  description: string | null;
  riskStatement: string | null;
  existingControls: string | null;
  likelihood: number;
  consequence: number;
  residualLikelihood: number | null;
  residualConsequence: number | null;
  status: string;
  assessmentDate: Date | string | null;
  nextReviewDate: Date | string | null;
  ownerName: string | null;
  measures: RiskAssessmentExportMeasure[];
};

export type RiskAssessmentExportInput = {
  title: string;
  assessmentYear: number;
  participants: string | null;
  projectName: string | null;
  approvedByName: string | null;
  approvedAt: Date | string | null;
  reviewedByName: string | null;
  reviewedAt: Date | string | null;
  risks: RiskAssessmentExportRisk[];
};

export type RiskAssessmentExportTenant = {
  name: string;
  orgNumber?: string | null;
  address?: string | null;
  logoUrl?: string | null;
};

const RISK_HEADERS = [
  "Nr",
  "Risiko",
  "Kategori",
  "Område",
  "Beskrivelse",
  "Mulig konsekvens",
  "S",
  "K",
  "Nivå",
  "Poeng",
  "Eksisterende tiltak",
  "S etter",
  "K etter",
  "Nivå etter",
  "Ansvarlig",
  "Status",
  "Vurderingsdato",
  "Neste gjennomgang",
] as const;

function text(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "–";
}

export function formatExportDate(value: Date | string | null | undefined): string {
  if (!value) return "–";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  return date.toLocaleDateString("nb-NO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function levelLabel(likelihood: number, consequence: number): string {
  const { level } = calculateRiskScore(likelihood, consequence);
  return LEVEL_LABELS[level] ?? level;
}

function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

function riskStatusLabel(status: string): string {
  return RISK_STATUS_LABELS[status] ?? status;
}

function measureStatusLabel(status: string): string {
  return MEASURE_STATUS_LABELS[status] ?? status;
}

function placeLabel(risk: RiskAssessmentExportRisk): string {
  const parts = [risk.area, risk.location].map((part) => part?.trim()).filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "–";
}

export function riskExportRows(risks: RiskAssessmentExportRisk[]): string[][] {
  return risks.map((risk, index) => {
    const { score } = calculateRiskScore(risk.likelihood, risk.consequence);
    const residual =
      risk.residualLikelihood != null && risk.residualConsequence != null
        ? {
            score: calculateRiskScore(risk.residualLikelihood, risk.residualConsequence).score,
            level: levelLabel(risk.residualLikelihood, risk.residualConsequence),
            likelihood: String(risk.residualLikelihood),
            consequence: String(risk.residualConsequence),
          }
        : null;

    return [
      String(index + 1),
      risk.title,
      categoryLabel(risk.category),
      placeLabel(risk),
      text(risk.description ?? risk.context),
      text(risk.riskStatement),
      String(risk.likelihood),
      String(risk.consequence),
      levelLabel(risk.likelihood, risk.consequence),
      String(score),
      text(risk.existingControls),
      residual?.likelihood ?? "–",
      residual?.consequence ?? "–",
      residual ? `${residual.level} (${residual.score})` : "–",
      text(risk.ownerName),
      riskStatusLabel(risk.status),
      formatExportDate(risk.assessmentDate),
      formatExportDate(risk.nextReviewDate),
    ];
  });
}

function measureLines(measures: RiskAssessmentExportMeasure[]): string {
  if (measures.length === 0) return "Ingen tiltak er registrert.";
  return measures
    .map((measure, index) => {
      const due = formatExportDate(measure.dueAt);
      const responsible = text(measure.responsibleName);
      const description = measure.description?.trim();
      const head = `${index + 1}. ${measure.title} (${measureStatusLabel(measure.status)}, frist ${due}, ansvarlig ${responsible})`;
      return description ? `${head}\n${description}` : head;
    })
    .join("\n\n");
}

export function buildRiskAssessmentPdfConfig(
  input: RiskAssessmentExportInput,
  tenant: RiskAssessmentExportTenant,
  generatedBy?: string,
): PdfReportConfig {
  const sections: PdfSection[] = [
    {
      title: "Grunnlagsopplysninger",
      legalRef: "IK-HMS § 5 nr. 3 og nr. 6, AML § 3-1",
      content: [
        {
          type: "keyvalue",
          pairs: [
            ["År", String(input.assessmentYear)],
            ["Prosjekt", text(input.projectName)],
            ["Deltakere", text(input.participants)],
            ["Godkjent av", text(input.approvedByName)],
            ["Godkjent", formatExportDate(input.approvedAt)],
            ["Gjennomgått av", text(input.reviewedByName)],
            ["Gjennomgått", formatExportDate(input.reviewedAt)],
            ["Antall risikopunkter", String(input.risks.length)],
          ],
        },
      ],
    },
  ];

  if (input.risks.length === 0) {
    sections.push({
      title: "Risikopunkter",
      legalRef: "IK-HMS § 5 nr. 6",
      content: [
        {
          type: "paragraph",
          text: "Ingen risikopunkter er registrert i denne vurderingen.",
        },
      ],
    });
  } else {
    sections.push({
      title: "Oversikt",
      legalRef: "IK-HMS § 5 nr. 6",
      content: [
        {
          type: "table",
          headers: ["Nr", "Risiko", "Kategori", "Nivå", "Etter tiltak", "Ansvarlig"],
          rows: input.risks.map((risk, index) => {
            const residual =
              risk.residualLikelihood != null && risk.residualConsequence != null
                ? levelLabel(risk.residualLikelihood, risk.residualConsequence)
                : "–";
            return [
              String(index + 1),
              risk.title,
              categoryLabel(risk.category),
              levelLabel(risk.likelihood, risk.consequence),
              residual,
              text(risk.ownerName),
            ];
          }),
        },
      ],
    });

    input.risks.forEach((risk, index) => {
      const { score } = calculateRiskScore(risk.likelihood, risk.consequence);
      sections.push({
        title: `${index + 1}. ${risk.title}`,
        legalRef: categoryLabel(risk.category),
        content: [
          {
            type: "keyvalue",
            pairs: [
              ["Område", placeLabel(risk)],
              ["Sannsynlighet", String(risk.likelihood)],
              ["Konsekvens", String(risk.consequence)],
              ["Nivå", `${levelLabel(risk.likelihood, risk.consequence)} (${score})`],
              [
                "Etter tiltak",
                risk.residualLikelihood != null && risk.residualConsequence != null
                  ? `${levelLabel(risk.residualLikelihood, risk.residualConsequence)} (S ${risk.residualLikelihood} × K ${risk.residualConsequence})`
                  : "–",
              ],
              ["Ansvarlig", text(risk.ownerName)],
              ["Status", riskStatusLabel(risk.status)],
              ["Vurderingsdato", formatExportDate(risk.assessmentDate)],
              ["Neste gjennomgang", formatExportDate(risk.nextReviewDate)],
            ],
          },
          { type: "paragraph", text: `Beskrivelse\n${text(risk.description ?? risk.context)}` },
          { type: "paragraph", text: `Mulig konsekvens\n${text(risk.riskStatement)}` },
          { type: "paragraph", text: `Eksisterende tiltak\n${text(risk.existingControls)}` },
          { type: "paragraph", text: `Planlagte tiltak\n${measureLines(risk.measures)}` },
        ],
      });
    });
  }

  return {
    type: "formal",
    reportLabel: "RISIKOVURDERING",
    title: input.title,
    subtitle: `${tenant.name} · ${input.assessmentYear}`,
    tenant,
    generatedBy,
    legalReference: "IK-HMS § 5 nr. 6, AML § 3-1",
    documentId: `RV-${input.assessmentYear}`,
    sections,
  };
}

export async function generateRiskAssessmentExcel(input: RiskAssessmentExportInput, companyName: string): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "HMS Nova";

  const sheet = workbook.addWorksheet("Risikovurdering");
  sheet.addRow([input.title]);
  sheet.addRow(["Virksomhet", companyName]);
  sheet.addRow(["År", input.assessmentYear]);
  sheet.addRow(["Prosjekt", text(input.projectName)]);
  sheet.addRow(["Deltakere", text(input.participants)]);
  sheet.addRow(["Godkjent av", text(input.approvedByName)]);
  sheet.addRow(["Godkjent", formatExportDate(input.approvedAt)]);
  sheet.addRow(["Gjennomgått av", text(input.reviewedByName)]);
  sheet.addRow(["Gjennomgått", formatExportDate(input.reviewedAt)]);
  sheet.addRow([]);
  sheet.getRow(1).font = { bold: true, size: 16 };

  const header = sheet.addRow([...RISK_HEADERS]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16A34A" } };

  const rows = riskExportRows(input.risks);
  if (rows.length === 0) {
    sheet.addRow(["Ingen risikopunkter er registrert."]);
  } else {
    for (const row of rows) sheet.addRow(row);
  }

  sheet.columns = [
    { width: 6 },
    { width: 32 },
    { width: 18 },
    { width: 22 },
    { width: 40 },
    { width: 32 },
    { width: 6 },
    { width: 6 },
    { width: 12 },
    { width: 8 },
    { width: 36 },
    { width: 10 },
    { width: 10 },
    { width: 16 },
    { width: 22 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
  ];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber < header.number) return;
    row.alignment = { wrapText: true, vertical: "top" };
  });
  sheet.views = [{ state: "frozen", ySplit: header.number }];

  const measures = workbook.addWorksheet("Tiltak");
  const measureHeader = measures.addRow([
    "Nr",
    "Risiko",
    "Tiltak",
    "Beskrivelse",
    "Ansvarlig",
    "Frist",
    "Status",
  ]);
  measureHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  measureHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16A34A" } };

  let measureCount = 0;
  input.risks.forEach((risk, index) => {
    for (const measure of risk.measures) {
      measureCount += 1;
      measures.addRow([
        index + 1,
        risk.title,
        measure.title,
        text(measure.description),
        text(measure.responsibleName),
        formatExportDate(measure.dueAt),
        measureStatusLabel(measure.status),
      ]);
    }
  });
  if (measureCount === 0) {
    measures.addRow(["Ingen tiltak er registrert."]);
  }
  measures.columns = [
    { width: 6 },
    { width: 32 },
    { width: 36 },
    { width: 40 },
    { width: 22 },
    { width: 14 },
    { width: 16 },
  ];
  measures.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    row.alignment = { wrapText: true, vertical: "top" };
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export function exportFileBaseName(title: string, year: number): string {
  const safe = title
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${safe || "Risikovurdering"}-${year}`;
}
