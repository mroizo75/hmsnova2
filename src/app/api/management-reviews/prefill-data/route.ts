import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateEnvironmentReviewSummary } from "@/lib/environment-iso14001";
import { managementReviewPeriod } from "@/lib/management-review-period";
import { ANNUAL_HMS_PLAN_STEPS } from "@/lib/annual-hms-plan-steps";
import { calculateProgress } from "@/features/goals/schemas/goal.schema";

export const dynamic = "force-dynamic";

// GET /api/management-reviews/prefill-data - Hent data for forhåndsutfylling
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantId = session.user.tenantId;

    const { searchParams } = new URL(req.url);
    const reviewDateParam = searchParams.get("reviewDate");
    const parsedReviewDate = reviewDateParam ? new Date(reviewDateParam) : new Date();
    const reviewDate = Number.isNaN(parsedReviewDate.getTime()) ? new Date() : parsedReviewDate;
    const period = managementReviewPeriod(reviewDate);
    const startDate = period.from;
    const endDate = period.to;

    // Parallell henting av alle data
    const [
      goals,
      incidents,
      risks,
      audits,
      inspections,
      trainings,
      measures,
      aspects,
      measurements,
      environmentGoals,
      ruhReports,
      sjaAnalyses,
      fireDrills,
      chemicals,
      exposures,
      mocCases,
      checklistRuns,
      wellbeingRounds,
    ] = await Promise.all([
      // HMS-mål
      db.goal.findMany({
        where: { tenantId },
        include: {
          measurements: {
            orderBy: { measurementDate: "desc" },
            take: 5,
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      // Hendelser og avvik
      db.incident.findMany({
        where: {
          tenantId,
          occurredAt: { gte: startDate, lte: endDate },
        },
        orderBy: { occurredAt: "desc" },
      }),

      // Risikovurderinger
      db.risk.findMany({
        where: { tenantId },
        orderBy: { updatedAt: "desc" },
      }),

      // Revisjoner
      db.audit.findMany({
        where: {
          tenantId,
          scheduledDate: { gte: startDate, lte: endDate },
        },
        include: {
          findings: true,
        },
        orderBy: { scheduledDate: "desc" },
      }),

      // Inspeksjoner/Vernerunder
      db.inspection.findMany({
        where: {
          tenantId,
          scheduledDate: { gte: startDate, lte: endDate },
        },
        include: {
          findings: true,
        },
        orderBy: { scheduledDate: "desc" },
      }),

      // Opplæring
      db.training.findMany({
        where: {
          tenantId,
          completedAt: { gte: startDate, lte: endDate },
        },
        orderBy: { completedAt: "desc" },
      }),

      // Tiltak
      db.measure.findMany({
        where: {
          tenantId,
          createdAt: { gte: startDate, lte: endDate },
        },
        orderBy: { createdAt: "desc" },
      }),

      db.environmentalAspect.findMany({
        where: { tenantId },
        select: {
          title: true,
          category: true,
          significanceScore: true,
          status: true,
          contextClimate: true,
          contextBiodiversity: true,
          contextResources: true,
          contextPollution: true,
        },
      }),

      db.environmentalMeasurement.findMany({
        where: {
          tenantId,
          measurementDate: { gte: startDate, lte: endDate },
        },
        select: { status: true, parameter: true },
      }),

      db.goal.findMany({
        where: { tenantId, category: "ENVIRONMENT" },
        select: {
          title: true,
          status: true,
          targetValue: true,
          currentValue: true,
          baseline: true,
          unit: true,
        },
        orderBy: { createdAt: "desc" },
      }),

      db.ruhReport.findMany({
        where: { tenantId, occurredAt: { gte: startDate, lte: endDate } },
        select: { category: true, status: true, injuryOccurred: true },
      }),
      db.sjaAnalysis.findMany({
        where: { tenantId, plannedDate: { gte: startDate, lte: endDate } },
        select: { status: true, conclusion: true },
      }),
      db.fireDrill.findMany({
        where: { tenantId, plannedDate: { gte: startDate, lte: endDate } },
        select: { status: true, drillType: true },
      }),
      db.chemical.findMany({
        where: { tenantId, status: "ACTIVE" },
        select: { nextReviewDate: true, sdsKey: true },
      }),
      db.exposureRegister.findMany({
        where: { tenantId, status: "ACTIVE" },
        select: { id: true },
      }),
      db.managementOfChange.findMany({
        where: { tenantId, createdAt: { gte: startDate, lte: endDate } },
        select: { status: true },
      }),
      db.checklistRun.findMany({
        where: { tenantId, submittedAt: { gte: startDate, lte: endDate } },
        select: { deviationCount: true },
      }),
      db.wellbeingRound.findMany({
        where: { tenantId, createdAt: { gte: startDate, lte: endDate } },
        select: { status: true, title: true },
      }),
    ]);

    const planRows = await db.hmsAnnualPlanCompletion.findMany({
      where: { tenantId, year: period.year },
      select: { stepKey: true, status: true },
    });
    const annualPlanSummary = generateAnnualPlanSummary(period.year, planRows);

    // Generer tekst for HMS-mål
    const hmsGoalsReview = generateGoalsReview(goals);

    // Generer tekst for hendelser
    const feedbackRows = await db.customerFeedback.findMany({
      where: {
        tenantId,
        rating: { not: null },
        feedbackDate: { gte: startDate, lte: endDate },
      },
      select: { rating: true },
    });
    const rated = feedbackRows.flatMap((row) => (typeof row.rating === "number" ? [row.rating] : []));
    const satisfactionAverage = rated.length
      ? Math.round((rated.reduce((sum, value) => sum + value, 0) / rated.length) * 10) / 10
      : null;
    const satisfactionText = satisfactionAverage === null
      ? "Ingen kundevurderinger er innhentet i perioden (ISO 9001 pkt. 9.1.2)."
      : `Kundetilfredshet i perioden: snitt ${satisfactionAverage} av 5, basert på ${rated.length} vurderinger (ISO 9001 pkt. 9.1.2).`;

    const ruhOpen = ruhReports.filter((row) => row.status !== "COMPLETED").length;
    const ruhInjuries = ruhReports.filter((row) => row.injuryOccurred).length;
    const sjaApproved = sjaAnalyses.filter((row) => row.conclusion === "APPROVED" || row.conclusion === "CONDITIONAL").length;
    const drillsDone = fireDrills.filter((row) => row.status === "COMPLETED" || row.status === "EVALUATED").length;
    const chemicalsDue = chemicals.filter((row) => row.nextReviewDate && row.nextReviewDate < endDate).length;
    const chemicalsMissingSds = chemicals.filter((row) => !row.sdsKey).length;
    const mocOpen = mocCases.filter((row) => row.status !== "CLOSED" && row.status !== "CANCELLED" && row.status !== "REJECTED").length;
    const checklistDeviations = checklistRuns.reduce((sum, row) => sum + row.deviationCount, 0);
    const openWellbeing = wellbeingRounds.filter((row) => row.status === "ACTIVE").length;

    const incidentStatistics = [
      `Periode: ${period.label}.`,
      "",
      generateIncidentStatistics(incidents),
      satisfactionText,
      "",
      "## Øvrige hendelseskilder",
      `RUH i perioden: ${ruhReports.length}, herav ${ruhInjuries} med personskade og ${ruhOpen} ikke fullført. AML § 5-1.`,
      `Sjekklisteavvik i perioden: ${checklistDeviations}.`,
      `Åpne psykososiale runder: ${openWellbeing}. AML § 4-3.`,
    ].join("\n");

    // Generer tekst for risikovurderinger
    const riskReview = [
      generateRiskReview(risks),
      "",
      "## SJA, kjemikalier og endringer",
      `SJA i perioden: ${sjaAnalyses.length}, godkjent eller vilkårlig godkjent: ${sjaApproved}.`,
      `Aktive kjemikalier: ${chemicals.length}, mangler SDS: ${chemicalsMissingSds}, SDS til revisjon: ${chemicalsDue}.`,
      `Aktive eksponeringsregister: ${exposures.length}.`,
      `MOC i perioden: ${mocCases.length}, fortsatt åpne: ${mocOpen}.`,
    ].join("\n");

    // Generer tekst for revisjoner
    const auditResults = [
      generateAuditResults(audits, inspections),
      "",
      `Brannøvelser i perioden: ${fireDrills.length}, gjennomført eller evaluert: ${drillsDone}. Forskrift om brannforebygging § 12.`,
    ].join("\n");

    // Generer tekst for opplæring
    const trainingStatus = generateTrainingStatus(trainings);

    const wellbeingSummary = [
      `Psykososiale runder i perioden: ${wellbeingRounds.length}.`,
      `Aktive runder: ${openWellbeing}.`,
      "AML § 4-3: krav, emosjonelle krav, arbeidsmengde og støtte skal kartlegges.",
    ].join("\n");
    const environmentSummary = generateEnvironmentReviewSummary({
      aspects,
      measurements,
      environmentIncidents: incidents
        .filter((incident) => incident.type === "MILJO")
        .map((incident) => ({ title: incident.title, status: incident.status })),
      environmentGoals,
    });

    return NextResponse.json({
      data: {
        periodLabel: period.label,
        annualPlanSummary,
        hmsGoalsReview,
        incidentStatistics,
        riskReview,
        auditResults,
        trainingStatus,
        wellbeingSummary,
        environmentSummary,
        // Raw data for evt. videre prosessering
        raw: {
          goals,
          incidents,
          risks,
          audits,
          inspections,
          trainings,
          measures,
          aspects,
          measurements,
          environmentGoals,
        },
      },
    });
  } catch (error: any) {
    console.error("[MANAGEMENT_REVIEWS_PREFILL_GET]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Generer tekst for HMS-mål
function generateAnnualPlanSummary(
  year: number,
  rows: { stepKey: string; status: "COMPLETED" | "NOT_RELEVANT" | "NOT_USED" }[]
): string {
  const byKey = new Map(rows.map((row) => [row.stepKey, row.status]));
  const completed = ANNUAL_HMS_PLAN_STEPS.filter((step) => byKey.get(step.key) === "COMPLETED").length;
  const notRelevant = ANNUAL_HMS_PLAN_STEPS.filter((step) => byKey.get(step.key) === "NOT_RELEVANT").length;
  const notUsed = ANNUAL_HMS_PLAN_STEPS.filter((step) => byKey.get(step.key) === "NOT_USED").length;
  const open = ANNUAL_HMS_PLAN_STEPS.filter((step) => !byKey.has(step.key));
  let text = `## HMS-årshjul ${year}\n\n`;
  text += `Gjennomført: ${completed}. Ikke relevant: ${notRelevant}. Brukes ikke: ${notUsed}. Åpne: ${open.length}.\n`;
  if (open.length > 0) {
    text += `\nÅpne punkt som skal avklares innen 31.12.${year}:\n`;
    for (const step of open) {
      text += `- ${step.order}. ${step.title}\n`;
    }
  } else {
    text += `\nAlle punktene i årshjulet er avklart.\n`;
  }
  return text;
}

function generateGoalsReview(goals: any[]): string {
  if (goals.length === 0) {
    return "Ingen HMS-mål er registrert i perioden.\n\n⚠️ ANBEFALING: Sett opp målbare HMS-mål for neste periode.";
  }

  let text = `## HMS-mål og måloppnåelse\n\n`;
  text += `Totalt antall mål: ${goals.length}\n\n`;

  goals.forEach((goal, index) => {
    text += `### ${index + 1}. ${goal.title}\n`;
    text += `- Type: ${goal.type}\n`;
    text += `- Mål: ${goal.targetValue} ${goal.unit}\n`;
    text += `- Status: ${goal.status}\n`;
    text += `- Startdato: ${new Date(goal.startDate).toLocaleDateString("nb-NO")}\n`;
    text += `- Sluttdato: ${new Date(goal.endDate).toLocaleDateString("nb-NO")}\n`;

    if (goal.measurements && goal.measurements.length > 0) {
      const latest = goal.measurements[0];
      text += `- Siste måling: ${latest.value} ${goal.unit} (${new Date(latest.measurementDate).toLocaleDateString("nb-NO")})\n`;
      
      const progress = calculateProgress(
        Number(latest.value),
        goal.targetValue ?? null,
        goal.baseline ?? null
      );
      text += `- Måloppnåelse: ${progress}%\n`;
    } else {
      text += `- ⚠️ Ingen målinger registrert\n`;
    }

    text += `\n`;
  });

  // Oppsummering
  const completedGoals = goals.filter(g => g.status === "COMPLETED").length;
  const inProgressGoals = goals.filter(g => g.status === "IN_PROGRESS").length;
  const notStartedGoals = goals.filter(g => g.status === "NOT_STARTED").length;

  text += `\n### Oppsummering\n`;
  text += `- ✅ Fullført: ${completedGoals}\n`;
  text += `- 🔄 Pågående: ${inProgressGoals}\n`;
  text += `- ⏸️ Ikke startet: ${notStartedGoals}\n`;

  return text;
}

// Generer tekst for hendelser
function generateIncidentStatistics(incidents: any[]): string {
  if (incidents.length === 0) {
    return "Ingen hendelser eller avvik registrert i perioden.\n\n✅ Dette er positivt, men sørg for at ansatte vet hvordan de rapporterer hendelser.";
  }

  let text = `## Hendelser og avvik\n\n`;
  text += `Totalt antall hendelser: ${incidents.length}\n\n`;

  const types: Record<string, number> = {
    ULYKKE: 0,
    NESTEN: 0,
    FARLIG_SITUASJON: 0,
    YRKESSYKDOM: 0,
    AVVIK: 0,
    MILJO: 0,
    KVALITET: 0,
    CUSTOMER: 0,
    HMS: 0,
  };

  incidents.forEach((incident) => {
    const t = incident.type as string;
    if (t in types) {
      types[t]++;
    }
  });

  text += `### Hendelser per type\n`;
  text += `- 🚨 Ulykker: ${types.ULYKKE}\n`;
  text += `- ⚠️ Nestenulykker: ${types.NESTEN}\n`;
  text += `- 👁️ Farlige situasjoner: ${types.FARLIG_SITUASJON}\n`;
  text += `- 🏥 Yrkessykdom: ${types.YRKESSYKDOM}\n`;
  text += `- 📋 Avvik: ${types.AVVIK}\n`;
  text += `- 🌿 Miljøavvik: ${types.MILJO}\n`;
  text += `- 📐 Kvalitetsavvik: ${types.KVALITET}\n`;
  text += `- 💬 Kundeklager: ${types.CUSTOMER}\n\n`;

  // Gruppér etter alvorlighetsgrad (1-5, null = ikke vurdert av leder ennå)
  const severities = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    CRITICAL: 0,
    NOT_ASSESSED: 0,
  };

  incidents.forEach((incident) => {
    if (incident.severity === null || incident.severity === undefined) {
      severities.NOT_ASSESSED++;
    } else if (incident.severity >= 5) {
      severities.CRITICAL++;
    } else if (incident.severity === 4) {
      severities.HIGH++;
    } else if (incident.severity === 3) {
      severities.MEDIUM++;
    } else {
      severities.LOW++;
    }
  });

  text += `### Alvorlighetsgrad\n`;
  text += `- 🟢 Lav: ${severities.LOW}\n`;
  text += `- 🟡 Middels: ${severities.MEDIUM}\n`;
  text += `- 🟠 Høy: ${severities.HIGH}\n`;
  text += `- 🔴 Kritisk: ${severities.CRITICAL}\n`;
  text += `- ⚪ Ikke vurdert: ${severities.NOT_ASSESSED}\n\n`;

  const statuses: Record<string, number> = {
    OPEN: 0,
    INVESTIGATING: 0,
    ACTION_TAKEN: 0,
    CLOSED: 0,
  };

  incidents.forEach((incident) => {
    const s = incident.status as string;
    if (s in statuses) {
      statuses[s]++;
    }
  });

  text += `### Status\n`;
  text += `- 📂 Åpne: ${statuses.OPEN}\n`;
  text += `- 🔍 Under etterforskning: ${statuses.INVESTIGATING}\n`;
  text += `- 🔧 Tiltak iverksatt: ${statuses.ACTION_TAKEN}\n`;
  text += `- ✅ Lukket: ${statuses.CLOSED}\n\n`;

  // Hendelser med etterforskning
  const investigated = incidents.filter(i => i.rootCause && i.rootCause.trim().length > 0).length;
  text += `### Etterforskning\n`;
  text += `- ${investigated} av ${incidents.length} hendelser har gjennomført etterforskning (${((investigated / incidents.length) * 100).toFixed(0)}%)\n\n`;

  const openCount = statuses.OPEN + statuses.INVESTIGATING + statuses.ACTION_TAKEN;
  if (openCount > 0) {
    text += `⚠️ PÅKREVD OPPFØLGING: ${openCount} hendelser er ikke lukket.\n`;
  }

  if (types.ULYKKE > 0) {
    text += `⚠️ VIKTIG: ${types.ULYKKE} ulykker er registrert (AML § 5-2). Sørg for grundig rotårsaksanalyse og korrigerende tiltak.\n`;
  }

  if (types.YRKESSYKDOM > 0) {
    text += `⚠️ VIKTIG: ${types.YRKESSYKDOM} yrkessykdommer er registrert (AML § 5-1, § 5-3). Disse skal meldes til Arbeidstilsynet.\n`;
  }

  return text;
}

// Generer tekst for risikovurderinger
function generateRiskReview(risks: any[]): string {
  if (risks.length === 0) {
    return "Ingen risikovurderinger er registrert.\n\n🚨 KRITISK: Risikovurdering er lovpålagt (Arbeidsmiljøloven § 3-1). Dette må gjøres umiddelbart.";
  }

  let text = `## Risikovurderinger\n\n`;
  text += `Totalt antall registrerte risikoer: ${risks.length}\n\n`;

  // Gruppér etter risikonivå
  const riskLevels = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    CRITICAL: 0,
  };

  risks.forEach((risk) => {
    const score = risk.probability * risk.consequence;
    if (score <= 4) riskLevels.LOW++;
    else if (score <= 9) riskLevels.MEDIUM++;
    else if (score <= 16) riskLevels.HIGH++;
    else riskLevels.CRITICAL++;
  });

  text += `### Risikonivå (5x5 matrise)\n`;
  text += `- 🟢 Lav risiko (1-4): ${riskLevels.LOW}\n`;
  text += `- 🟡 Middels risiko (5-9): ${riskLevels.MEDIUM}\n`;
  text += `- 🟠 Høy risiko (10-16): ${riskLevels.HIGH}\n`;
  text += `- 🔴 Kritisk risiko (17-25): ${riskLevels.CRITICAL}\n\n`;

  // Risikoer med tiltak
  const withMeasures = risks.filter(r => r.proposedMeasures && r.proposedMeasures.trim().length > 0).length;
  text += `### Tiltak\n`;
  text += `- ${withMeasures} av ${risks.length} risikoer har foreslåtte tiltak (${((withMeasures / risks.length) * 100).toFixed(0)}%)\n\n`;

  // Risikoer med høy/kritisk score som mangler tiltak
  const highRisksWithoutMeasures = risks.filter(r => {
    const score = r.probability * r.consequence;
    return score >= 10 && (!r.proposedMeasures || r.proposedMeasures.trim().length === 0);
  });

  if (highRisksWithoutMeasures.length > 0) {
    text += `🚨 KRITISK: ${highRisksWithoutMeasures.length} høyrisiko/kritiske risikoer mangler tiltak:\n`;
    highRisksWithoutMeasures.slice(0, 5).forEach(r => {
      text += `  - ${r.hazard} (Score: ${r.probability * r.consequence})\n`;
    });
    text += `\n`;
  }

  // Gamle risikovurderinger (ikke oppdatert siste 12 mnd)
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const outdatedRisks = risks.filter(r => new Date(r.updatedAt) < oneYearAgo);

  if (outdatedRisks.length > 0) {
    text += `⚠️ ANBEFALING: ${outdatedRisks.length} risikovurderinger er ikke oppdatert siste 12 måneder. Disse bør gjennomgås.\n`;
  }

  return text;
}

// Generer tekst for revisjoner
function generateAuditResults(audits: any[], inspections: any[]): string {
  let text = `## Revisjoner og inspeksjoner\n\n`;

  // Revisjoner
  if (audits.length === 0) {
    text += `⚠️ Ingen revisjoner gjennomført i perioden.\n`;
    text += `ISO 9001 krever minimum én internrevisjon per år.\n\n`;
  } else {
    text += `### Revisjoner\n`;
    text += `Totalt antall revisjoner: ${audits.length}\n\n`;

    const auditStatuses = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
    };

    let totalFindings = 0;
    let criticalFindings = 0;

    audits.forEach((audit) => {
      if (audit.status in auditStatuses) {
        auditStatuses[audit.status as keyof typeof auditStatuses]++;
      }
      if (audit.findings) {
        totalFindings += audit.findings.length;
        criticalFindings += audit.findings.filter((f: any) => f.severity === "MAJOR" || f.severity === "CRITICAL").length;
      }
    });

    text += `Status:\n`;
    text += `- Planlagt: ${auditStatuses.PLANNED}\n`;
    text += `- Pågående: ${auditStatuses.IN_PROGRESS}\n`;
    text += `- Fullført: ${auditStatuses.COMPLETED}\n\n`;

    text += `Funn:\n`;
    text += `- Totalt antall funn: ${totalFindings}\n`;
    text += `- Kritiske/alvorlige funn: ${criticalFindings}\n\n`;

    if (criticalFindings > 0) {
      text += `🚨 PÅKREVD OPPFØLGING: ${criticalFindings} kritiske/alvorlige funn må følges opp.\n\n`;
    }
  }

  // Inspeksjoner/Vernerunder
  if (inspections.length === 0) {
    text += `### Vernerunder/Inspeksjoner\n`;
    text += `⚠️ Ingen vernerunder gjennomført i perioden.\n`;
    text += `Arbeidsmiljøloven krever regelmessige vernerunder.\n\n`;
  } else {
    text += `### Vernerunder/Inspeksjoner\n`;
    text += `Totalt antall inspeksjoner: ${inspections.length}\n\n`;

    const inspectionStatuses = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
    };

    let totalInspectionFindings = 0;
    let criticalInspectionFindings = 0;

    inspections.forEach((inspection) => {
      if (inspection.status in inspectionStatuses) {
        inspectionStatuses[inspection.status as keyof typeof inspectionStatuses]++;
      }
      if (inspection.findings) {
        totalInspectionFindings += inspection.findings.length;
        criticalInspectionFindings += inspection.findings.filter((f: any) => f.severity === "HIGH" || f.severity === "CRITICAL").length;
      }
    });

    text += `Status:\n`;
    text += `- Planlagt: ${inspectionStatuses.PLANNED}\n`;
    text += `- Pågående: ${inspectionStatuses.IN_PROGRESS}\n`;
    text += `- Fullført: ${inspectionStatuses.COMPLETED}\n\n`;

    text += `Funn:\n`;
    text += `- Totalt antall funn: ${totalInspectionFindings}\n`;
    text += `- Kritiske/høy alvorlighetsgrad: ${criticalInspectionFindings}\n\n`;

    if (criticalInspectionFindings > 0) {
      text += `⚠️ VIKTIG: ${criticalInspectionFindings} kritiske funn fra vernerunder må følges opp.\n`;
    }
  }

  return text;
}

// Generer tekst for opplæring
function generateTrainingStatus(trainings: any[]): string {
  if (trainings.length === 0) {
    return "Ingen opplæring er registrert i perioden.\n\n⚠️ ANBEFALING: Dokumenter all opplæring. Dette er viktig for compliance og ved tilsyn.";
  }

  let text = `## Opplæring og kompetanse\n\n`;
  text += `Totalt antall registrerte opplæringer: ${trainings.length}\n\n`;

  // Gruppér etter courseKey (type kurs)
  const courseTypes: { [key: string]: number } = {};
  trainings.forEach((training) => {
    const key = training.courseKey || "other";
    courseTypes[key] = (courseTypes[key] || 0) + 1;
  });

  text += `### Opplæring per type\n`;
  Object.entries(courseTypes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .forEach(([key, count]) => {
      text += `- ${key}: ${count}\n`;
    });
  text += `\n`;

  // Status basert på completedAt
  const completed = trainings.filter(t => t.completedAt).length;
  const notCompleted = trainings.length - completed;

  text += `### Status\n`;
  text += `- ✅ Gjennomført: ${completed}\n`;
  text += `- ⏳ Ikke gjennomført: ${notCompleted}\n\n`;

  // Opplæringer med utløpsdato
  const withExpiry = trainings.filter(t => t.validUntil);
  const now = new Date();
  const expired = withExpiry.filter(t => new Date(t.validUntil) < now).length;
  const expiringSoon = withExpiry.filter(t => {
    const expiryDate = new Date(t.validUntil);
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);
    return expiryDate >= now && expiryDate <= threeMonthsFromNow;
  }).length;

  if (withExpiry.length > 0) {
    text += `### Sertifikater med utløpsdato\n`;
    text += `- Totalt: ${withExpiry.length}\n`;
    text += `- ❌ Utløpt: ${expired}\n`;
    text += `- ⚠️ Utløper snart (3 mnd): ${expiringSoon}\n\n`;
  }

  // Obligatoriske kurs
  const required = trainings.filter(t => t.isRequired);
  if (required.length > 0) {
    text += `### Obligatoriske kurs\n`;
    text += `- ${required.length} av ${trainings.length} er markert som obligatoriske\n\n`;
  }

  // Evaluering av effektivitet (ISO 9001)
  const evaluated = trainings.filter(t => t.effectiveness && t.effectiveness.trim().length > 0).length;
  if (trainings.length > 0) {
    text += `### Effektivitetsevaluering (ISO 9001)\n`;
    text += `- ${evaluated} av ${trainings.length} opplæringer har effektivitetsevaluering (${((evaluated / trainings.length) * 100).toFixed(0)}%)\n\n`;
  }

  // Anbefalinger
  if (expired > 0) {
    text += `🚨 KRITISK: ${expired} sertifikater har utløpt og må fornyes.\n`;
  }

  if (expiringSoon > 0) {
    text += `⚠️ VIKTIG: ${expiringSoon} sertifikater utløper innen 3 måneder.\n`;
  }

  if (notCompleted > 0) {
    text += `📅 INFO: ${notCompleted} opplæringer er ikke fullført ennå.\n`;
  }

  if (evaluated < trainings.length * 0.5) {
    text += `⚠️ ANBEFALING: Kun ${((evaluated / trainings.length) * 100).toFixed(0)}% av opplæringene har effektivitetsevaluering. ISO 9001 krever dette.\n`;
  }

  return text;
}

