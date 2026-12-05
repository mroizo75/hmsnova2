/**
 * Intervjuliste for DLE-revisjon av elektroinstallatør.
 *
 * Spørsmålene og DLE-kodene er hentet fra «Varsel om tilsyn og intervjuliste DLE»
 * (intervjuliste IK elektroinstallatør, 6 sider). Hjemmelen er kontrollert mot
 * gjeldende forskrift. Der skjemaet bruker opphevet eller flyttet paragraf,
 * står gjeldende hjemmel i `legalRef` og avviket i `legalNote`.
 *
 * Sikkerhetshåndbok ansatt og ledelse er virksomhetens prosedyrer. Rapporten
 * viser hvilket dokument som svarer på punktet. Prosedyreteksten kopieres ikke.
 */

export type DleHandbookRef = {
  book: "Ansatt" | "Ledelse";
  punkt: string;
  documentId: string;
  title: string;
};

export type DleEvidenceKind =
  | "training-fse"
  | "training-first-aid"
  | "training-aus"
  | "incidents"
  | "risks"
  | "sja"
  | "inspections"
  | "declarations";

export type DleGruppe =
  | "IK-system"
  | "Faglig ansvarlig"
  | "FSE"
  | "Utførte arbeider"
  | "Egne lokaler";

export type DlePunkt = {
  id: string;
  gruppe: DleGruppe;
  title: string;
  question: string;
  dleCode: string;
  legalRef: string;
  legalNote?: string;
  scopeNote?: string;
  checks: string[];
  handbooks: DleHandbookRef[];
  routineTerms: string[];
  evidence: DleEvidenceKind[];
  /** DLEs egen befaring. Virksomheten skal ikke fylle ut et dokument for punktet. */
  siteOnly?: boolean;
};

export const DLE_GRUPPER: DleGruppe[] = [
  "IK-system",
  "Faglig ansvarlig",
  "FSE",
  "Utførte arbeider",
  "Egne lokaler",
];

export const DLE_PUNKTER: DlePunkt[] = [
  {
    id: "1",
    gruppe: "IK-system",
    title: "IK-system",
    question:
      "Har den ansvarlige for virksomheten sørget for at det er innført og utøves internkontroll for helse, miljø og sikkerhet i virksomheten?",
    dleCode: "101040100",
    legalRef: "Internkontrollforskriften § 4",
    checks: [
      "Dokumentert internkontroll som er innført og i bruk",
      "Daglig leder og faglig ansvarlig har tilgang til systemet under revisjonen",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.2",
        documentId: "35",
        title: "Formål internkontroll (virksomhetens målsetting for HMS)",
      },
    ],
    routineTerms: ["internkontroll", "ik-system", "hms-system"],
    evidence: [],
  },
  {
    id: "2",
    gruppe: "IK-system",
    title: "Internrevisjon",
    question:
      "Foretar virksomheten systematisk overvåking og gjennomgang av internkontrollen for å sikre at den fungerer som forutsatt?",
    dleCode: "101050900",
    legalRef: "Internkontrollforskriften § 5 åttende strekpunkt",
    checks: ["Systematisk overvåking og gjennomgang av internkontrollen"],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.10",
        documentId: "39",
        title: "Systematisk overvåkning og oppfølging av egen internkontroll",
      },
    ],
    routineTerms: ["internrevisjon", "ledelsens gjennomgang", "overvåking av internkontroll"],
    evidence: [],
  },
  {
    id: "3",
    gruppe: "IK-system",
    title: "Lover og forskrifter",
    question:
      "Har virksomheten oversikt over og tilgang til de krav i helse-, miljø- og sikkerhetslovgivningen som er av særlig viktighet for virksomheten?",
    dleCode: "101050200",
    legalRef: "Internkontrollforskriften § 5 første strekpunkt",
    checks: [
      "El-tilsynsloven",
      "Internkontrollforskriften",
      "FEK",
      "FEL",
      "FEU",
      "FSE",
      "Forskrift om håndtering av medisinsk utstyr der virksomheten reparerer slikt utstyr",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.4",
        documentId: "4",
        title: "Lover, forskrifter, standarder, veiledninger og håndbøker",
      },
    ],
    routineTerms: ["lover og forskrifter", "lovkrav"],
    evidence: [],
  },
  {
    id: "4",
    gruppe: "IK-system",
    title: "IK-opplæring",
    question:
      "Har virksomheten sørget for at arbeidstakerne har tilstrekkelige kunnskaper og ferdigheter i det systematiske helse-, miljø- og sikkerhetsarbeidet, herunder informasjon om endringer?",
    dleCode: "101050300",
    legalRef: "Internkontrollforskriften § 5 andre strekpunkt",
    checks: ["Opplæring i internkontrollen", "Informasjon ved endringer"],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.3",
        documentId: "293",
        title: "Kartlegging av kompetanse og nødvendig opplæring",
      },
    ],
    routineTerms: ["opplæring", "kompetanse"],
    evidence: ["training-fse"],
  },
  {
    id: "5",
    gruppe: "IK-system",
    title: "Mål",
    question: "Har virksomheten fastsatt mål for helse, miljø og sikkerhet?",
    dleCode: "101050500",
    legalRef: "Internkontrollforskriften § 5 fjerde strekpunkt",
    checks: ["Fastsatte HMS-mål"],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.2",
        documentId: "35",
        title: "Formål internkontroll (virksomhetens målsetting for HMS)",
      },
    ],
    routineTerms: ["hms-mål", "mål for helse"],
    evidence: [],
  },
  {
    id: "6",
    gruppe: "IK-system",
    title: "Ansvarsfordeling",
    question:
      "Har virksomheten dokumentert oversikt over virksomhetens organisasjon, herunder hvordan ansvar, oppgaver og myndighet for arbeidet med helse, miljø og sikkerhet er fordelt?",
    dleCode: "101050600",
    legalRef: "Internkontrollforskriften § 5 femte strekpunkt",
    checks: ["Organisasjon", "Ansvar, oppgaver og myndighet"],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.11",
        documentId: "40",
        title: "Stillingsinstruks og prosedyre for faglig ansvarlig",
      },
      {
        book: "Ansatt",
        punkt: "1.6",
        documentId: "7",
        title: "Stillingsinstruks elektrofagfolk",
      },
      {
        book: "Ansatt",
        punkt: "1.7",
        documentId: "8",
        title: "Stillingsinstruks for lærlinger",
      },
      {
        book: "Ansatt",
        punkt: "1.8",
        documentId: "9",
        title: "Stillingsinstruks for hjelpearbeidere",
      },
    ],
    routineTerms: ["ansvarsfordeling", "stillingsinstruks", "organisasjon"],
    evidence: [],
  },
  {
    id: "7",
    gruppe: "IK-system",
    title: "Kartlegging av farer og problemer",
    question:
      "Har virksomheten kartlagt farer og problemer og på denne bakgrunn vurdert risiko, samt utarbeidet tilhørende planer og tiltak for å redusere risikoforholdene?",
    dleCode: "101050700",
    legalRef: "Internkontrollforskriften § 5 sjette strekpunkt",
    checks: ["Kartlegging", "Risikovurdering", "Planer og tiltak"],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.13",
        documentId: "42",
        title: "Overordnet risikovurdering for IK-systemet",
      },
      {
        book: "Ledelse",
        punkt: "1.14",
        documentId: "116",
        title: "Handlingsplaner for overordnet risikovurdering",
      },
    ],
    routineTerms: ["risikovurdering", "kartlegging av farer"],
    evidence: ["risks"],
  },
  {
    id: "8",
    gruppe: "IK-system",
    title: "Avvikshåndtering",
    question:
      "Har virksomheten iverksatt rutiner for å avdekke, rette opp og forebygge overtredelser av krav fastsatt i eller i medhold av helse-, miljø- og sikkerhetslovgivningen?",
    dleCode: "101050800",
    legalRef: "Internkontrollforskriften § 5 sjuende strekpunkt",
    checks: ["Avdekke", "Rette opp", "Forebygge"],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.9",
        documentId: "10",
        title: "Rutine for avviksrapportering",
      },
      {
        book: "Ledelse",
        punkt: "1.7",
        documentId: "36",
        title: "Rutiner for å forebygge overtredelser av krav",
      },
    ],
    routineTerms: ["avvik"],
    evidence: ["incidents"],
  },
  {
    id: "9",
    gruppe: "Faglig ansvarlig",
    title: "Faglig ansvarlig – kvalifikasjoner",
    question:
      "Oppfyller den som har det faglige ansvaret for bygging og vedlikehold av andres elektriske anlegg, kravene til kvalifikasjoner?",
    dleCode: "117070100",
    legalRef: "FEK § 7 første og annet ledd",
    legalNote:
      "Reparasjon av elektrisk utstyr står i FEK § 8, ikke i § 7. Drift og vedlikehold av arbeidsgiverens egne lavspenningsanlegg eller små, enkle høyspenningsanlegg står i FEK § 7 tredje ledd.",
    checks: [
      "Relevant master- eller bachelorgrad, eller toårig fagskoleteknikerutdanning med relevant fagbrev",
      "Minst tre års relevant praksis opparbeidet etter endt utdanning",
      "Bestått prøve administrert av DSB eller den DSB bemyndiger, når ansvaret gjelder andres anlegg",
      "Ny prøve dersom vedkommende ikke har hatt det faglige ansvaret sammenhengende i minst ett av de siste ti årene, og ikke kan dokumentere annen relevant praksis",
      "Egne anlegg: enten kravene i § 7 første ledd, eller relevant fagbrev og tre års praksis fra anleggstypene fagbrevet omfatter",
      "Reparasjon av elektrisk utstyr: relevant fagbrev, eller relevant master, bachelor eller toårig fagskoletekniker, jf. FEK § 8",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.11",
        documentId: "40",
        title: "Stillingsinstruks og prosedyre for faglig ansvarlig",
      },
    ],
    routineTerms: ["faglig ansvarlig"],
    evidence: [],
  },
  {
    id: "10",
    gruppe: "Faglig ansvarlig",
    title: "Utenlandsk faglig ansvarlig",
    question:
      "Har den som er faglig ansvarlig for bygging og vedlikehold av andres elektriske anlegg, og som har fagutdanning fra utlandet, fått adgang til å videreføre yrket i Norge?",
    dleCode: "117150200 (EØS) / 117210200 (ikke EØS)",
    legalRef: "FEK § 11 for EØS. FEK § 12 for land utenfor EØS",
    legalNote:
      "DLE-koden 117210200 viser til tidligere FEK § 21. Kravet for yrkesutøvere utenfor EØS står nå i FEK § 12. Godkjenning skal foreligge før yrket utøves.",
    checks: [
      "EØS: melding eller godkjenning etter yrkeskvalifikasjonsloven, jf. FEK § 11",
      "Utenfor EØS: godkjenning fra DSB før yrket utøves, jf. FEK § 12",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.15",
        documentId: "43",
        title: "Rutine for innleie eller midlertidig ansettelse",
      },
    ],
    routineTerms: ["utenlandsk", "yrkeskvalifikasjon", "eøs"],
    evidence: [],
  },
  {
    id: "11",
    gruppe: "Faglig ansvarlig",
    title: "Tilgjengelig faglig ansvarlig",
    question:
      "Er den som har det faglige ansvaret for bygging og vedlikehold av andres elektriske anlegg, tilgjengelig innenfor foretakets normale arbeidstid?",
    dleCode: "117050300",
    legalRef: "FEK § 5 tredje ledd",
    legalNote:
      "Ved fravær ut over 30 virkedager i løpet av ett år kan DSB etter søknad dispensere i inntil seks måneder. Søknaden sendes via DLE. Den faglige ansvarlige kan ikke samtidig ha en stilling med sammenfallende arbeidstid i et annet foretak.",
    checks: [
      "Ansettelseskontrakt",
      "Ansatt som faglig ansvarlig",
      "Stedfortrederrutine",
      "Dispensasjonsrutine ved fravær over 30 virkedager",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.5",
        documentId: "161",
        title: "Rutine for stedfortreder faglig ansvarlig",
      },
      {
        book: "Ledelse",
        punkt: "1.4",
        documentId: "162",
        title: "Rutine for søknad om dispensasjon ved fravær av faglig ansvarlig utover 30 virkedager",
      },
      {
        book: "Ledelse",
        punkt: "1.16",
        documentId: "44",
        title: "Arbeidsavtale",
      },
    ],
    routineTerms: ["stedfortreder", "dispensasjon", "30 virkedager"],
    evidence: [],
  },
  {
    id: "12",
    gruppe: "Faglig ansvarlig",
    title: "Relevant faglig ansvarlig",
    question: "Har foretaket relevant faglig ansvarlig?",
    dleCode: "117030300",
    legalRef: "FEK § 5 tredje ledd og § 7",
    legalNote:
      "DLE viser til Elsikkerhet nr. 89. Relevant faglig ansvar omfatter faglig oppfølging, kvalifisert personell på oppdraget, faglig oppdatering, etterlevelse av sikkerhets- og tekniske forskrifter, oppfølging av ulykker, oppfølging av faglige spørsmål og dokumentasjon av utført arbeid. Faglig ansvarlig skal ha en viss fysisk tilstedeværelse på prosjektene. Plikten til å utbedre feil i tilsynsvedtak står i FEK § 4.",
    checks: [
      "Stillingsbeskrivelse",
      "Rutine og dokumentasjon på kvalitetssikring av ferdigstilte anlegg",
      "Rutine og dokumentasjon på kvalitetssikring av ferdigstilt dokumentasjon",
      "Rutine og dokumentasjon på fysisk tilstedeværelse på byggeplasser",
      "Rutine for FEK § 4: alvorlige feil og mangler i tilsynsvedtak prioriteres foran annet arbeid",
      "Hvordan infoskriv fra DLE behandles og videreformidles",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.11",
        documentId: "40",
        title: "Stillingsinstruks og prosedyre for faglig ansvarlig",
      },
      {
        book: "Ledelse",
        punkt: "1.12",
        documentId: "41",
        title: "Faglig oppfølging av egne ansatte og stikkprøvekontroll",
      },
      {
        book: "Ledelse",
        punkt: "1.6",
        documentId: "425",
        title: "Stikkprøvekontroll av utførte elektriske anlegg",
      },
      {
        book: "Ansatt",
        punkt: "1.11",
        documentId: "23",
        title: "Plikt til å rette alvorlige avvik, feil og mangler fra tilsynsrapporter",
      },
    ],
    routineTerms: ["faglig ansvarlig", "stikkprøve", "fek § 4", "fek §4"],
    evidence: ["inspections"],
  },
  {
    id: "13",
    gruppe: "Faglig ansvarlig",
    title: "Ajourhold av elvirksomhetsregisteret",
    question:
      "Har foretaket rutine for fortløpende ajourhold av registrerte opplysninger i Elvirksomhetsregisteret, og årlig kontroll av opplysningene?",
    dleCode: "117030500 / 117030100 / 117030600 / 117030200",
    legalRef: "FEK § 3",
    legalNote:
      "Endring skal registreres uten opphold. Forskriften krever navn, adresse og organisasjonsnummer, arbeidsoppgaver, anleggs- og utstyrstyper, navn og fødselsnummer på den som utøver det faglige ansvaret, referanse til dokumenterte kvalifikasjoner, og antall ansatte som arbeider med elektrofaglige oppgaver.",
    checks: [
      "Navn, adresse og organisasjonsnummer",
      "Underenhet og bedriftsnummer der det er aktuelt",
      "Arbeidsoppgaver",
      "Anleggs- og utstyrstyper",
      "Faglig ansvarlig, med fødselsnummer i registeret",
      "Dokumenterte kvalifikasjoner",
      "Antall ansatte med elektrofaglige oppgaver",
      "Årlig gjennomgang av det som står i registeret",
      "DLE spør i tillegg om telefon, godkjenninger, elektroinstallatør etter 2014 og installatør gruppe L før 2014",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.8",
        documentId: "37",
        title: "Rutine for oppdatering av Elvirksomhetsregisteret",
      },
    ],
    routineTerms: ["elvirksomhetsregister", "brønnøysund", "brreg"],
    evidence: [],
  },
  {
    id: "14",
    gruppe: "Faglig ansvarlig",
    title: "Arbeidsoppgaver og anleggs- og utstyrstyper",
    question: "Er det samsvar mellom faglig ansvarliges kvalifikasjoner og registrerte faglige virkeområder?",
    dleCode: "117030400",
    legalRef: "FEK § 3 bokstav b og c, jf. § 6 og § 7",
    legalNote:
      "DLE viser til Elsikkerhet nr. 65 side 27 og skriver at terminologien ikke samsvarer helt med dagens register. Avkryssing forutsetter at både faglig ansvarlig og elektrofagarbeideren har dokumentert kompetanse for arbeidet.",
    checks: [
      "Lavspenning bygningsinstallasjoner",
      "Lavspenning industriinstallasjoner",
      "Elektriske anlegg i rom for medisinsk bruk",
      "Elektriske anlegg i løfteinnretninger",
      "Lavspenning automatiseringsanlegg",
      "Anlegg knyttet til jernbane- og sporveisdrift",
      "Høyspenningsanlegg i bygninger",
      "Lavspenning og høyspenning forsyningsanlegg",
      "Lavspenning og høyspenning ledningsanlegg",
      "Maritime elektriske anlegg",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.8",
        documentId: "37",
        title: "Rutine for oppdatering av Elvirksomhetsregisteret",
      },
    ],
    routineTerms: ["virkeområde", "anleggstype", "elvirksomhetsregister"],
    evidence: [],
  },
  {
    id: "15",
    gruppe: "Faglig ansvarlig",
    title: "Kvalifisert personell",
    question: "Benytter foretaket kun kvalifisert personell?",
    dleCode: "117060100 / 117050100",
    legalRef: "FEK § 5 første og annet ledd, jf. § 6",
    legalNote:
      "FEK § 13 om språkkunnskaper er opphevet 1. juli 2024. DLE-skjemaet kan likevel spørre. Personellet skal kunne følge instruksjon, jf. FSE § 7. Lærlinger og andre ufaglærte kan bygge og vedlikeholde anlegg når de blir direkte fulgt opp, jf. FEK § 6 fjerde ledd. Instruert person er omtalt i Elsikkerhet nr. 73 side 12–13 og i NEK EN 50110, og adgang til uisolerte anlegg reguleres av FSE § 9.",
    checks: [
      "Kvalifikasjoner i samsvar med det som er registrert i Elvirksomhetsregisteret",
      "Oversikt over fagbrev",
      "Fast ansettelse, jf. FEK § 5 annet ledd og arbeidsmiljøloven § 14-9",
      "Innleie bare der arbeidsmiljøloven § 14-9, § 14-12 eller § 14-13 eller annen lov åpner for det",
      "Oversikt over kurs og opplæring",
      "Skriftlig rutine for at lærlinger ikke arbeider selvstendig",
      "Skriftlig instruks for instruert person: navngitt sakkyndig og instruert person, omfang, hvilke anleggsdeler, varighet, maksimal tid mellom hver instruksjon, og bekreftelse på at personen kan etterleve kravene",
      "Oversikt over instruert personell",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.3",
        documentId: "293",
        title: "Kartlegging av kompetanse og nødvendig opplæring",
      },
      {
        book: "Ledelse",
        punkt: "1.15",
        documentId: "43",
        title: "Rutine for innleie eller midlertidig ansettelse",
      },
      {
        book: "Ledelse",
        punkt: "1.16",
        documentId: "44",
        title: "Arbeidsavtale",
      },
      {
        book: "Ansatt",
        punkt: "1.3",
        documentId: "338",
        title: "Instruks for instruert personell",
      },
      {
        book: "Ansatt",
        punkt: "1.7",
        documentId: "8",
        title: "Stillingsinstruks for lærlinger",
      },
    ],
    routineTerms: ["lærling", "innleie", "instruert person"],
    evidence: ["training-fse"],
  },
  {
    id: "16",
    gruppe: "Faglig ansvarlig",
    title: "Utenlandsk montør",
    question:
      "Har den som selvstendig utfører arbeid, og som har fagutdanning fra utlandet, fått adgang til å videreføre yrket i Norge?",
    dleCode: "117150100 (EØS) / 117210100 (ikke EØS)",
    legalRef: "FEK § 11 for EØS. FEK § 12 for land utenfor EØS",
    legalNote:
      "DLE-skjemaet viser til FEK § 21. Kravet for yrkesutøvere utenfor EØS står nå i FEK § 12. EØS-borgere følger FEK § 11 og yrkeskvalifikasjonsloven.",
    checks: [
      "EØS: adgang etter yrkeskvalifikasjonsloven før selvstendig arbeid",
      "Utenfor EØS: godkjenning fra DSB før arbeidet utføres",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.15",
        documentId: "43",
        title: "Rutine for innleie eller midlertidig ansettelse",
      },
    ],
    routineTerms: ["utenlandsk montør", "yrkeskvalifikasjon"],
    evidence: [],
  },
  {
    id: "17",
    gruppe: "FSE",
    title: "Opplæring i FSE og førstehjelp",
    question:
      "Kan det dokumenteres at personellet er gitt nødvendig opplæring, øvelse og instruksjon etter forskrift om sikkerhet ved arbeid i og drift av elektriske anlegg?",
    dleCode: "107070400",
    legalRef: "FSE § 7 annet ledd",
    legalNote:
      "Forskriftsteksten har ikke bokstavene f) og g), og den setter ikke intervallet 3–5 år som står i DLE-skjemaet. Sikkerhetshåndbok ansatt punkt 1.5 krever årlig oppdatering av FSE og førstehjelp ved strømulykker. Rapporten viser registrert opplæring og om gyldigheten er utløpt.",
    checks: [
      "Systematisk oversikt over FSE-opplæring",
      "Systematisk oversikt over førstehjelp ved strømulykker",
      "Årlig oppdatering etter sikkerhetshåndbok ansatt punkt 1.5",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.5",
        documentId: "5",
        title: "Årlig oppdatering av FSE og førstehjelp ved strømulykker",
      },
      {
        book: "Ansatt",
        punkt: "1.2",
        documentId: "3",
        title: "Førstehjelpsveiledning for ulykker og skader",
      },
    ],
    routineTerms: ["fse-opplæring", "førstehjelp", "årlig oppdatering av fse"],
    evidence: ["training-fse", "training-first-aid"],
  },
  {
    id: "18",
    gruppe: "FSE",
    title: "Planlegging av arbeid",
    question:
      "Har virksomheten rutiner for planlegging og risikovurdering av arbeid på bakgrunn av innhentede opplysninger om anlegget?",
    dleCode: "107100100 / 107100200 / 107100300 / 107100400 / 107100500",
    legalRef: "FSE § 10, jf. § 1",
    checks: [
      "Nødvendige opplysninger om anlegget hentes inn før arbeidet starter",
      "Risikovurdering for det aktuelle arbeidet",
      "Valg av arbeidsmetode",
      "Vurdering av om nødvendig utstyr er tilgjengelig",
      "Vurdering av i hvilket omfang verneutstyr skal benyttes",
      "Valg, vurdering og instruksjon av personell",
      "Delegering av myndighet ved planlegging er beskrevet",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.14",
        documentId: "15",
        title: "Planlegging av arbeid og risikovurderinger",
      },
      {
        book: "Ansatt",
        punkt: "1.30",
        documentId: "34",
        title: "Hvordan oppdrag planlegges og utføres, og hvordan avvik lages på arbeidsoppdrag",
      },
    ],
    routineTerms: ["planlegging av arbeid", "fse § 10", "fse §10"],
    evidence: ["sja"],
  },
  {
    id: "19",
    gruppe: "FSE",
    title: "Overordnet planlegging",
    question: "Har virksomheten etablert et system for overordnet planlegging?",
    dleCode: "107070100",
    legalRef: "FSE § 7 første ledd",
    legalNote:
      "Bokstavpunktene i DLE-skjemaet står i veiledningen, ikke som bokstaver i forskriftsteksten. Forskriften krever et system for overordnet planlegging, og at personellet har tilgang til forskriften med veiledning.",
    checks: [
      "Instrukser",
      "Bruk av kvalifisert personell",
      "Nødvendige godkjenninger og tillatelser",
      "Anskaffelse, bruk, vedlikehold og kontroll av verne- og sikkerhetsutstyr",
      "Rutiner for standard typer arbeid: hva som skal gjøres, hvordan sikkerhetstiltakene gjennomføres, hvem som har ansvar, og når de gjennomføres",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.12",
        documentId: "13",
        title: "Rutiner for standard type arbeid",
      },
      {
        book: "Ansatt",
        punkt: "1.20",
        documentId: "21",
        title: "Rutine for verneutstyr og beskyttelsesutstyr",
      },
      {
        book: "Ledelse",
        punkt: "1.1",
        documentId: "280",
        title: "Årlig oppfølging av verktøy, utstyr og AUS-utstyr",
      },
    ],
    routineTerms: ["overordnet planlegging", "standard type arbeid", "verneutstyr"],
    evidence: [],
  },
  {
    id: "20",
    gruppe: "FSE",
    title: "Melding av ulykker og uhell",
    question: "Har virksomheten rutine for melding av personskader og skader på anlegg eller eiendom?",
    dleCode: "107080100",
    legalRef: "FSE § 8, jf. FEL § 15",
    legalNote:
      "FSE § 8 krever at personskade og skade på anlegg eller eiendom som er forårsaket av elektrisitet, eller som oppstår ved arbeid på eller betjening av elektriske anlegg, meldes snarest mulig til tilsynsmyndigheten. DLE anbefaler at alle ulykker, uhell og strømstøt rapporteres internt.",
    checks: [
      "Melding til DSB",
      "Varsling av nødetater ved akutt fare",
      "Varsling av pårørende",
      "Intern rapportering av strømstøt",
      "Varsling av farlige forhold ved elektriske installasjoner og utstyr til DSB eller DLE",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.1",
        documentId: "1",
        title: "Beredskapsplan og melding av skader og personskader",
      },
      {
        book: "Ansatt",
        punkt: "1.10",
        documentId: "11",
        title: "Varsling av farlige forhold til DSB eller DLE",
      },
    ],
    routineTerms: ["strømulykke", "melding av ulykke", "fse § 8", "fse §8"],
    evidence: ["incidents"],
  },
  {
    id: "21",
    gruppe: "FSE",
    title: "Ansvarlig for arbeidet",
    question:
      "Har virksomheten rutine for tidsbegrenset godkjenning og utpeking av ansvarlig for arbeidet?",
    dleCode: "107060500",
    legalRef: "FSE § 6 og § 12",
    legalNote:
      "Ved lavspenning heter funksjonen ansvarlig for arbeidet. Ved høyspenning heter den leder for sikkerhet. Det skal til enhver tid være klarlagt hvem som har myndighet til å planlegge og lede sikkerhetstiltakene. Tidsbegrenset godkjenning av personen er en presisering i veiledningen og i DLE-skjemaet. Utpeking for det enkelte arbeidet kan skje muntlig.",
    checks: [
      "Hvem som kan godkjenne ansvarlig for arbeidet",
      "Hvem som er utpekt på det enkelte arbeidet",
      "Godkjenningen er tidsbegrenset",
      "To personer ved arbeid på eller nær ved høyspenningsanlegg og ved uisolert spenningssatt lavspenningsluftledning, jf. FSE § 12 tredje ledd",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.13",
        documentId: "14",
        title: "Rutiner for ansvarlig for arbeid",
      },
    ],
    routineTerms: ["ansvarlig for arbeidet", "afa", "leder for sikkerhet"],
    evidence: [],
  },
  {
    id: "22",
    gruppe: "FSE",
    title: "Frakoblet anlegg",
    question:
      "Har virksomheten rutiner for etablering og avvikling av sikkerhetstiltak ved arbeid på frakoblet anlegg?",
    dleCode: "107140100 / 107150100",
    legalRef: "FSE § 14 og § 15",
    checks: [
      "Frakobling",
      "Sikring mot innkobling",
      "Kontroll av at anlegget er spenningsløst",
      "Vurdering av jord- og kortslutning. I høyspenningsanlegg er jord- og kortslutning et absolutt krav",
      "Beskyttelse mot andre spenningssatte deler nær arbeidsstedet",
      "Underretning før sikkerhetstiltakene fjernes",
      "Alle har forlatt anlegget før det meldes klart for innkobling",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.15",
        documentId: "16",
        title: "Arbeid på frakoblet anlegg",
      },
    ],
    routineTerms: ["frakoblet"],
    evidence: ["sja"],
  },
  {
    id: "23",
    gruppe: "FSE",
    title: "Arbeid nær ved",
    question:
      "Har virksomheten rutiner for etablering og avvikling av sikkerhetstiltak ved arbeid nær ved spenningssatte deler?",
    dleCode: "107170100 / 107180100",
    legalRef: "FSE § 17 og § 18",
    checks: [
      "Markering av sikkerhetsavstand",
      "Avskjerming eller avsperring",
      "Beskyttelsesinnretning som er egnet for arbeidet og spenningen, og som er i forsvarlig stand",
      "Annen arbeidsmetode dersom tiltakene ikke kan gjennomføres fullt ut",
      "Underretning før tiltakene fjernes",
      "Arbeid på inntak og på kabler som føres inn i spenningssatt tavle",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.17",
        documentId: "18",
        title: "Arbeid nær ved spenningssatte deler",
      },
    ],
    routineTerms: ["nær ved", "naer ved"],
    evidence: ["sja"],
  },
  {
    id: "24",
    gruppe: "FSE",
    title: "Arbeid under spenning",
    question: "Har virksomheten nødvendige prosedyrer for arbeid under spenning?",
    dleCode: "107160500",
    legalRef: "FSE § 16, jf. § 19 og § 20",
    legalNote:
      "Måling og feilsøking utføres som vedlikehold etter fastsatt prosedyre, jf. FSE § 19. Betjening av sikringer står i FSE § 20. AUS skal utføres etter anerkjente metoder, og brann- og eksplosjonsfare skal være eliminert før arbeidet begynner.",
    checks: [
      "Prosedyre for arbeid under spenning",
      "Prosedyre for måling og feilsøking",
      "Prosedyre for betjening av sikringer",
      "To personer ved betjening av høyspenningssikringer under spenning fra plattform",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.16",
        documentId: "17",
        title: "Arbeid under spenning",
      },
      {
        book: "Ansatt",
        punkt: "1.19",
        documentId: "20",
        title: "Rutine for måleinstrumenter",
      },
      {
        book: "Ansatt",
        punkt: "1.21",
        documentId: "22",
        title: "Adgang, betjening av sikringer og idriftsetting",
      },
    ],
    routineTerms: ["arbeid under spenning", "aus", "måleinstrument", "sikring"],
    evidence: [],
  },
  {
    id: "25",
    gruppe: "FSE",
    title: "Opplæring i arbeid under spenning",
    question: "Har virksomheten rutiner for opplæring av personell i arbeid under spenning?",
    dleCode: "107160100",
    legalRef: "FSE § 16 første punktum",
    checks: ["Dokumentert og tilstrekkelig opplæring før personen arbeider under spenning"],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.16",
        documentId: "17",
        title: "Arbeid under spenning",
      },
      {
        book: "Ansatt",
        punkt: "1.5",
        documentId: "5",
        title: "Årlig oppdatering av FSE og førstehjelp ved strømulykker",
      },
    ],
    routineTerms: ["aus-opplæring", "opplæring i aus", "arbeid under spenning"],
    evidence: ["training-aus"],
  },
  {
    id: "26",
    gruppe: "FSE",
    title: "Vedlikehold av AUS-utstyr",
    question:
      "Har virksomheten rutiner for vedlikehold av verktøy, verneutstyr og anleggsbeskyttelse for arbeid under spenning?",
    dleCode: "107160300",
    legalRef: "FSE § 16 og § 17 tredje ledd",
    legalNote:
      "Forskriftsteksten i § 16 stiller ikke et eget årsintervall. Beskyttelsesinnretninger skal være i forsvarlig stand, jf. FSE § 17 tredje ledd. Sikkerhetshåndbok ledelse punkt 1.1 krever oppfølging minst hver 12. måned.",
    checks: [
      "Årlig oppfølging av personlig og felles verktøy, utstyr og AUS-utstyr",
      "Utstyr som ikke er i forsvarlig stand, tas ut av bruk",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.1",
        documentId: "280",
        title: "Årlig oppfølging av verktøy, utstyr og AUS-utstyr",
      },
      {
        book: "Ansatt",
        punkt: "1.20",
        documentId: "21",
        title: "Rutine for verneutstyr og beskyttelsesutstyr",
      },
    ],
    routineTerms: ["aus-utstyr", "verneutstyr", "årlig oppfølging av verktøy"],
    evidence: ["inspections"],
  },
  {
    id: "27",
    gruppe: "FSE",
    title: "Adgang",
    question:
      "Er det etablert rutiner for å regulere adgangen til områder der elektriske anlegg ikke er beskyttet mot berøring?",
    dleCode: "107090200",
    legalRef: "FSE § 9",
    checks: [
      "Rom og inngjerdet område holdes låst",
      "Rutine for hvem som får adgang",
      "For høyspenningsanlegg skal det dokumenteres hvem som er gitt adgang",
      "Brytere og betjeningsutstyr i høyspenningsanlegg låses slik at utilsiktet kobling hindres",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.21",
        documentId: "22",
        title: "Adgang, betjening av sikringer og idriftsetting",
      },
    ],
    routineTerms: ["adgang", "fse § 9", "fse §9"],
    evidence: [],
  },
  {
    id: "28",
    gruppe: "FSE",
    title: "Idriftsetting",
    question: "Har virksomheten rutiner for å gjøre det kjent at et anlegg settes i drift, for dem som blir berørt?",
    dleCode: "107210100",
    legalRef: "FSE § 21",
    checks: [
      "Bekjentgjøring før spenning settes på nytt anlegg",
      "Bekjentgjøring før spenning settes på anlegg som har vært frakoblet",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.21",
        documentId: "22",
        title: "Adgang, betjening av sikringer og idriftsetting",
      },
    ],
    routineTerms: ["idriftsetting", "settes i drift", "fse § 21", "fse §21"],
    evidence: [],
  },
  {
    id: "29",
    gruppe: "FSE",
    title: "Egne FSE-rutiner",
    question: "Er relevant personell tilstrekkelig kjent med virksomhetens egne FSE-rutiner?",
    dleCode: "107070300",
    legalRef: "FSE § 7 annet ledd",
    legalNote: "DLE viser til Elsikkerhet nr. 93 side 13.",
    checks: [
      "Personellet er gjort kjent med interne FSE-rutiner",
      "Rutiner for standard typer arbeid er tilgjengelige",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.12",
        documentId: "13",
        title: "Rutiner for standard type arbeid",
      },
    ],
    routineTerms: ["fse"],
    evidence: ["training-fse"],
  },
  {
    id: "30",
    gruppe: "FSE",
    title: "Selvbetjening av kabelskap hos Lnett",
    question: "Er virksomheten godkjent for selvbetjening av kabelskap hos Lnett, og er opplæringen dokumentert?",
    dleCode: "107100500",
    legalRef: "FSE § 10. Tillegget gjelder arbeid i Lnetts anlegg",
    scopeNote:
      "Dette er et tillegg fra DLE hos Lnett. Det er ikke et krav i FSE for arbeid i andre nettselskap.",
    checks: [
      "Godkjent virksomhet",
      "Installatør har gjennomført opplæring",
      "Sikkerhetskort er mottatt og kvittert i Permitto",
      "Elektromontører har gjennomført opplæring",
      "Installatørkort er kvittert i Permitto",
      "Dokumenterte rutiner",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.9",
        documentId: "38",
        title: "Rutine for å melde jobber til nettselskap",
      },
    ],
    routineTerms: ["kabelskap", "lnett", "permitto"],
    evidence: [],
  },
  {
    id: "30B",
    gruppe: "FSE",
    title: "Selvbetjent målermontasje",
    question: "Er virksomheten godkjent for selvbetjent målermontasje, og foreligger dokumenterte rutiner?",
    dleCode: "107100500",
    legalRef: "FSE § 10. Tillegget gjelder arbeid i Lnetts anlegg",
    scopeNote: "Tillegg fra DLE hos Lnett, ikke et generelt krav i FSE.",
    checks: ["Godkjent virksomhet", "Dokumenterte rutiner"],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.9",
        documentId: "38",
        title: "Rutine for å melde jobber til nettselskap",
      },
    ],
    routineTerms: ["målermontasje", "målerbytte"],
    evidence: [],
  },
  {
    id: "30C",
    gruppe: "FSE",
    title: "Ny installasjon og byggestrøm i Lnetts anlegg",
    question: "Er virksomheten godkjent for ny installasjon og byggestrøm i Lnetts anlegg, og foreligger dokumenterte rutiner?",
    dleCode: "107100500",
    legalRef: "FSE § 10 og FEL § 14. Tillegget gjelder arbeid i Lnetts anlegg",
    scopeNote:
      "Tillegg fra DLE hos Lnett. Melding før utførelse og endring følger FEL § 14, med de unntakene forskriften selv angir.",
    checks: ["Godkjent virksomhet", "Dokumenterte rutiner", "Melding etter FEL § 14 der forskriften krever det"],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.9",
        documentId: "38",
        title: "Rutine for å melde jobber til nettselskap",
      },
    ],
    routineTerms: ["byggestrøm", "melding til netteier", "forhåndsmelding"],
    evidence: [],
  },
  {
    id: "31",
    gruppe: "FSE",
    title: "Etterlevelse av FSE",
    question: "Har virksomheten sørget for at aktiviteter som reguleres av FSE, blir utført forsvarlig?",
    dleCode: "107030100",
    legalRef: "FSE § 3, jf. § 7",
    checks: [
      "Systematisk kontroll med at forskriften følges",
      "Interne rutiner følges opp",
      "Delegering av myndighet ved planlegging er tydelig",
    ],
    handbooks: [
      {
        book: "Ledelse",
        punkt: "1.10",
        documentId: "39",
        title: "Systematisk overvåkning og oppfølging av egen internkontroll",
      },
      {
        book: "Ledelse",
        punkt: "1.12",
        documentId: "41",
        title: "Faglig oppfølging av egne ansatte og stikkprøvekontroll",
      },
    ],
    routineTerms: ["fse"],
    evidence: ["inspections"],
  },
  {
    id: "32",
    gruppe: "Utførte arbeider",
    title: "Risikovurdering av anlegget",
    question: "Er det utført tilfredsstillende risikovurdering ved planlegging av anlegget?",
    dleCode: "109160100",
    legalRef: "FEL § 16",
    legalNote:
      "FEL § 16 gjelder planlegging og utførelse av anlegget. Risikovurdering av personsikkerhet på det enkelte arbeidet står i FSE § 10 og ligger under punkt 18. DLE spør særskilt om virksomheten bygger eller tilkobler solcelleanlegg.",
    checks: [
      "Kommentarer i risikovurderingen",
      "Beskrivelse av valg ut fra definert risiko",
      "Kvalitetssikring av risikovurderingen",
      "Avklart om virksomheten bygger eller tilkobler solcelleanlegg",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.25",
        documentId: "25",
        title: "Rutine for risikovurderinger av anlegg",
      },
    ],
    routineTerms: ["fel § 16", "fel §16", "risikovurdering av anlegg", "solcelle"],
    evidence: ["risks"],
  },
  {
    id: "33",
    gruppe: "Utførte arbeider",
    title: "Sluttkontroll",
    question: "Er det gjennomført sluttkontroll av anlegget?",
    dleCode: "109120100",
    legalRef: "FEL § 12 første ledd",
    checks: [
      "Kontroll og prøving før nytt anlegg tas i bruk og etter hver endring",
      "Merking, herunder effektbrytere",
      "Kvalitetssikring av arbeidet",
      "Kvalitetssikring av dokumentasjonen",
      "Sluttkontroll også der byggeplassen er spenningssatt",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.26",
        documentId: "26",
        title: "Rutine for sluttkontroll av elektrisk installasjonsarbeid",
      },
    ],
    routineTerms: ["sluttkontroll"],
    evidence: ["inspections"],
  },
  {
    id: "34",
    gruppe: "Utførte arbeider",
    title: "Samsvarserklæring",
    question: "Kan virksomheten som har utført arbeidet, fremvise erklæring om samsvar for anlegget?",
    dleCode: "109130102",
    legalRef: "FEL § 12 annet og fjerde ledd, jf. § 13",
    legalNote:
      "Erklæringen utstedes etter FEL § 12. FEL § 13 gjelder oppbevaring: eier skal ha erklæringen, og den som utsteder den, skal oppbevare kopi i minst fem år. DLE-skjemaet viser bare til § 13.",
    checks: [
      "Utfylt erklæring",
      "Arbeidsbeskrivelse",
      "Signatur",
      "Eventuell delegering er dokumentert",
      "Erklæringen er levert eier",
      "Kopi oppbevares i minst fem år",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.24",
        documentId: "24",
        title: "Rutine for utfylling av samsvarserklæringer",
      },
    ],
    routineTerms: ["samsvarserklæring", "samsvar"],
    evidence: ["declarations"],
  },
  {
    id: "35",
    gruppe: "Utførte arbeider",
    title: "Dokumentasjon",
    question: "Er det utarbeidet nødvendig underlagsdokumentasjon for anlegget?",
    dleCode: "109120101",
    legalRef: "FEL § 12 tredje og fjerde ledd",
    checks: [
      "Dokumentasjon som gjør det mulig å vurdere samsvar",
      "Levert eier",
      "Tekniske opplysninger på tavleskjema",
      "Skjult varme",
      "Monteringsanvisning",
      "Bruksanvisninger",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.27",
        documentId: "27",
        title: "Teknisk dokumentasjon, brukerveiledning og kursfortegnelse",
      },
    ],
    routineTerms: ["kursfortegnelse", "underlagsdokumentasjon", "tavleskjema"],
    evidence: [],
  },
  {
    id: "36",
    gruppe: "Utførte arbeider",
    title: "Feil i levert anlegg",
    question: "Er utstyr eller anleggsdeler montert feil?",
    dleCode: "109360100",
    legalRef: "FEL § 9 annet ledd og § 10",
    legalNote:
      "Gjeldende FEL har ikke § 36. Den som utfører eller endrer anlegget, er ansvarlig for at arbeidet er i samsvar med forskriften. Sikkerhetsnivået følger FEL § 10 og kapittel V.",
    checks: [
      "Sluttkontrollen har fanget feil montasje",
      "Feil er rettet før anlegget leveres",
      "Alvorlige feil som er påpekt i tilsynsvedtak, prioriteres etter FEK § 4",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.26",
        documentId: "26",
        title: "Rutine for sluttkontroll av elektrisk installasjonsarbeid",
      },
      {
        book: "Ansatt",
        punkt: "1.28",
        documentId: "28",
        title: "Retningslinjer for arbeid i eksisterende elektriske anlegg",
      },
    ],
    routineTerms: ["sluttkontroll", "montasjefeil"],
    evidence: ["incidents"],
  },
  {
    id: "37",
    gruppe: "Egne lokaler",
    title: "Eget elektrisk anlegg og utstyr",
    question:
      "Har virksomheten rutiner for kontroll og vedlikehold av det elektriske anlegget og eget elektrisk utstyr i lokalene?",
    dleCode: "101050800",
    legalRef: "FEL § 9 første ledd, jf. internkontrollforskriften § 5 sjuende strekpunkt",
    legalNote:
      "DLE har kodet punktet som avviksrutine. Plikten til ettersyn og vedlikehold av egne anlegg står i FEL § 9. Der virksomheten ikke eier bygget, kan bekreftelse fra eier brukes for bygningsanlegget. Eget utstyr som virksomheten bruker, skal likevel følges opp.",
    checks: [
      "Rutine for eget elektrisk anlegg, eller bekreftelse fra eier av bygget",
      "Rutine for eget elektrisk utstyr i lokalene",
      "Oversikt over andre lokaler og boliger virksomheten eier, med adresse",
    ],
    handbooks: [
      {
        book: "Ansatt",
        punkt: "1.22",
        documentId: "30",
        title: "Arbeidsmiljø, elektrisk utstyr, brann og stoffkartotek",
      },
    ],
    routineTerms: ["periodisk kontroll", "eget anlegg", "elektrisk utstyr"],
    evidence: ["inspections"],
  },
  {
    id: "38",
    gruppe: "Egne lokaler",
    title: "Verifikasjon av lokalene",
    question: "Verifikasjon av virksomhetens lokaler.",
    dleCode: "–",
    legalRef: "El-tilsynsloven §§ 3 og 5, jf. FEL § 9",
    legalNote:
      "Punktet er DLEs stikkprøve i lokalene under besøket. Det er ikke et dokument virksomheten skal fylle ut på forhånd. Tilsynet skal ha uhindret adgang og skal legitimere seg.",
    checks: [
      "Tilgang til tavlerom og andre rom der anlegget ikke er beskyttet mot berøring",
      "Kursfortegnelse og merking er tilgjengelig på stedet",
    ],
    handbooks: [],
    routineTerms: [],
    evidence: [],
    siteOnly: true,
  },
];

export function getDlePunkt(id: string): DlePunkt | undefined {
  return DLE_PUNKTER.find((punkt) => punkt.id === id);
}
