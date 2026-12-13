import type {
  IndustryInspectionTemplateSeed,
  IndustryPackage,
  IndustryRiskSeed,
} from "@/lib/industry-packages";

/**
 * HMS-oppsett for frimurerloger, bygget på internkontrollforskriften § 5
 * og arbeidsmiljøloven. Strukturen følger Ordenens organisering
 * (loge, ordenshus, OM, HMS-ansvarlig, husinspektør og ansatte),
 * og er et utgangspunkt logen tilpasser lokalt.
 *
 * Teksten er HMS Novas egen. Den kopierer ikke DNFOs håndbok.
 */

export const FRIMURERLOGE_INDUSTRY = "frimurerloge";

const AML = "https://lovdata.no/dokument/NL/lov/2005-06-17-62";
const IK = "https://lovdata.no/dokument/SF/forskrift/1996-12-06-1127";
const BRANNFORSKRIFT = "https://lovdata.no/dokument/SF/forskrift/2015-12-17-1710";
const ELTILSYN = "https://lovdata.no/dokument/NL/lov/1929-05-24-4";
const ARBEIDSPLASS = "https://lovdata.no/dokument/SF/forskrift/2011-12-06-1356";
const FUA = "https://lovdata.no/dokument/SF/forskrift/2011-12-06-1357";
const OLM = "https://lovdata.no/dokument/SF/forskrift/2011-12-06-1355";

export const FRIMURERLOGE_MENU: readonly string[] = [
  "/dashboard",
  "/dashboard/hms-handbok",
  "/dashboard/incidents",
  "/dashboard/risks",
  "/dashboard/rutiner",
  "/dashboard/inspections",
  "/dashboard/training",
  "/dashboard/fire-drills",
  "/dashboard/bcm",
  "/dashboard/annual-hms-plan",
  "/dashboard/goals",
  "/dashboard/chemicals",
  "/dashboard/ik-mat",
  "/dashboard/hr",
  "/dashboard/personalarkiv",
  "/dashboard/onboarding",
  "/dashboard/fravaer",
  "/dashboard/settings",
];

export const FRIMURERLOGE_DEPARTMENTS: ReadonlyArray<{
  name: string;
  code: string;
  sortOrder: number;
}> = [
  { name: "Embedskollegium", code: "EMBED", sortOrder: 1 },
  { name: "Drift og hus", code: "DRIFT", sortOrder: 2 },
  { name: "Kjøkken og servering", code: "KJO", sortOrder: 3 },
  { name: "Renhold", code: "RENH", sortOrder: 4 },
];

export interface FrimurerOrgNode {
  title: string;
  department: string;
  children?: readonly FrimurerOrgNode[];
}

/** IK-HMS § 5 nr. 5: ansvar og myndighet. Navn fylles ut lokalt. */
export const FRIMURERLOGE_ORG: FrimurerOrgNode = {
  title: "Ordførende Mester / ansvarlig leder",
  department: "Embedskollegium",
  children: [
    { title: "Deputert Mester", department: "Embedskollegium" },
    { title: "HMS-ansvarlig", department: "Embedskollegium" },
    { title: "Fungerende CM / brannansvarlig", department: "Embedskollegium" },
    {
      title: "Husinspektør",
      department: "Drift og hus",
      children: [{ title: "Driftsansvarlig / vaktmester", department: "Drift og hus" }],
    },
    {
      title: "Restauratør",
      department: "Kjøkken og servering",
      children: [
        { title: "Kokk", department: "Kjøkken og servering" },
        { title: "Servering", department: "Kjøkken og servering" },
      ],
    },
    { title: "Renholdsansvarlig", department: "Renhold" },
  ],
};

const risks: IndustryRiskSeed[] = [
  {
    title: "Brann under møte eller arrangement",
    context: "Logesal, garderobes og fellesarealer med mange til stede. Rømning og varsling må være kjent for møteverter og ansatte.",
    category: "SAFETY",
    likelihood: 2,
    consequence: 5,
    controls: "Brannansvarlig er utpekt. Rømningsveier er frie, slokkeutstyr og varslere kontrolleres årlig, og evakuering øves. Forskrift om brannforebygging.",
  },
  {
    title: "Feil på elektrisk anlegg",
    context: "Egne lokaler i loge eller ordenshus. El-arbeid utføres av registrert installatør.",
    category: "SAFETY",
    likelihood: 2,
    consequence: 5,
    controls: "Årlig el-kontroll avtales med installatør. Skade på el-anlegg meldes. El-tilsynsloven og AML § 4-4.",
  },
  {
    title: "Blokkert rømningsvei",
    context: "Lagring, stoler og midlertidig oppdekking kan stenge nødutgang under møte eller servering.",
    category: "SAFETY",
    likelihood: 3,
    consequence: 5,
    controls: "Vernerunde sjekker at lager ikke sperrer nødutgang. Rømningsveier og nødlys inngår i brannkontrollen.",
  },
  {
    title: "Kjemikalier i renhold og kjøkken",
    context: "Rengjøringsmidler og kjøkkenkjemikalier brukes av ansatte og innleide.",
    category: "HEALTH",
    likelihood: 3,
    consequence: 3,
    controls: "Stoffkartotek og sikkerhetsdatablad på norsk. Stoffer i originalemballasje, låst der det er påkrevd. Opplæring av dem som bruker stoffene. AML § 4-5.",
  },
  {
    title: "Skade på kjøkken",
    context: "Kokk og servering: varme flater, kniv, tunge løft og glatt gulv.",
    category: "SAFETY",
    likelihood: 3,
    consequence: 3,
    controls: "Arbeidsutstyr vedlikeholdes. Verneutstyr der risikovurderingen krever det. Skader meldes som avvik. AML § 4-1 og § 4-4.",
  },
  {
    title: "Alenearbeid for vaktmester og renhold",
    context: "Deltidsansatte kan arbeide alene i huset utenfor møtetid.",
    category: "SAFETY",
    likelihood: 3,
    consequence: 4,
    controls: "Alenearbeid vurderes. Kommunikasjonsmulighet og rutine for hva som gjøres ved uhell. AML § 4-1.",
  },
  {
    title: "Fall i trapp og på arrangement",
    context: "Trapper, terskler og midlertidig møblering ved logemøter og selskaper.",
    category: "SAFETY",
    likelihood: 3,
    consequence: 3,
    controls: "Belysning, ryddighet og merking av nivåforskjeller følges opp på vernerunde. Arbeidsplassforskriften.",
  },
  {
    title: "Ergonomi ved kontor, servering og renhold",
    context: "Ensidig arbeid, løft og arbeidsplass som ikke er tilpasset den som utfører arbeidet.",
    category: "HEALTH",
    likelihood: 3,
    consequence: 3,
    controls: "Arbeidsplassen tilpasses. Variasjon der det er mulig. Plager følges opp med tiltak. AML § 4-4.",
  },
  {
    title: "Psykososialt arbeidsmiljø",
    context: "Ansatte og tillitsvalgte kan bli utsatt for konflikt, trakassering eller utrygghet. Rus kan påvirke arbeidsmiljø og sikkerhet.",
    category: "HEALTH",
    likelihood: 2,
    consequence: 4,
    controls: "Risikovurdering av psykososialt arbeidsmiljø. Rutine for trakassering og varsling. Kjente regler for rus. AML § 4-1 og § 4-3.",
  },
  {
    title: "Hjertestans under møte",
    context: "Mange personer samlet. Hjertestarter finnes i flere ordenshus.",
    category: "HEALTH",
    likelihood: 2,
    consequence: 5,
    controls: "Hjertestarter kontrolleres og brukerne øves to ganger i året. Førstehjelpsutstyr er på plass. AML § 3-1 og § 4-2.",
  },
  {
    title: "Innleid personell uten kjent HMS",
    context: "Kjøkken, renhold og vedlikehold kan utføres av innleide eller selvstendige oppdragstakere.",
    category: "OPERATIONAL",
    likelihood: 3,
    consequence: 3,
    controls: "Ved innleie kreves at firmaet har operativt HMS-system. Innleide skal ha et fullt forsvarlig arbeidsmiljø. AML § 2-2.",
  },
];

const vernerunde: IndustryInspectionTemplateSeed = {
  name: "Vernerunde – loge og ordenshus",
  description:
    "Årlig kartlegging av lokaler, ergonomi, inneklima, lagring, kjemikalier og sikkerhet. Deltakere: Ordførende Mester, HMS-ansvarlig og de som er berørt, for eksempel husinspektør og driftsansvarlig.",
  category: "Vernerunde",
  riskCategory: "SAFETY",
  checklist: {
    items: [
      { type: "heading", title: "Deltakere" },
      { type: "item", title: "Ordførende Mester eller ansvarlig leder deltar", checked: false },
      { type: "item", title: "HMS-ansvarlig deltar", checked: false },
      { type: "item", title: "Husinspektør eller driftsansvarlig deltar der huset er felles", checked: false },
      { type: "heading", title: "Lokaler" },
      { type: "item", title: "Lokalene er egnet til bruken", checked: false },
      { type: "item", title: "Fellesarealer og personalrom er rengjort og vedlikeholdt", checked: false },
      { type: "item", title: "Utendørs arbeidsområde er ryddig", checked: false },
      { type: "heading", title: "Ergonomi, lys, luft og støy" },
      { type: "item", title: "Arbeidsplass, bord og stol er tilpasset den som arbeider der", checked: false },
      { type: "item", title: "Belysning, ventilasjon, temperatur og støynivå er tilfredsstillende", checked: false },
      { type: "heading", title: "Lagring og avfall" },
      { type: "item", title: "Lager sperrer ikke nødutgang", checked: false },
      { type: "item", title: "Avfall, inkludert spesialavfall, håndteres forsvarlig", checked: false },
      { type: "heading", title: "Kjemikalier" },
      { type: "item", title: "Farlige stoffer står forsvarlig, og stoffkartoteket er tilgjengelig der de brukes", checked: false },
      { type: "heading", title: "Sikkerhet" },
      { type: "item", title: "Førstehjelpsutstyr er på plass", checked: false },
      { type: "item", title: "Rømningsveier, nødlys og slokkeutstyr er i orden", checked: false },
      { type: "item", title: "Synlig skade på el-anlegg er meldt", checked: false },
      { type: "item", title: "Funn får tiltak med ansvarlig og frist", checked: false },
    ],
  },
};

const brannkontroll: IndustryInspectionTemplateSeed = {
  name: "Brann, rømning og hjertestarter",
  description: "Kontroll av slokkeutstyr, varslere, rømning og hjertestarter i loge eller ordenshus.",
  category: "Brann og beredskap",
  riskCategory: "SAFETY",
  checklist: {
    items: [
      { type: "heading", title: "Slokking og varsling" },
      { type: "item", title: "Håndslukkere er kontrollert og datert", checked: false },
      { type: "item", title: "Brannvarslere er testet", checked: false },
      { type: "item", title: "Brannansvarlig er navngitt", checked: false },
      { type: "heading", title: "Rømning" },
      { type: "item", title: "Rømningsveier er frie og merket", checked: false },
      { type: "item", title: "Nødlys virker", checked: false },
      { type: "item", title: "De som er til stede på møte vet hvem som leder evakuering", checked: false },
      { type: "heading", title: "Hjertestarter" },
      { type: "item", title: "Hjertestarter er kontrollert", checked: false },
      { type: "item", title: "Opplæring i bruk er gitt i år", checked: false },
    ],
  },
};

export const frimurerlogePackage: IndustryPackage = {
  industry: FRIMURERLOGE_INDUSTRY,
  displayName: "Frimurerloge",
  farmTypes: [],
  simpleMenuHrefs: FRIMURERLOGE_MENU,
  risks,
  sjaTemplates: [
    {
      name: "Vedlikehold i ordenshus",
      description: "Før vaktmester eller innleid utfører vedlikehold som ikke er vanlig kontorarbeid. Elektrisk arbeid utføres av registrert installatør.",
      workLocation: "Ordenshus / logelokaler",
      electricalWorkType: "NOT_APPLICABLE",
      workMethod: "Arbeidet planlegges, området sikres, og funn meldes som avvik hvis noe er utrygt.",
      requiredEquipment: "Det utstyret jobben krever, med nødstopp der maskinen har det.",
      requiredPpe: "Verneutstyr som risikovurderingen krever for den konkrete jobben.",
      personnelRequirements: "Den som utfører arbeidet har fått opplæring. Innleid firma har eget HMS-system.",
      safetyConditions: "Rømningsveier holdes åpne. Arbeid i høyden og alenearbeid vurderes før start.",
      requiresSecondPerson: false,
      hazards: [
        {
          activity: "Vedlikehold og lettere reparasjon",
          hazard: "Fall, kutt, støv eller kontakt med kjemikalier",
          consequence: "Personskade",
          probability: 3,
          severity: 3,
          measures: "Sikre arbeidsstedet, bruk riktig utstyr, og stopp jobben hvis rømningsvei eller el-anlegg er utrygt.",
        },
      ],
    },
  ],
  inspectionTemplates: [vernerunde, brannkontroll],
  courseTemplates: [
    {
      courseKey: "frimurer_hms_om",
      title: "HMS-opplæring for Ordførende Mester",
      description: "Arbeidsgivers opplæring i systematisk HMS-arbeid. AML § 3-5. Dokumentasjonen oppbevares i logen.",
      isRequired: true,
      validityYears: null,
    },
    {
      courseKey: "frimurer_hms_rutiner",
      title: "Opplæring i logens HMS-rutiner",
      description: "For Østenkollegiet, 1.-menn og andre med oppgaver i HMS-arbeidet, og for ansatte som trenger å kjenne rutinene. Minst årlig eller ved endring. AML § 3-2.",
      isRequired: true,
      validityYears: 1,
    },
    {
      courseKey: "frimurer_brann",
      title: "Brann og evakuering",
      description: "Slokkeutstyr, varsling og evakuering av logesal og fellesarealer. Forskrift om brannforebygging.",
      isRequired: true,
      validityYears: 3,
    },
    {
      courseKey: "frimurer_forstehjelp",
      title: "Førstehjelp og hjertestarter",
      description: "Grunnleggende førstehjelp og bruk av hjertestarter for dem som har beredskapsoppgave på møter.",
      isRequired: true,
      validityYears: 1,
    },
    {
      courseKey: "frimurer_kjemikalier",
      title: "Stoffkartotek for renhold og kjøkken",
      description: "For dem som bruker farlige kjemikalier. Sikkerhetsdatablad og vernetiltak. AML § 4-5.",
      isRequired: false,
      validityYears: 3,
    },
    {
      courseKey: "frimurer_mat",
      title: "Mattrygghet for kjøkken og servering",
      description: "For kokk, restauratør og servering der logen eller huset lager eller serverer mat. IK-mat og næringsmiddelhygiene.",
      isRequired: false,
      validityYears: 2,
    },
  ],
  legalReferences: [
    {
      title: "Arbeidsmiljøloven – systematisk HMS-arbeid",
      paragraphRef: "AML § 3-1 og § 3-5",
      description: "Ansvarlig leder skal sørge for systematisk HMS-arbeid og ha opplæring i det. Gjelder loge og annen enhet som er arbeidsgiver.",
      sourceUrl: AML,
    },
    {
      title: "Internkontrollforskriften – åtte krav",
      paragraphRef: "IK-HMS § 5",
      description: "Mål, organisering, risikovurdering, avvik og årlig gjennomgang skal kunne dokumenteres. Lover og opplæring skal være på plass.",
      sourceUrl: IK,
    },
    {
      title: "Medvirkning og innleie",
      paragraphRef: "AML § 2-2 og § 2-3",
      description: "Arbeidstakere skal medvirke. Innleide og selvstendige oppdragstakere skal ha et fullt forsvarlig arbeidsmiljø.",
      sourceUrl: AML,
    },
    {
      title: "Psykososialt arbeidsmiljø og varsling",
      paragraphRef: "AML § 4-3 og kap. 2 A",
      description: "Arbeidet skal legges til rette slik at ansattes psykososiale arbeidsmiljø blir ivaretatt. Kritikkverdige forhold kan varsles.",
      sourceUrl: AML,
    },
    {
      title: "Melding av arbeidsulykke",
      paragraphRef: "AML § 5-2",
      description: "Alvorlig personskade og dødsfall varsles straks til Arbeidstilsynet og politiet.",
      sourceUrl: `${AML}/KAPITTEL_5`,
    },
    {
      title: "Brannvern i egne lokaler",
      paragraphRef: "Brann- og eksplosjonsvernloven og forskrift om brannforebygging",
      description: "Eieren og brukeren av bygget skal forebygge brann og ha rutiner for evakuering og slokkeutstyr.",
      sourceUrl: BRANNFORSKRIFT,
    },
    {
      title: "Elektriske anlegg",
      paragraphRef: "El-tilsynsloven",
      description: "Elektriske anlegg skal være sikre. Kontroll og utbedring avtales med kvalifisert installatør.",
      sourceUrl: ELTILSYN,
    },
    {
      title: "Arbeidsplass og utførelse av arbeid",
      paragraphRef: "Arbeidsplassforskriften og forskrift om utførelse av arbeid",
      description: "Krav til lokaler, inneklima, orden og sikker bruk av arbeidsutstyr.",
      sourceUrl: ARBEIDSPLASS,
    },
    {
      title: "Organisering, ledelse og medvirkning",
      paragraphRef: "Forskrift om organisering, ledelse og medvirkning",
      description: "Krav til opplæring, medvirkning og, der vilkårene er oppfylt, verneombud og bedriftshelsetjeneste.",
      sourceUrl: OLM,
    },
    {
      title: "Stoffkartotek",
      paragraphRef: "AML § 4-5",
      description: "Farlige kjemikalier skal ha sikkerhetsdatablad tilgjengelig for dem som bruker dem.",
      sourceUrl: FUA,
    },
  ],
};
