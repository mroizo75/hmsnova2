import type { PdfSection } from "@/lib/pdf-brand";
import { DLE_GRUPPER, DLE_PUNKTER, type DleEvidenceKind, type DlePunkt } from "@/lib/dle-intervju";

export type DleRoutineHit = {
  title: string;
  legalReference: string | null;
  status: string;
  lastReviewed: string;
};

export type DleEvidence = {
  routines: DleRoutineHit[];
  training: Record<"training-fse" | "training-first-aid" | "training-aus", string[][]>;
  incidents: string[][];
  incidentSummary: string;
  risks: string[][];
  sja: string[][];
  inspections: string[][];
  declarations: string[][];
};

const EVIDENCE_LABEL: Record<DleEvidenceKind, string> = {
  "training-fse": "Registrert FSE-opplæring",
  "training-first-aid": "Registrert førstehjelp",
  "training-aus": "Registrert opplæring i arbeid under spenning",
  incidents: "Registrerte hendelser siste 12 måneder",
  risks: "Registrerte risikoer",
  sja: "Registrerte sikker-jobb-analyser",
  inspections: "Registrerte kontroller siste 12 måneder",
  declarations: "Registrerte samsvarserklæringer",
};

export function findRoutinesForPunkt(punkt: DlePunkt, routines: DleRoutineHit[]): DleRoutineHit[] {
  if (punkt.routineTerms.length === 0) return [];
  return routines.filter((routine) => {
    const haystack = `${routine.title} ${routine.legalReference ?? ""}`.toLowerCase();
    return punkt.routineTerms.some((term) => haystack.includes(term.toLowerCase()));
  });
}

export function punktHarRegistrertDokumentasjon(punkt: DlePunkt, evidence: DleEvidence): boolean {
  if (punkt.siteOnly) return true;
  if (findRoutinesForPunkt(punkt, evidence.routines).length > 0) return true;
  return punkt.evidence.some((kind) => rowsFor(kind, evidence).length > 0);
}

export function buildDleReportSections(input: {
  evidence: DleEvidence;
}): PdfSection[] {
  const sections: PdfSection[] = [
    {
      title: "Slik er rapporten bygget",
      legalRef: "El-tilsynsloven §§ 3 og 5",
      content: [
        {
          type: "paragraph",
          text: "Rapporten følger DLEs intervjuliste for elektroinstallatør, i samme rekkefølge som skjemaet. Hvert punkt har spørsmålet DLE stiller, DLE-koden, gjeldende hjemmel og hvilken prosedyre i sikkerhetshåndboken som svarer på punktet.",
        },
        {
          type: "paragraph",
          text: "Der skjemaet bruker en paragraf som er flyttet eller opphevet, står gjeldende hjemmel under punktet. Registreringer fra HMS Nova vises der de finnes. Manglende treff betyr at dokumentasjonen ikke er registrert i systemet, ikke at kravet er oppfylt.",
        },
        {
          type: "alert",
          severity: "info",
          text: "Punkt 30, 30B og 30C er tillegg fra DLE hos Lnett og gjelder arbeid i Lnetts anlegg. Punkt 38 er DLEs stikkprøve i lokalene under besøket.",
        },
      ],
    },
  ];

  for (const gruppe of DLE_GRUPPER) {
    const punkter = DLE_PUNKTER.filter((punkt) => punkt.gruppe === gruppe);
    for (const punkt of punkter) {
      sections.push(buildPunktSection(punkt, input.evidence));
    }
  }

  const mangler = DLE_PUNKTER.filter(
    (punkt) => !punkt.siteOnly && !punktHarRegistrertDokumentasjon(punkt, input.evidence),
  );
  sections.push({
    title: "Ikke registrert i HMS Nova",
    content: [
      mangler.length === 0
        ? {
            type: "paragraph",
            text: "Alle dokumentpunktene har minst én registrert rutine, opplæring, risiko, hendelse, sikker-jobb-analyse eller kontroll i HMS Nova. DLE vurderer innholdet. Registrering alene er ikke samsvar.",
          }
        : {
            type: "table",
            headers: ["Punkt", "Det DLE spør om", "Prosedyre som skal kunne vises"],
            rows: mangler.map((punkt) => [
              punkt.id,
              punkt.title,
              punkt.handbooks.length > 0
                ? punkt.handbooks
                    .map((handbook) => `${handbook.book} ${handbook.punkt} (${handbook.documentId})`)
                    .join("; ")
                : "–",
            ]),
          },
    ],
  });

  return sections;
}

function buildPunktSection(punkt: DlePunkt, evidence: DleEvidence): PdfSection {
  const content: PdfSection["content"] = [
    { type: "paragraph", text: punkt.question },
    {
      type: "keyvalue",
      pairs: [
        ["DLE-kode", punkt.dleCode],
        ["Gjeldende hjemmel", punkt.legalRef],
      ],
    },
  ];

  if (punkt.legalNote) {
    content.push({ type: "alert", severity: "info", text: punkt.legalNote });
  }
  if (punkt.scopeNote) {
    content.push({ type: "alert", severity: "warning", text: punkt.scopeNote });
  }
  if (punkt.checks.length > 0) {
    content.push({
      type: "paragraph",
      text: `Det DLE ber om å se: ${punkt.checks.join(". ")}.`,
    });
  }
  if (punkt.handbooks.length > 0) {
    content.push({
      type: "table",
      headers: ["Håndbok", "Punkt", "Dokument-ID", "Prosedyre"],
      rows: punkt.handbooks.map((handbook) => [
        handbook.book,
        handbook.punkt,
        handbook.documentId,
        handbook.title,
      ]),
    });
  }

  const routines = findRoutinesForPunkt(punkt, evidence.routines);
  if (routines.length > 0) {
    content.push({
      type: "table",
      headers: ["Registrert rutine", "Hjemmel i rutinen", "Status", "Sist gjennomgått"],
      rows: routines.map((routine) => [
        routine.title,
        routine.legalReference ?? "–",
        routine.status,
        routine.lastReviewed,
      ]),
    });
  }

  for (const kind of punkt.evidence) {
    const rows = rowsFor(kind, evidence);
    if (kind === "incidents") {
      content.push({ type: "paragraph", text: evidence.incidentSummary });
    }
    if (rows.length === 0) continue;
    const headers = headersFor(kind);
    content.push({
      type: "table",
      headers: [EVIDENCE_LABEL[kind], ...headers.slice(1)],
      rows,
    });
  }

  if (!punkt.siteOnly && !punktHarRegistrertDokumentasjon(punkt, evidence)) {
    content.push({
      type: "alert",
      severity: "warning",
      text: "Ingen treff i HMS Nova på dette punktet. Ta med prosedyren fra sikkerhetshåndboken.",
    });
  }

  return {
    title: `${punkt.id}. ${punkt.title}`,
    legalRef: punkt.legalRef,
    content,
  };
}

function rowsFor(kind: DleEvidenceKind, evidence: DleEvidence): string[][] {
  if (kind === "training-fse" || kind === "training-first-aid" || kind === "training-aus") {
    return evidence.training[kind];
  }
  if (kind === "incidents") return evidence.incidents;
  if (kind === "risks") return evidence.risks;
  if (kind === "sja") return evidence.sja;
  if (kind === "declarations") return evidence.declarations;
  return evidence.inspections;
}

function headersFor(kind: DleEvidenceKind): string[] {
  if (kind === "training-fse" || kind === "training-first-aid" || kind === "training-aus") {
    return ["Opplæring", "Person", "Fullført", "Gyldig til"];
  }
  if (kind === "incidents") return ["Hendelse", "Type", "Status", "Dato"];
  if (kind === "risks") return ["Risiko", "Score", "Status"];
  if (kind === "sja") return ["Analyse", "Arbeidsmetode", "Dato", "Status"];
  if (kind === "declarations") return ["Erklæring", "Utførende", "Arbeid utført", "Registrert"];
  return ["Kontroll", "Type", "Status", "Gjennomført"];
}
