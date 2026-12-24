import type { FormTemplateLibraryEntry, FormTemplateLibraryFieldDef } from "@/lib/form-template-library";

function section(label: string): FormTemplateLibraryFieldDef {
  return { fieldType: "SECTION_HEADER", label, isRequired: false };
}

function textShort(label: string, required = false): FormTemplateLibraryFieldDef {
  return { fieldType: "TEXT", label, isRequired: required };
}

function textLong(label: string, required = false): FormTemplateLibraryFieldDef {
  return { fieldType: "TEXTAREA", label, isRequired: required };
}

function numberField(label: string, required = false): FormTemplateLibraryFieldDef {
  return { fieldType: "NUMBER", label, isRequired: required };
}

function dateField(label: string, required = false): FormTemplateLibraryFieldDef {
  return { fieldType: "DATE", label, isRequired: required };
}

function yesNo(label: string): FormTemplateLibraryFieldDef {
  return { fieldType: "RADIO", label, isRequired: true, options: ["Ja", "Nei", "Ikke relevant"] };
}

export interface EcoFormDefinition extends FormTemplateLibraryEntry {
  criterionIds: string[];
}

/** Skjemaer konsulenten gir bedriften for felleskriteriene som ikke allerede har en egen modul. */
export const ECO_LIGHTHOUSE_FORMS: EcoFormDefinition[] = [
  {
    title: "Miljøfyrtårn – ansvar, policy og vesentlige forhold",
    description: "Felleskriterier 2154, 2155 og 2156. To ansvarlige, skriftlig policy og oversikt over vesentlige miljøforhold.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2154", "2155", "2156"],
    fields: [
      section("Ansvar"),
      textShort("Første ansvarlige for klima, miljø og arbeidsmiljø", true),
      textShort("Andre ansvarlige for klima, miljø og arbeidsmiljø", true),
      section("Policy"),
      yesNo("Ledelsen har en skriftlig policy for klima, miljø og arbeidsmiljø"),
      textLong("Hvor policyen ligger, eller hva som mangler"),
      section("Vesentlige forhold"),
      textLong("Hva driften påvirker, og hva som er vesentlig", true),
    ],
  },
  {
    title: "Miljøfyrtårn – mål, tiltak og årlig evaluering",
    description: "Felleskriterier 2157 og 2162. Mål med frist, tiltak med ansvarlig, og ledelsens årlige evaluering.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2157", "2162"],
    fields: [
      section("Mål og tiltak"),
      textLong("Vesentlige forhold, mål med frist og tiltak med frist og ansvarlig", true),
      section("Årlig evaluering"),
      dateField("Dato for ledelsens evaluering", true),
      textLong("Hvordan arbeidet står mot målene", true),
    ],
  },
  {
    title: "Miljøfyrtårn – årlig klima- og miljødata",
    description: "Felleskriterium 2161. Fjorårets tall og gjennomførte tiltak, med frist 1. april. Innlevering til Stiftelsen skjer i LUMA.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2161"],
    fields: [
      numberField("År tallene gjelder", true),
      numberField("Energibruk, kWh", true),
      numberField("Avfall, kg", true),
      numberField("Restavfall, kg"),
      textLong("Gjennomførte tiltak i fjor", true),
      textLong("Hvordan tallene hentes, rutinen for innrapportering", true),
      yesNo("Tallene er eller skal registreres i LUMA innen 1. april"),
    ],
  },
  {
    title: "Miljøfyrtårn – informasjon til ansatte og styre",
    description: "Felleskriterier 2164 og 2166. Ansatte og styret skal orienteres minst én gang i året.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2164", "2166"],
    fields: [
      dateField("Dato ansatte ble informert", true),
      textLong("Hva ansatte fikk vite, og hvilke innspill som kom"),
      dateField("Dato styret ble orientert"),
      yesNo("Virksomheten har ikke styre"),
      textLong("Hva styret ble orientert om"),
    ],
  },
  {
    title: "Miljøfyrtårn – innkjøp og leverandører",
    description: "Felleskriterier 2167 og 2168. Innkjøpsrutine i bruk, og krav til vesentlige leverandører.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2167", "2168"],
    fields: [
      yesNo("Innkjøp som betyr noe tar hensyn til klima, miljø og arbeidsmiljø"),
      textLong("Hvor innkjøpsrutinen ligger, og at den er i bruk", true),
      textLong("Vesentlige leverandører og kravene som er stilt", true),
    ],
  },
  {
    title: "Miljøfyrtårn – avfall og ombruk",
    description: "Felleskriterier 2169 og 2170. Avfallssystem, ombruk og leietakere der det gjelder.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2169", "2170"],
    fields: [
      textLong("Hvilket avfall driften har, og hvordan det sorteres", true),
      yesNo("Det finnes en skriftlig avfalls- og ombruksinstruks"),
      textLong("Hvordan ombruk er lagt til rette"),
      yesNo("Virksomheten er byggeier og må legge til rette for leietakernes sortering"),
    ],
  },
  {
    title: "Miljøfyrtårn – reise til jobb og reiser i arbeidet",
    description: "Felleskriterier 2172 og 2247. Tilrettelegging for reise til jobb, og mål for jobbreiser.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2172", "2247"],
    fields: [
      textLong("Hvordan ansatte kan reise miljøvennlig til og fra jobb", true),
      textLong("Hvordan jobbreiser skjer i dag", true),
      textLong("Mål og tiltak for mer klimavennlige jobbreiser", true),
    ],
  },
  {
    title: "Miljøfyrtårn – energi",
    description: "Felleskriterium 2248. Energibruk, mål, tiltak og navngitt ansvarlig.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2248"],
    fields: [
      textShort("Ansvarlig for energi", true),
      textLong("Hva energien går til", true),
      textLong("Mål og tiltak for energibruk", true),
    ],
  },
  {
    title: "Miljøfyrtårn – naturmangfold og fremmede arter",
    description: "Felleskriterier 2146 og 2148. Uteområder og arter det er forbudt å spre. Uten uteområde merkes punktene ikke relevant.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2146", "2148"],
    fields: [
      yesNo("Virksomheten har eget uteområde"),
      textLong("Hvordan uteområdet ivaretar naturmangfold"),
      yesNo("Uteområdet er sjekket for arter det er forbudt å spre"),
      textLong("Funn og tiltak"),
    ],
  },
  {
    title: "Miljøfyrtårn – åpenhet og innspill",
    description: "Felleskriterier 2163 og 2165. Miljøarbeidet er synlig utad, og kunder kan gi innspill.",
    category: "CHECKLIST",
    industryScope: ["all"],
    requiresSignature: true,
    criterionIds: ["2163", "2165"],
    fields: [
      textLong("Hvor miljøarbeidet er synlig for andre, for eksempel nettside eller rapport", true),
      textLong("Hvordan kunder og partnere kan si fra om klima og miljø", true),
    ],
  },
];

export function ecoFormByTitle(title: string): EcoFormDefinition | undefined {
  return ECO_LIGHTHOUSE_FORMS.find((form) => form.title === title);
}
