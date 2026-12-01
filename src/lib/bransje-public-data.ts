/**
 * Offentlig bransjedata for marketing-sider.
 * Kobles til BRANSJE_MODULES for moduler, men inneholder
 * markedsføringsinnhold, USPer, lovkrav og SEO-data.
 */

import type { LucideIcon } from "lucide-react";
import {
  HardHat,
  Zap,
  Anchor,
  Ship,
  Fuel,
  Fish,
  Mountain,
  HeartPulse,
  GraduationCap,
  UtensilsCrossed,
  TreePine,
  Truck,
  Factory,
  ShoppingBag,
  Wheat,
  Monitor,
  Building2,
  AlertCircle,
  ShieldCheck,
  BookOpen,
  ClipboardCheck,
  Flame,
  ListChecks,
  Target,
  FileText,
  Beaker,
  FlaskConical,
  Scale,
  Wine,
  Wrench,
} from "lucide-react";

// ── Modulbeskrivelser ────────────────────────────────────────────────────────

export interface ModuleDescription {
  path: string;
  name: string;
  shortName: string;
  description: string;
  icon: LucideIcon;
}

export const MODULE_DESCRIPTIONS: Record<string, ModuleDescription> = {
  "/dashboard/hms-handbok": {
    path: "/dashboard/hms-handbok",
    name: "Levende HMS-håndbok",
    shortName: "HMS-håndbok",
    description: "Håndbok med versjonskontroll og signering. Veiviseren legger inn standardtekst for bransjen.",
    icon: BookOpen,
  },
  "/dashboard/incidents": {
    path: "/dashboard/incidents",
    name: "Avvik og hendelser",
    shortName: "Avvik",
    description: "Rapportering, årsaksanalyse (5 Whys) og oppfølging av avvik",
    icon: AlertCircle,
  },
  "/dashboard/risks": {
    path: "/dashboard/risks",
    name: "Risikovurdering",
    shortName: "Risiko",
    description: "5x5-matrise, bransjemaler og handlingsplan med ansvarlig og frist",
    icon: Target,
  },
  "/dashboard/rutiner": {
    path: "/dashboard/rutiner",
    name: "Rutiner og prosedyrer",
    shortName: "Rutiner",
    description: "Versjonerte rutiner med lesebekreftelse og gjennomgangspåminnelser",
    icon: FileText,
  },
  "/dashboard/inspections": {
    path: "/dashboard/inspections",
    name: "Vernerunder",
    shortName: "Vernerunder",
    description: "Digitale sjekklister, bildeopptak og automatisk tiltaksoppfølging",
    icon: ShieldCheck,
  },
  "/dashboard/training": {
    path: "/dashboard/training",
    name: "Opplæring og kompetanse",
    shortName: "Opplæring",
    description: "Kompetansematrise, sertifikatstyring og utløpsvarsler",
    icon: GraduationCap,
  },
  "/dashboard/fire-drills": {
    path: "/dashboard/fire-drills",
    name: "Brannøvelser",
    shortName: "Brannøvelser",
    description: "Planlegging, gjennomføring og dokumentasjon av brannøvelser",
    icon: Flame,
  },
  "/dashboard/annual-hms-plan": {
    path: "/dashboard/annual-hms-plan",
    name: "Årlig HMS-plan",
    shortName: "HMS-plan",
    description: "Årshjul med aktiviteter, frister og ansvarlige",
    icon: ListChecks,
  },
  "/dashboard/sja": {
    path: "/dashboard/sja",
    name: "Sikker Jobb Analyse (SJA)",
    shortName: "SJA",
    description: "Risikovurdering før farlige arbeidsoperasjoner",
    icon: ClipboardCheck,
  },
  "/dashboard/chemicals": {
    path: "/dashboard/chemicals",
    name: "Stoffkartotek",
    shortName: "Stoffkartotek",
    description: "Oversikt over kjemikalier med sikkerhetsdatablad og eksponeringsvurdering",
    icon: Beaker,
  },
  "/dashboard/exposure-register": {
    path: "/dashboard/exposure-register",
    name: "Eksponeringsregister",
    shortName: "Eksponering",
    description: "Registrering av arbeidstakeres eksponering for helsefarlige stoffer",
    icon: FlaskConical,
  },
  "/dashboard/construction-compliance": {
    path: "/dashboard/construction-compliance",
    name: "Byggherreforskriften",
    shortName: "SHA/Bygg",
    description: "SHA-plan og koordinering etter byggherreforskriften",
    icon: HardHat,
  },
  "/dashboard/samsvarserklaringer": {
    path: "/dashboard/samsvarserklaringer",
    name: "Samsvarserklæringer",
    shortName: "Samsvar",
    description: "Samsvarserklæringer for elektriske anlegg, samlet og søkbare",
    icon: Scale,
  },
  "/dashboard/utstyr": {
    path: "/dashboard/utstyr",
    name: "Utstyr med godkjenning",
    shortName: "Utstyr",
    description: "Sakkyndig kontroll, leverandør og gyldig attest for arbeidsutstyr",
    icon: Wrench,
  },
  "/dashboard/ik-mat": {
    path: "/dashboard/ik-mat",
    name: "IK-mat og HACCP",
    shortName: "IK-mat",
    description: "Temperatur, varemottak, renhold, allergener, sporbarhet og HACCP",
    icon: UtensilsCrossed,
  },
  "/dashboard/skjenking": {
    path: "/dashboard/skjenking",
    name: "Internkontroll skjenking",
    shortName: "Skjenking",
    description: "Skjenkeregler, alderskontroll, beruselse, bortvisning og dokumentasjon",
    icon: Wine,
  },
  "/dashboard/bht-nattarbeid": {
    path: "/dashboard/bht-nattarbeid",
    name: "BHT og nattarbeid",
    shortName: "BHT/Natt",
    description: "Oversikt over nattarbeid og hvem som skal tilbys helseundersøkelse. Undersøkelsen gjøres av bedriftshelsetjenesten.",
    icon: HeartPulse,
  },
  "/dashboard/transport": {
    path: "/dashboard/transport",
    name: "Transportmodul",
    shortName: "Transport",
    description: "Kjøretøykontroll, sjåføropplæring og transportdokumentasjon",
    icon: Truck,
  },
  "/dashboard/aktivitetssikkerhet": {
    path: "/dashboard/aktivitetssikkerhet",
    name: "Aktivitetssikkerhet",
    shortName: "Aktivitet",
    description: "Sikkerhetsvurdering av opplevelsesaktiviteter og guidede turer",
    icon: TreePine,
  },
  "/dashboard/moc": {
    path: "/dashboard/moc",
    name: "Endringsstyring",
    shortName: "Endring",
    description: "Vurdering og godkjenning før en endring i anlegg, rutine eller utstyr tas i bruk",
    icon: Scale,
  },
  "/dashboard/bcm": {
    path: "/dashboard/bcm",
    name: "Beredskap",
    shortName: "Beredskap",
    description: "Beredskapsplaner, evakuering, hendelser og krisekommunikasjon",
    icon: ShieldCheck,
  },
};

// ── Bransjedata ──────────────────────────────────────────────────────────────

export interface BransjePublicData {
  key: string;
  slug: string;
  label: string;
  description: string;
  icon: LucideIcon;
  heroTitle: string;
  heroDescription: string;
  usps: string[];
  legalRefs: { law: string; description: string }[];
  scenarios: { title: string; description: string }[];
  faqs: { question: string; answer: string }[];
  extraModulePaths: string[];
}

export const BRANSJE_PUBLIC_DATA: BransjePublicData[] = [
  {
    key: "construction",
    slug: "bygg-og-anlegg",
    label: "Bygg og anlegg",
    description: "Byggeplasser, entreprenører, håndverkere og anleggsarbeid",
    icon: HardHat,
    heroTitle: "SJA, SHA-plan og avvik på mobilen.",
    heroDescription: "HMS-system for bygg og anlegg, med sikker jobb-analyse, SHA-plan etter byggherreforskriften, stoffkartotek og avvik. 300 kr/mnd eks. mva, ubegrenset antall brukere.",
    usps: [
      "SJA før risikofylt arbeid, med godkjenning før jobben starter",
      "SHA-plan og koordinering etter byggherreforskriften",
      "Stoffkartotek og eksponeringsregister for støv, sveiserøyk og kjemikalier",
      "Vernerunde med bilde, og avvik med ansvarlig og frist",
    ],
    legalRefs: [
      { law: "Byggherreforskriften", description: "SHA-plan, koordinering og informasjon til dem som arbeider på bygge- eller anleggsplassen." },
      { law: "AML § 3-1", description: "Arbeidsgiver skal kartlegge farer, vurdere risiko og sette inn tiltak." },
      { law: "Forskrift om utførelse av arbeid", description: "Krav ved arbeid i høyden, graving og stillas." },
      { law: "IK-HMS § 5", description: "Skriftlige rutiner, avvik og oppfølging av det systematiske HMS-arbeidet." },
    ],
    scenarios: [
      { title: "SJA før støping", description: "Formann oppretter sikker jobb-analyse på mobil, skriver farer og tiltak, og får godkjenning før betongarbeidet starter." },
      { title: "Vernerunde på plassen", description: "Verneombudet går sjekklisten og tar bilde. Avviket får en ansvarlig og en frist." },
      { title: "Nestenulykke", description: "Hendelsen meldes fra plassen. Saken står åpen til tiltaket er gjort, og rutinen oppdateres hvis det trengs." },
    ],
    faqs: [
      { question: "Hva får en byggbedrift med?", answer: "Sikker jobb-analyse, SHA-plan, stoffkartotek, eksponeringsregister, utstyrskontroll, avvik, risiko, vernerunde, opplæring og HMS-håndbok. Veiviseren legger inn standardtekst for bygg og anlegg." },
      { question: "Erstatter systemet SHA-koordinator?", answer: "Nei. Koordinator er fortsatt en person. Systemet holder SHA-planen, risikovurderingene og avvikene samlet, slik at de kan vises frem." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding og 3 måneders oppsigelse." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/exposure-register", "/dashboard/construction-compliance", "/dashboard/utstyr"],
  },
  {
    key: "elektro",
    slug: "elektro-og-energi",
    label: "Elektro og energi",
    description: "Elektrisk installasjon, energiselskap og nettselskap",
    icon: Zap,
    heroTitle: "SJA, samsvar og sertifikater samlet.",
    heroDescription: "HMS-system for elektro og energi. Sikker jobb-analyse før arbeid på elektriske anlegg, samsvarserklæringer og oversikt over fagbrev og kurs. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før arbeid på eller nær elektriske anlegg",
      "Samsvarserklæringer samlet, knyttet til anlegget",
      "Stoffkartotek for midler brukt i installasjonen",
      "Varsel før fagbrev, kurs og autorisasjon går ut",
    ],
    legalRefs: [
      { law: "FSE", description: "Sikkerhet ved arbeid på og drift av elektriske anlegg. Planlegging og sikker jobb-analyse hører hjemme her." },
      { law: "FEL", description: "Utførelse, dokumentasjon og kontroll av elektriske lavspenningsanlegg." },
      { law: "NEK 400", description: "Normen samsvarserklæringen for lavspenningsanlegg viser til. HMS Nova er ikke normen, men stedet erklæringen oppbevares." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging for virksomhetens eget HMS-arbeid." },
    ],
    scenarios: [
      { title: "SJA før jobben", description: "Montøren skriver sikker jobb-analyse for arbeidet, med farer og tiltak, før anlegget berøres." },
      { title: "Samsvar etter installasjon", description: "Erklæringen legges på anlegget i systemet, så den finnes igjen ved reklamasjon og tilsyn. Den skrives av den som er ansvarlig for arbeidet." },
      { title: "Kurs som går ut", description: "Lederen ser hvilke sertifikater som utløper, og kan sette oppfriskning før noen sendes på jobb uten gyldig kompetanse." },
    ],
    faqs: [
      { question: "Lager systemet samsvarserklæringen selv?", answer: "Nei. Den som er ansvarlig for arbeidet skriver erklæringen. HMS Nova samler erklæringene, så de kan finnes igjen på anlegget." },
      { question: "Dekker dette både bedrift og anlegg?", answer: "Ja. HMS-håndbok, avvik og opplæring gjelder bedriften. SJA og samsvar gjelder det enkelte oppdraget." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/samsvarserklaringer", "/dashboard/utstyr"],
  },
  {
    key: "offshore",
    slug: "offshore-og-petroleum",
    label: "Offshore og petroleum",
    description: "Offshore-installasjoner, rigg og vedlikehold",
    icon: Anchor,
    heroTitle: "SJA, kjemikalier og beredskap på ett sted.",
    heroDescription: "HMS-system for entreprenører og mannskap i offshore og petroleum. Sikker jobb-analyse, stoffkartotek, eksponering og beredskapsplan. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før løft, vedlikehold og annet risikofylt arbeid",
      "Stoffkartotek og eksponeringsregister for kjemikalier",
      "Beredskapsplan med varsling, øvelse og evaluering",
      "Kompetanse med varsel før offshorekurs går ut",
    ],
    legalRefs: [
      { law: "Rammeforskriften", description: "Overordnede krav til helse, miljø og sikkerhet i petroleumsvirksomheten." },
      { law: "Styringsforskriften", description: "Styring av risiko, avvik og oppfølging hos den ansvarlige." },
      { law: "Aktivitetsforskriften", description: "Krav til hvordan aktivitetene på innretningen utføres." },
      { law: "IK-HMS § 5", description: "Gjelder virksomhetens systematiske HMS-arbeid på land. Sokkelen følger petroleumsregelverket." },
    ],
    scenarios: [
      { title: "SJA før løft", description: "Kranfører og koordinator skriver sikker jobb-analyse og godkjenner den før løftet starter." },
      { title: "Øvelse", description: "Beredskapsleder planlegger øvelsen, registrerer hvem som deltok, og skriver hva som skal endres etterpå." },
      { title: "Kjemikalier", description: "Eksponering for boreslam og andre stoffer logges på personen. Grenseverdien vurderes mot det som er målt og skrevet inn, ikke av seg selv." },
    ],
    faqs: [
      { question: "Er dette operatørens styringssystem?", answer: "Nei. Petroleumstilsynet fører tilsyn med den ansvarlige operatørens system. HMS Nova er bedriftens eget sted for SJA, avvik, kjemikalier, kompetanse og beredskap." },
      { question: "Føres hviletid her?", answer: "Nei. Arbeidstid og hviletid offshore føres i det systemet som er avtalt for innretningen. HMS Nova holder HMS-dokumentasjonen." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/exposure-register", "/dashboard/utstyr"],
  },
  {
    key: "marine",
    slug: "maritim-og-sjofart",
    label: "Maritim og sjøfart",
    description: "Skip, verft, havn og maritim service",
    icon: Ship,
    heroTitle: "SJA, kjemikalier og sertifikater for mannskap.",
    heroDescription: "HMS-system for verft, havn og maritim service, og for arbeidsmiljøet til ansatte om bord. SJA, stoffkartotek, eksponering og sertifikater. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før varmt arbeid, vedlikehold og arbeid om bord",
      "Stoffkartotek for maling, løsemidler og andre kjemikalier",
      "Eksponeringsregister for støy, vibrasjon og kjemikalier",
      "Maritime sertifikater med dato for utløp",
    ],
    legalRefs: [
      { law: "Skipssikkerhetsloven", description: "Sikkerhet og arbeidsmiljø for den som arbeider om bord." },
      { law: "ISM-koden", description: "Rederiets sikkerhetsstyring for skipet. HMS Nova erstatter ikke DOC eller SMC." },
      { law: "AML § 3-1", description: "Gjelder virksomhet på land, som verft og havn: kartlegging, risiko og tiltak." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging i virksomhetens systematiske HMS-arbeid." },
    ],
    scenarios: [
      { title: "Varmt arbeid", description: "Før sveising skrives sikker jobb-analyse med brannvakt og godkjenning. Saken ligger igjen etterpå." },
      { title: "Støy", description: "Eksponering i maskinrom logges på personen. Dere skriver inn målt verdi og sammenligner med grenseverdien. Systemet regner ikke dose av seg selv." },
      { title: "Vernerunde på verft", description: "Sjekkliste for stillas, orden og brannvern, med bilde der noe skal rettes." },
    ],
    faqs: [
      { question: "Er dette et ISM-system?", answer: "Nei. ISM-koden og skipets sikkerhetssertifikater ligger hos rederiet. HMS Nova holder bedriftens HMS: avvik, SJA, kjemikalier, kompetanse og håndbok." },
      { question: "Kan mannskap melde fra fra båten?", answer: "Ja, fra mobil når de har nett. Avviket får ansvarlig og frist, og kan følges til det er lukket." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/exposure-register", "/dashboard/utstyr"],
  },
  {
    key: "oil_gas",
    slug: "olje-og-gass",
    label: "Olje og gass",
    description: "Raffineri, petrokjemi og gassanlegg på land",
    icon: Fuel,
    heroTitle: "SJA, endringsstyring og stoffkartotek.",
    heroDescription: "HMS-system for raffineri, petrokjemi og gassanlegg. Sikker jobb-analyse, endringsstyring, stoffkartotek og eksponeringsregister. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før arbeid i lukket rom, vedlikehold og driftsstans",
      "Endring vurderes og godkjennes før den tas i bruk",
      "Stoffkartotek og eksponeringsregister for hydrokarboner og kjemikalier",
      "Beredskapsøvelse med deltakere, evaluering og tiltak",
    ],
    legalRefs: [
      { law: "Storulykkeforskriften", description: "Forebygging av storulykker hos virksomheter som håndterer farlige kjemikalier over terskelmengdene." },
      { law: "Forskrift om håndtering av farlig stoff", description: "Oppbevaring, bruk og dokumentasjon av farlig stoff." },
      { law: "AML § 3-1", description: "Kartlegging, risikovurdering og tiltak i arbeidsmiljøet." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging. Tilsynet ser etter at dette er gjort, ikke etter et bestemt produkt." },
    ],
    scenarios: [
      { title: "Arbeid i tank", description: "SJA skrives med gassmåling, ventilasjon og redning før noen går inn. Driftsleder godkjenner i systemet." },
      { title: "Ny kjemikalie", description: "Sikkerhetsdatabladet legges i stoffkartoteket, risikoen vurderes, og de som blir eksponert registreres." },
      { title: "Øvelse", description: "Deltakere og evaluering skrives ned. Tiltakene får ansvarlig og frist, og følges til de er lukket." },
    ],
    faqs: [
      { question: "Gjelder siden offshore?", answer: "Nei. Offshore og innretninger på sokkelen har en egen side. Denne gjelder landanlegg som raffineri, petrokjemi og gassbehandling." },
      { question: "Oppfyller systemet storulykkeforskriften av seg selv?", answer: "Nei. Forskriften stiller krav til virksomheten. HMS Nova er stedet SJA, endringer, kjemikalier, øvelser og avvik dokumenteres." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/exposure-register", "/dashboard/utstyr"],
  },
  {
    key: "fiskeri",
    slug: "fiskeri-og-havbruk",
    label: "Fiskeri og havbruk",
    description: "Fiske, oppdrett, foredling og havbruk",
    icon: Fish,
    heroTitle: "SJA og stoffkartotek for merd og fartøy.",
    heroDescription: "HMS-system for fiskeri og havbruk. Sikker jobb-analyse for arbeid på merd og fartøy, stoffkartotek for behandlingskjemikalier og oversikt over sertifikater. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før arbeid på merd, not og fartøy",
      "Stoffkartotek for avlusnings- og behandlingskjemikalier",
      "Sertifikater med varsel før de går ut",
      "Avvik fra mobil på båt og anlegg, når det er nett",
    ],
    legalRefs: [
      { law: "AML § 3-1", description: "Arbeidsgiver skal kartlegge farer og sette inn tiltak, også på anlegg og fartøy der loven gjelder." },
      { law: "Skipssikkerhetsloven", description: "Sikkerhet for arbeid på fiskefartøy. HMS Nova erstatter ikke fartøyets egne sertifikater." },
      { law: "Forskrift om utførelse av arbeid", description: "Kjemikalier skal være vurdert, og sikkerhetsdatablad skal være tilgjengelig." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging i det systematiske HMS-arbeidet." },
    ],
    scenarios: [
      { title: "Arbeid på merd", description: "SJA skrives før notskifte eller annet arbeid over sjø, med tiltak og godkjenning før start." },
      { title: "Avlusning", description: "Kjemikaliet ligger i stoffkartoteket med sikkerhetsdatablad. De som skal bruke det, ser bladet og rutinen på mobil." },
      { title: "Sertifikat", description: "Oversikten viser hvem som har gyldig sertifikat, og varsler før utløp. Den henter ikke status fra myndighetene." },
    ],
    faqs: [
      { question: "Er dette godkjent av Mattilsynet eller Sjøfartsdirektoratet?", answer: "Nei. De fører tilsyn med virksomheten. HMS Nova er bedriftens system for avvik, SJA, kjemikalier og kompetanse." },
      { question: "Finnes det eksponeringsregister her?", answer: "Ikke som egen modul for denne bransjen. Kjemikaliene og sikkerhetsdatabladene ligger i stoffkartoteket. Eksponering kan beskrives i risikovurderingen." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/utstyr"],
  },
  {
    key: "bergverk",
    slug: "bergverk-og-gruvedrift",
    label: "Bergverk og gruvedrift",
    description: "Gruver, steinbrudd, pukkverk og mineralutvinning",
    icon: Mountain,
    heroTitle: "SJA, støv og sprengstoff dokumentert.",
    heroDescription: "HMS-system for bergverk og gruvedrift. Sikker jobb-analyse for sprengning og boring, eksponeringsregister for støv og vibrasjon, og stoffkartotek. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før sprengning, boring og knusing",
      "Eksponeringsregister for kvartsstøv, støy og vibrasjon",
      "Stoffkartotek for sprengstoff og kjemikalier",
      "Utstyr med kontrollfrist, og avvik med ansvarlig",
    ],
    legalRefs: [
      { law: "AML § 3-1", description: "Kartlegging og tiltak for arbeidsmiljøet i dagbrudd og under jord." },
      { law: "Forskrift om tiltaks- og grenseverdier", description: "Grenseverdier for kjemisk og fysisk eksponering, blant annet støv og støy." },
      { law: "Forskrift om håndtering av eksplosjonsfarlig stoff", description: "Krav til oppbevaring og bruk ved sprengning. Selve tillatelsen ligger hos myndigheten." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging som kan vises ved tilsyn." },
    ],
    scenarios: [
      { title: "Sprengning", description: "Bergsprenger skriver SJA med sikkerhetssone, varsling og evakuering. Ansvarlig godkjenner før salven." },
      { title: "Støv", description: "Målt støveksponering skrives på personen og sammenlignes med grenseverdien. Systemet varsler ikke av seg selv når en måler overskrides." },
      { title: "Utstyr", description: "Borerigg og knuser ligger med siste kontroll og neste frist, så attestene ikke bare finnes i en perm." },
    ],
    faqs: [
      { question: "Sender systemet rapporter til Direktoratet for mineralforvaltning?", answer: "Nei. Dere dokumenterer SJA, eksponering og avvik i HMS Nova, og tar det med dere når tilsynet ber om det." },
      { question: "Har avvik GPS?", answer: "Nei. Stedet skrives i teksten. Det ligger ikke en posisjonslogg på hendelsen." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/exposure-register", "/dashboard/utstyr"],
  },
  {
    key: "healthcare",
    slug: "helse-og-omsorg",
    label: "Helse og omsorg",
    description: "Sykehus, legekontor, sykehjem, hjemmetjeneste og omsorg",
    icon: HeartPulse,
    heroTitle: "Avvik, kjemikalier og nattarbeid for de ansatte.",
    heroDescription: "HMS-system for arbeidsmiljøet i helse og omsorg. Avvik for de ansatte, stoffkartotek, eksponering og oversikt over nattarbeid. 300 kr/mnd eks. mva.",
    usps: [
      "Avvik når en ansatt skader seg, blir stukket eller utsettes for trusler",
      "Stoffkartotek for desinfeksjon og rengjøring",
      "Eksponeringsregister for biologiske og kjemiske faktorer",
      "Oversikt over hvem som arbeider natt og skal tilbys helseundersøkelse",
    ],
    legalRefs: [
      { law: "AML § 3-1", description: "Arbeidsgiver skal kartlegge farer og risiko for de ansatte, og sette inn tiltak." },
      { law: "AML § 4-1 og § 4-3", description: "Arbeidsmiljøet skal være forsvarlig, også det psykososiale." },
      { law: "AML § 10-11", description: "Nattarbeidere skal tilbys helseundersøkelse. Undersøkelsen gjøres av bedriftshelsetjenesten, ikke av HMS Nova." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging. Pasientavvik i helsetjenesten er et eget system." },
    ],
    scenarios: [
      { title: "Stikkskade", description: "Den ansatte melder hendelsen på mobil. Avviket får ansvarlig og frist. Det er arbeidsmiljøsaken, ikke pasientjournalen." },
      { title: "Nattarbeid", description: "Oversikten viser hvem som går natt, og hvem som skal tilbys undersøkelse. Innkallingen sendes av bedriftshelsetjenesten." },
      { title: "Rengjøring", description: "Middelet ligger i stoffkartoteket. Eksponering skrives i registeret når det er relevant for personen." },
    ],
    faqs: [
      { question: "Er HMS Nova en bedriftshelsetjeneste?", answer: "Nei. Bedriftshelsetjenesten er en godkjent ordning, og undersøkelsen gjøres der. HMS Nova viser hvem som skal tilbys den." },
      { question: "Kan vi legge pasientavvik her?", answer: "Nei. Systemet er for de ansattes arbeidsmiljø. Pasienthendelser hører hjemme i virksomhetens kvalitetssystem for helsehjelpen." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele virksomheten, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/chemicals", "/dashboard/exposure-register", "/dashboard/bht-nattarbeid"],
  },
  {
    key: "education",
    slug: "utdanning",
    label: "Utdanning",
    description: "Barnehager, skoler, høyskoler og universiteter",
    icon: GraduationCap,
    heroTitle: "HMS for de ansatte, ikke elevsakene.",
    heroDescription: "HMS-system for ansatte i skole og barnehage. Avvik, brannøvelse, stoffkartotek for lab og verksted, og HMS-håndbok. 300 kr/mnd eks. mva.",
    usps: [
      "Avvik og tiltak for de ansattes arbeidsmiljø",
      "Stoffkartotek for laboratorier, verksted og renhold",
      "Brannøvelse med tid, observasjon og oppfølging",
      "Rutiner med lesebekreftelse for ansatte og vikarer",
    ],
    legalRefs: [
      { law: "AML § 3-1 og § 4-1", description: "Arbeidsgiver skal ha et forsvarlig arbeidsmiljø for lærere, assistenter og andre ansatte." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging i det systematiske HMS-arbeidet." },
      { law: "Barnehageloven § 9", description: "Barnehagens internkontroll. HMS-delen for de ansatte kan ligge her. Barnas miljø er en egen plikt." },
      { law: "Opplæringsloven § 12-2", description: "Elevenes rett til et trygt og godt skolemiljø. Det er skolens saksgang, ikke dette HMS-systemet." },
    ],
    scenarios: [
      { title: "Kjemiforsøk", description: "Læreren vurderer risikoen og slår opp sikkerhetsdatabladet i stoffkartoteket før forsøket." },
      { title: "Brannøvelse", description: "Rektor planlegger øvelsen, skriver evakueringstid og hva som skal rettes, og følger tiltaket til det er gjort." },
      { title: "Ødelagt utstyr", description: "En ansatt melder avvik. Vaktmester får saken med frist. Det er et arbeidsmiljøavvik, ikke en elevsak." },
    ],
    faqs: [
      { question: "Kan vi føre mobbesaker her?", answer: "Nei. Elevenes skolemiljø følger opplæringsloven § 12-2, med aktivitetsplikt og skriftlig plan. Det er en egen saksgang. HMS Nova er arbeidsmiljøet for de ansatte." },
      { question: "Passer det for barnehage?", answer: "Ja, for de ansattes HMS og for rutinene i internkontrollen. Barnas barnehagemiljø etter barnehageloven følges i barnehagens egen sak." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele virksomheten, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/chemicals"],
  },
  {
    key: "hospitality",
    slug: "hotell-og-restaurant",
    label: "Hotell og restaurant",
    description: "Hoteller, restauranter, kafeer, catering og kantine",
    icon: UtensilsCrossed,
    heroTitle: "IK-mat, allergener og HMS for de ansatte.",
    heroDescription: "HMS-system for hotell og restaurant. IK-mat med HACCP, temperatur og allergener, stoffkartotek, og oversikt over nattarbeid. 300 kr/mnd eks. mva.",
    usps: [
      "IK-mat med HACCP, temperatur, varemottak og renhold",
      "Allergener på rettene, tilgjengelig for de som serverer",
      "Stoffkartotek for rengjøringsmidler",
      "Nattarbeid med oversikt over hvem som skal tilbys helseundersøkelse",
    ],
    legalRefs: [
      { law: "IK-mat-forskriften", description: "Internkontroll for næringsmiddelvirksomhet: fareanalyse, rutiner, avvik og oppfølging." },
      { law: "Forordning (EF) 852/2004 artikkel 5", description: "HACCP-prinsippene for virksomheter som håndterer mat." },
      { law: "Forordning (EU) 1169/2011", description: "Informasjon om de 14 allergenene til gjesten." },
      { law: "Alkoholforskriften", description: "Internkontroll for den som har skjenkebevilling. Modulen brukes bare der det skjenkes." },
      { law: "AML § 10-11 og IK-HMS § 5", description: "Nattarbeid skal tilbys helseundersøkelse. HMS-rutinene for de ansatte følger internkontrollforskriften." },
    ],
    scenarios: [
      { title: "Temperatur", description: "Kokken skriver temperaturen på kjøl og frys. Et avvik får tiltak og frist, det lukkes ikke før det er skrevet hva som ble gjort." },
      { title: "Ny rett", description: "Allergenene merkes på retten, så servitøren kan svare gjesten uten å lete i en perm." },
      { title: "Natt på hotellet", description: "Oversikten viser hvem som arbeider natt. Helseundersøkelsen gjøres av bedriftshelsetjenesten." },
    ],
    faqs: [
      { question: "Gir systemet smilefjes?", answer: "Nei. Mattilsynet setter karakteren. HMS Nova holder temperatur, renhold, avvik og HACCP, som er det dere viser frem på tilsyn." },
      { question: "Må vi ha skjenkemodulen?", answer: "Bare hvis dere har skjenkebevilling. Den ligger klar for hotell og restaurant, og brukes til internkontrollen for skjenking." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. IK-mat følger med. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/chemicals", "/dashboard/ik-mat", "/dashboard/skjenking", "/dashboard/bht-nattarbeid"],
  },
  {
    key: "aktivitet",
    slug: "aktivitet-og-opplevelse",
    label: "Aktivitet og opplevelse",
    description: "Aktivitetsparker, guider, sport og friluftsliv",
    icon: TreePine,
    heroTitle: "Risiko, beredskap og SJA før turen.",
    heroDescription: "HMS-system for aktivitet og opplevelse. Sikkerhetsvurdering av aktiviteten, sikker jobb-analyse, beredskap og avvik fra felt. 300 kr/mnd eks. mva.",
    usps: [
      "Sikkerhetsvurdering før en aktivitet tilbys gjester",
      "SJA for guidet tur, klatring og annet arbeid ute",
      "Beredskapsplan som guiden har på mobil",
      "Kompetanse for guider og instruktører, med utløpsdato",
    ],
    legalRefs: [
      { law: "Produktkontrolloven § 3", description: "Den som tilbyr en aktivitet, skal vise aktsomhet så gjester og andre ikke utsettes for fare." },
      { law: "AML § 3-1", description: "Arbeidsgiver skal kartlegge farer for guidene og de andre ansatte." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging i virksomhetens HMS-arbeid." },
    ],
    scenarios: [
      { title: "Før klatringen", description: "Instruktøren skriver SJA for dagen: vær, utstyr og hva deltakerne må kunne. Jobben starter når den er godkjent." },
      { title: "På tur", description: "Guiden har beredskapsplanen på mobil, med varsling og hva som gjøres hvis noen blir skadet." },
      { title: "Ny aktivitet", description: "Zipline eller en annen ny aktivitet vurderes og godkjennes før den selges. Vurderingen blir liggende." },
    ],
    faqs: [
      { question: "Er dette godkjent av DSB?", answer: "Nei. DSB og forsikringsselskapet vurderer virksomheten. HMS Nova er stedet vurderingen, beredskapen og avvikene er skrevet." },
      { question: "Gjelder det gjestene eller bare de ansatte?", answer: "Sikkerhetsvurderingen gjelder aktiviteten gjestene deltar i. HMS-håndbok, avvik og opplæring gjelder de ansatte." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/aktivitetssikkerhet"],
  },
  {
    key: "transport",
    slug: "transport-og-logistikk",
    label: "Transport og logistikk",
    description: "Gods, buss, drosje, terminal og verksted",
    icon: Truck,
    heroTitle: "Kjøretøykontroll, SJA og sertifikater.",
    heroDescription: "HMS-system for transport og logistikk. Daglig kjøretøykontroll, sikker jobb-analyse, sjåførenes kompetanse og avvik fra mobil. 300 kr/mnd eks. mva.",
    usps: [
      "Sjekkliste for kjøretøyet før tur, med mangel til verksted",
      "SJA før transport som krever egen vurdering, også farlig gods",
      "ADR-kompetanse og andre sertifikater med utløpsdato",
      "Avvik fra førerplassen, og vernerunde på terminal og verksted",
    ],
    legalRefs: [
      { law: "Yrkestransportloven", description: "Løyve og drift. Løyvet utstedes av myndigheten. HMS Nova holder HMS-dokumentasjonen." },
      { law: "Kjøre- og hviletid", description: "Føres i fartsskriveren. HMS Nova erstatter den ikke." },
      { law: "ADR", description: "Opplæring, utstyr og instrukser ved transport av farlig gods. SJA er bedriftens vurdering, ikke fraktbrevet." },
      { law: "IK-HMS § 5 og AML § 3-1", description: "Rutiner, avvik og risikovurdering for sjåfører, terminal og verksted." },
    ],
    scenarios: [
      { title: "Før avgang", description: "Sjåføren går sjekklisten på bilen. En mangel blir et avvik verkstedet kan ta." },
      { title: "Farlig gods", description: "SJA skrives med gods, verneutstyr og hva som gjøres ved uhell. ADR-beviset ligger på sjåføren med utløpsdato." },
      { title: "Uhell på veien", description: "Hendelsen meldes fra mobil. Saken får ansvarlig og lukkes først når tiltaket er skrevet." },
    ],
    faqs: [
      { question: "Erstatter dette fartsskriveren?", answer: "Nei. Kjøre- og hviletid ligger i fartsskriveren. HMS Nova brukes til kontroll av bilen, opplæring, avvik og risiko." },
      { question: "Lager systemet ADR-dokumentene?", answer: "Nei. Fraktbrev og andre transportdokumenter lages der de skal. I HMS Nova ligger vurderingen, rutinene og beviset på at sjåføren har opplæringen." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/transport", "/dashboard/sja", "/dashboard/moc", "/dashboard/utstyr"],
  },
  {
    key: "manufacturing",
    slug: "industri-og-produksjon",
    label: "Industri og produksjon",
    description: "Fabrikker, produksjonsanlegg og verksted",
    icon: Factory,
    heroTitle: "SJA, støy, kjemikalier og utstyr.",
    heroDescription: "HMS-system for industri og produksjon. Sikker jobb-analyse ved stans, stoffkartotek, eksponering for støy og støv, og kontroll av utstyr. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før vedlikehold, ombygging og driftsstans",
      "Stoffkartotek og eksponeringsregister for støy, støv og kjemikalier",
      "Utstyr med sakkyndig kontroll og neste frist",
      "Vernerunde i produksjonen, med avvik og frist",
    ],
    legalRefs: [
      { law: "Forskrift om utførelse av arbeid", description: "Bruk av arbeidsutstyr, og krav ved vedlikehold. Energi skal sikres før noen arbeider på maskinen." },
      { law: "Forskrift om tiltaks- og grenseverdier", description: "Grenseverdier for støy, støv og kjemikalier. Nedre tiltaksverdi for støy er 80 dB(A), øvre er 85." },
      { law: "AML § 3-1", description: "Kartlegging, risiko og tiltak i fabrikken." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging. ISO 45001 er en standard bedriften kan velge. Sertifikatet gis av et sertifiseringsorgan." },
    ],
    scenarios: [
      { title: "Driftsstans", description: "Vedlikeholdsleder skriver SJA før stansen, med hvordan maskinen sikres. Jobben godkjennes før den starter. Det er ikke et eget låsregister." },
      { title: "Støy", description: "Målt eksponering skrives på personen og holdes opp mot grenseverdien. Systemet regner ikke dagsdose av seg selv." },
      { title: "Nytt middel", description: "Sikkerhetsdatabladet lastes opp, risikoen vurderes, og de som skal bruke middelet får rutinen til lesebekreftelse." },
    ],
    faqs: [
      { question: "Har dere Lock-Out/Tag-Out som eget system?", answer: "Nei. Sikring av energi skrives i sikker jobb-analysen og i rutinen før vedlikehold. Det finnes ikke en egen logg over hvem som har hvilken lås." },
      { question: "Blir vi ISO 45001-sertifisert av å bruke systemet?", answer: "Nei. Sertifikatet utstedes av et sertifiseringsorgan. HMS Nova holder avvik, risiko, rutiner og oppfølging som standarden ser etter." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/exposure-register", "/dashboard/utstyr"],
  },
  {
    key: "retail",
    slug: "handel-og-service",
    label: "Handel og service",
    description: "Butikker, kjeder, service og kundebehandling",
    icon: ShoppingBag,
    heroTitle: "Avvik, ergonomi og opplæring i butikken.",
    heroDescription: "HMS-system for handel og service. Avvik, vernerunde, stoffkartotek for renhold og opplæring av vikarer. 300 kr/mnd eks. mva, ubegrenset antall brukere.",
    usps: [
      "Avvik når noen blir truet, skadet eller ser en feil",
      "Vernerunde for kasse, lager og butikklokale",
      "Stoffkartotek for rengjøringsmidler",
      "Opplæring med frist og lesebekreftelse for nyansatte og vikarer",
    ],
    legalRefs: [
      { law: "AML § 4-1 og § 4-3", description: "Forsvarlig arbeidsmiljø, også det psykososiale. Trusler og vold skal forebygges og følges opp." },
      { law: "AML § 4-4", description: "Arbeidet skal tilrettelegges, blant annet for den som står i kasse eller på lager." },
      { law: "IK-HMS § 5", description: "Rutiner, avvik og oppfølging. Det gjelder også en liten butikk." },
    ],
    scenarios: [
      { title: "Trussel", description: "Den ansatte melder hendelsen på mobil etterpå. Saken får ansvarlig, og oppfølgingen skrives før den lukkes." },
      { title: "Kasse og lager", description: "Verneombudet går en sjekkliste for arbeidsstilling, plass og orden. Tiltak får frist." },
      { title: "Ny vikar", description: "Opplæringen tildeles med frist. Vikaren kvitterer for rutinene før de står alene." },
    ],
    faqs: [
      { question: "Er dette for stort for én butikk?", answer: "Nei. Prisen er 300 kr/mnd eks. mva for hele bedriften, uansett om dere er tre eller tretti. Veiviseren legger inn det som trengs for handel." },
      { question: "Får vi en egen ergonomimodul?", answer: "Vurderingen gjøres i risikovurdering og vernerunde. Det ligger ikke et eget måleapparat for kassearbeid." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/chemicals"],
  },
  {
    key: "agriculture",
    slug: "landbruk",
    label: "Landbruk",
    description: "Gårdsdrift, skogbruk, dyrehold og planteproduksjon",
    icon: Wheat,
    heroTitle: "SJA, plantevern og opplæring på gården.",
    heroDescription: "HMS-system for landbruk og skogbruk. Sikker jobb-analyse for hogst og sprøyting, stoffkartotek for plantevernmidler, og opplæring av sesongarbeidere. 300 kr/mnd eks. mva.",
    usps: [
      "SJA før hogst, sprøyting og maskinarbeid",
      "Stoffkartotek for plantevernmidler og gjødsel",
      "Sprøytesertifikat og motorsag med utløpsdato",
      "Opplæring og lesebekreftelse før sesongarbeideren starter",
    ],
    legalRefs: [
      { law: "Forskrift om plantevernmidler", description: "Krav til autorisasjon, bruk og journal for plantevern. Sprøytejournalen er egen. HMS Nova holder stoffkartotek, SJA og sertifikat." },
      { law: "AML § 3-1", description: "Farer skal kartlegges, også ved arbeid alene. Vurderingen skrives i risikovurderingen." },
      { law: "Forskrift om utførelse av arbeid", description: "Bruk av motorsag, traktor og annet arbeidsutstyr." },
      { law: "IK-HMS § 5", description: "Rutiner og avvik. Gjelder når det er arbeidstakere. En som driver alene uten ansatte, har ikke internkontrollplikt etter forskriften." },
    ],
    scenarios: [
      { title: "Hogst", description: "SJA skrives med sikkerhetssone, verneutstyr og hvem som gjør hva, før sagen starter." },
      { title: "Sprøyting", description: "Middelet ligger i stoffkartoteket. Sertifikatets utløp står på personen. Systemet sjekker ikke vær eller autorisasjon mot et register." },
      { title: "Sesonghjelp", description: "Innleid arbeidskraft får rutinene og kvitterer før de starter. Avvik kan meldes fra mobil." },
    ],
    faqs: [
      { question: "Er dette sprøytejournalen?", answer: "Nei. Journalen for plantevern føres der forskriften krever det. I HMS Nova ligger sikkerhetsdatabladet, sikker jobb-analysen og sertifikatet." },
      { question: "Må en som driver alene ha systemet?", answer: "Internkontrollforskriften gjelder virksomheter med arbeidstaker. Mange bruker likevel SJA og stoffkartotek for egen del. Plikten starter når dere har ansatte." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bruket, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: ["/dashboard/sja", "/dashboard/moc", "/dashboard/chemicals", "/dashboard/utstyr"],
  },
  {
    key: "technology",
    slug: "teknologi-og-it",
    label: "Teknologi og IT",
    description: "Programvare, IT-drift, konsulentvirksomhet og kontor",
    icon: Monitor,
    heroTitle: "Ergonomi, brannøvelse og en håndbok som er skrevet.",
    heroDescription: "HMS-system for teknologi og kontor. Risikovurdering av skjermarbeid, avvik, brannøvelse og HMS-håndbok etter internkontrollforskriften. 300 kr/mnd eks. mva.",
    usps: [
      "Risikovurdering av kontorplass, lys og arbeidsstilling",
      "Avvik for det fysiske og det psykososiale arbeidsmiljøet",
      "Brannøvelse med observasjon og tiltak",
      "Håndbok og rutiner med lesebekreftelse for nyansatte",
    ],
    legalRefs: [
      { law: "AML § 4-3", description: "Krav til det psykososiale arbeidsmiljøet." },
      { law: "AML § 4-4", description: "Arbeidet skal tilrettelegges. Det gjelder også skjermarbeid." },
      { law: "AML § 3-1", description: "Farer skal kartlegges og følges opp, også i et kontorlokale." },
      { law: "IK-HMS § 5", description: "Skriftlige rutiner, avvik og systematisk gjennomgang. Gjelder når virksomheten har arbeidstaker." },
    ],
    scenarios: [
      { title: "Kontorrunde", description: "Verneombudet går sjekklisten for stol, skjerm og lys. Justeringer får ansvarlig og frist." },
      { title: "Arbeidsmiljø", description: "Et avvik om belastning eller konflikt skrives og følges til det er lukket. Det er ikke en anonym spørreundersøkelse." },
      { title: "Ny ansatt", description: "Opplæring og brannrutine tildeles. Den ansatte kvitterer for håndboken." },
    ],
    faqs: [
      { question: "Trenger et kontor HMS-system?", answer: "Ja, hvis dere har ansatte. Internkontrollforskriften § 5 gjelder også kontorbedrifter. Omfanget skal passe risikoen, og veiviseren legger inn det som gjelder kontor." },
      { question: "Får vi medarbeiderundersøkelse?", answer: "Nei. Psykososiale forhold tas i risikovurdering, avvik og oppfølging. Det ligger ikke en spørreundersøkelse i systemet." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding." },
    ],
    extraModulePaths: [],
  },
  {
    key: "other",
    slug: "annen-bransje",
    label: "Annen bransje",
    description: "Virksomheter som ikke finner sin bransje i listen",
    icon: Building2,
    heroTitle: "Samme system. Veiviseren setter inn det som gjelder dere.",
    heroDescription: "HMS-system for virksomheter uten egen bransjeside. Avvik, risiko, rutiner, vernerunde, opplæring og HMS-håndbok etter internkontrollforskriften. 300 kr/mnd eks. mva.",
    usps: [
      "Håndbok, avvik, risiko og rutiner med en gang",
      "Stoffkartotek hvis dere bruker kjemikalier",
      "Vernerunde, brannøvelse og årlig HMS-plan",
      "Samme pris som de andre bransjene",
    ],
    legalRefs: [
      { law: "AML § 3-1", description: "Arbeidsgiver skal kartlegge farer, vurdere risiko og iverksette tiltak." },
      { law: "AML § 4-1", description: "Arbeidsmiljøet skal være fullt forsvarlig." },
      { law: "IK-HMS § 5", description: "Skriftlige mål, organisering, risikovurdering, rutiner, avvik og systematisk gjennomgang." },
    ],
    scenarios: [
      { title: "Oppstart", description: "Dere velger annen bransje i veiviseren. Lovene og standardteksten legges inn, og dere fyller inn bedriften. De fleste bruker 1–2 timer." },
      { title: "Kjemikalier", description: "Stoffkartoteket følger med. Sikkerhetsdatablad lastes opp for det dere faktisk bruker." },
      { title: "Tilsyn", description: "Avvik, risiko, rutiner og håndbok ligger på ett sted, og kan vises frem. Systemet sender ingenting til Arbeidstilsynet av seg selv." },
    ],
    faqs: [
      { question: "Passer dette hvis bransjen min ikke står i listen?", answer: "Ja. Kjernefunksjonene er de samme. Veiviseren setter opp internkontrollen, og stoffkartoteket er med. SJA og bransjemoduler kan tas inn der arbeidet krever det." },
      { question: "Dekker systemet alle lovkrav automatisk?", answer: "Nei. Det gir strukturen internkontrollforskriften § 5 beskriver. Innholdet må stemme med det dere faktisk gjør." },
      { question: "Hva koster det?", answer: "300 kr/mnd eks. mva for hele bedriften, ubegrenset antall brukere. 14 dagers angrefrist, deretter 12 måneders binding og 3 måneders oppsigelse." },
    ],
    extraModulePaths: ["/dashboard/chemicals"],
  },
];

export function getBransjeBySlug(slug: string): BransjePublicData | undefined {
  return BRANSJE_PUBLIC_DATA.find((b) => b.slug === slug);
}

export function getAllBransjeSlugs(): string[] {
  return BRANSJE_PUBLIC_DATA.map((b) => b.slug);
}
