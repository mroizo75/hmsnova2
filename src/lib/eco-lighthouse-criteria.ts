/**
 * Felleskriterier, privat og statlig (Stiftelsen Miljøfyrtårn).
 * Teksten er vår korte arbeidsbeskrivelse med kriterie-ID.
 * Den offisielle ordlyden ligger i LUMA.
 */

export const ECO_LIGHTHOUSE_THEMES = [
  "LEADERSHIP",
  "WORKING_ENVIRONMENT",
  "PROCUREMENT",
  "WASTE",
  "TRANSPORT",
  "ENERGY",
  "BIODIVERSITY",
  "OPENNESS",
] as const;

export type EcoLighthouseTheme = (typeof ECO_LIGHTHOUSE_THEMES)[number];

export interface EcoLighthouseCriterion {
  id: string;
  theme: EcoLighthouseTheme;
  title: string;
  summary: string;
}

export const ECO_LIGHTHOUSE_CRITERIA: EcoLighthouseCriterion[] = [
  { id: "2154", theme: "LEADERSHIP", title: "To ansvarlige", summary: "Ledelsen har pekt ut minst to personer med ansvar for klima, miljø og arbeidsmiljø." },
  { id: "2155", theme: "LEADERSHIP", title: "Policy", summary: "Ledelsen har en skriftlig policy for klima, miljø og arbeidsmiljø." },
  { id: "2156", theme: "LEADERSHIP", title: "Vesentlige forhold", summary: "Dere har oversikt over hva driften påvirker, og hva som er vesentlig." },
  { id: "2157", theme: "LEADERSHIP", title: "Mål og tiltak", summary: "Vesentlige forhold har mål med frist, og tiltak med frist og ansvarlig." },
  { id: "2161", theme: "LEADERSHIP", title: "Årlige klima- og miljødata", summary: "Fjorårets tall og gjennomførte tiltak registreres innen 1. april, og det finnes en rutine for å hente tallene." },
  { id: "2162", theme: "LEADERSHIP", title: "Årlig evaluering", summary: "Ledelsen vurderer arbeidet mot målene skriftlig minst én gang i året." },
  { id: "2164", theme: "LEADERSHIP", title: "Informasjon til ansatte", summary: "Ansatte får vite om miljøarbeidet minst én gang i året og kan komme med innspill." },
  { id: "2166", theme: "LEADERSHIP", title: "Orientering til styret", summary: "Styret orienteres om arbeidet minst én gang i året." },
  { id: "2183", theme: "LEADERSHIP", title: "Lover og forskrifter", summary: "Oppdatert oversikt over lover og forskrifter som gjelder, med ansvar for etterlevelse." },
  { id: "2180", theme: "LEADERSHIP", title: "Datterselskaper", summary: "Datterselskaper dere bestemmer over, skal sette egne miljømål. Uten datterselskap merkes punktet ikke relevant." },
  { id: "2158", theme: "WORKING_ENVIRONMENT", title: "Vernerunde", summary: "Fysisk arbeidsmiljø og sikkerhet følges opp jevnlig, og funn lukkes." },
  { id: "2159", theme: "WORKING_ENVIRONMENT", title: "Psykososialt arbeidsmiljø", summary: "Det psykososiale og organisatoriske arbeidsmiljøet kartlegges minst én gang i året." },
  { id: "2177", theme: "WORKING_ENVIRONMENT", title: "Rettigheter og plikter", summary: "Ansatte finner rettigheter, miljøansvar, varsling og likestilling i personalhåndboken." },
  { id: "2178", theme: "WORKING_ENVIRONMENT", title: "Førstehjelp", summary: "Ansatte tilbys kurs i grunnleggende førstehjelp." },
  { id: "2179", theme: "WORKING_ENVIRONMENT", title: "Brannøvelse", summary: "Brannøvelser gjennomføres jevnlig, og ansatte kjenner branninstruksen." },
  { id: "2167", theme: "PROCUREMENT", title: "Innkjøpsrutine", summary: "Innkjøp som betyr noe, tar hensyn til klima, miljø og arbeidsmiljø. Rutinen er i bruk." },
  { id: "2168", theme: "PROCUREMENT", title: "Leverandørkrav", summary: "Vesentlige leverandører er listet, og det stilles krav i tråd med innkjøpsrutinen." },
  { id: "2169", theme: "WASTE", title: "Avfall og ombruk", summary: "Avfallssystemet passer avfallet dere har, og det finnes en skriftlig avfalls- og ombruksinstruks." },
  { id: "2170", theme: "WASTE", title: "Avfall for leietakere", summary: "Byggeier legger til rette for leietakernes sortering. Andre merker punktet ikke relevant." },
  { id: "2172", theme: "TRANSPORT", title: "Reise til jobb", summary: "Det er lagt til rette for at ansatte kan reise miljøvennlig til og fra jobb." },
  { id: "2247", theme: "TRANSPORT", title: "Reiser i arbeidet", summary: "Jobbreiser er beskrevet, med mål og tiltak for å gjøre dem mer klimavennlige." },
  { id: "2248", theme: "ENERGY", title: "Energiledelse", summary: "Dere vet hva energien går til, har mål og tiltak, og en navngitt ansvarlig." },
  { id: "2163", theme: "OPENNESS", title: "Kjent utad", summary: "Miljøarbeidet er synlig for andre, for eksempel på nettsiden eller i rapporten." },
  { id: "2165", theme: "OPENNESS", title: "Innspill utenfra", summary: "Kunder og partnere kan si fra om hvordan varer eller tjenester kan bli bedre for klima og miljø." },
  { id: "2146", theme: "BIODIVERSITY", title: "Naturmangfold", summary: "Egne uteområder ivaretar naturmangfold. Uten uteområde merkes punktet ikke relevant." },
  { id: "2148", theme: "BIODIVERSITY", title: "Fremmede arter", summary: "Uteområdet er sjekket for arter det er forbudt å spre." },
];

export const ECO_THEME_LABELS: Record<EcoLighthouseTheme, string> = {
  LEADERSHIP: "Ledelse",
  WORKING_ENVIRONMENT: "Arbeidsmiljø",
  PROCUREMENT: "Innkjøp",
  WASTE: "Avfall",
  TRANSPORT: "Transport",
  ENERGY: "Energi",
  BIODIVERSITY: "Naturmangfold",
  OPENNESS: "Åpenhet",
};

export function ecoCriterion(id: string): EcoLighthouseCriterion | undefined {
  return ECO_LIGHTHOUSE_CRITERIA.find((item) => item.id === id);
}
