/**
 * Bindende avtalevilkår ved registrering.
 *
 * Angrerettloven (lov 20. juni 2014 nr. 27) § 1 og § 5 bokstav a gjelder
 * forbrukere, ikke næringsdrivende. HMS Nova er B2B. 14 dagers angrefrist
 * er derfor en avtalt kommersiell rett, ikke lovpålagt forbrukervern.
 *
 * Etter utløpt angrefrist: 12 måneders binding og deretter 3 måneders
 * skriftlig oppsigelse, jf. abonnementsavtalen.
 */

export const CONTRACT_DOCUMENT_VERSION = "2026-12-20";
export const WITHDRAWAL_DAYS = 14;
export const BINDING_MONTHS = 12;
export const NOTICE_MONTHS = 3;
export const WITHDRAWAL_EMAIL = "post@hmsnova.no";

export const CONTRACT_WITHDRAWAL_LABEL =
  "Jeg har lest angrerettserklæringen og forstår at bedriften har 14 kalenderdager fra i dag til å si opp kostnadsfritt ved skriftlig melding til post@hmsnova.no. Dette er en avtalt angrefrist, ikke en gratis prøveperiode.";

export const CONTRACT_BINDING_LABEL =
  "Jeg forstår og godtar at dersom bedriften ikke sier opp innen 14 dager, er abonnementet bindende i 12 måneder. Etter bindingsperioden gjelder 3 måneders skriftlig oppsigelse. Jeg kan ikke senere hevde at jeg ikke kjente til disse vilkårene.";

export const CONTRACT_TERMS_LABEL =
  "Jeg har lest og godtar abonnementsavtalen. Elektronisk aksept er juridisk bindende etter avtaleloven § 1. Avtalen gir en begrenset rett til å vise bedriftens navn og logo som kunde som bruker Nova. Dette er ikke et samarbeid eller en godkjenning, og retten kan trekkes tilbake uten at avtalen påvirkes.";

/**
 * Begrenset lisens til kundens navn og logo.
 *
 * Varemerkeloven § 4: ingen kan uten samtykke bruke merket i reklame.
 * Varemerkeloven § 5 annet ledd bokstav c dekker nødvendig henvisning,
 * ikke bruk av kundens logo i egen markedsføring.
 * Åndsverkloven §§ 2, 3, 67 og 68: logo kan være åndsverk; endring krever avtale.
 * Markedsføringsloven §§ 3, 25 og 26: påstanden må være sann og dokumenterbar,
 * og skal ikke gi inntrykk av partnerskap eller godkjenning.
 */
export const CUSTOMER_LOGO_CLAUSE = [
  "13.1  Formål og vinkling",
  "Kunden gir leverandøren en begrenset, ikke-eksklusiv og vederlagsfri rett til å bruke kundens foretaksnavn og logo for å vise at kunden bruker Nova. Bruken skal angi et kundeforhold. Den skal ikke fremstilles som partnerskap, samarbeidsavtale, sponsorat, sertifisering eller godkjenning av kundens virksomhet, produkter eller tjenester, jf. markedsføringsloven §§ 25 og 26.",
  "",
  "13.2  Hjemmel for samtykket",
  "Uten samtykke kan leverandøren ikke bruke kundens varemerke i reklame, jf. varemerkeloven § 4. Unntaket i varemerkeloven § 5 annet ledd bokstav c gjelder nødvendig henvisning til merkehaverens varer eller tjenester, og gir ikke rett til å bruke kundens logo i leverandørens egen markedsføring. Dersom logoen er et åndsverk, gir kunden også nødvendig bruksrett etter åndsverkloven §§ 2 og 3. Overdragelsen omfatter bare den bruken som står her, jf. åndsverkloven § 67.",
  "",
  "13.3  Hvor og hvordan",
  "Retten gjelder hmsnova.no, salgspresentasjoner og annet markedsføringsmateriell fra leverandøren. Logoen skal gjengis slik at kjennetegnet er det samme. Leverandøren kan tilpasse størrelse og gjengi logoen i gråtoner når det er nødvendig for layout, uten å endre logoens særpreg, jf. åndsverkloven § 68. Leverandøren får ingen eiendomsrett til navnet eller logoen, og kan ikke overdra retten videre.",
  "",
  "13.4  Kundens inneståelse",
  "Kunden innestår for at kunden har rett til å gi denne bruksretten, herunder nødvendige rettigheter etter varemerkeloven § 4 og åndsverkloven §§ 2 og 3.",
  "",
  "13.5  Reservasjon",
  "Bruken er ikke et vilkår for tjenesten. Kunden kan når som helst reservere seg eller trekke samtykket tilbake ved skriftlig melding til post@hmsnova.no. Leverandøren fjerner navn og logo fra offentlig markedsføring innen 14 dager etter mottatt melding. Påstander om hvem som bruker Nova skal kunne dokumenteres, jf. markedsføringsloven § 3.",
  "",
  "13.6  Opphør",
  "Retten gjelder så lenge kundeforholdet består. Ved avtalens opphør skal leverandøren fjerne navn og logo fra offentlig markedsføring innen 30 dager, med mindre kunden skriftlig har godtatt fortsatt bruk.",
  "",
  "13.7  Kunder med tidligere avtaleversjon",
  "For kunder som har akseptert en tidligere avtaleversjon, gjelder denne bestemmelsen først etter varsel etter § 11, eller etter at kunden skriftlig har godtatt bruken.",
].join("\n");

export function addCalendarDays(from: Date, days: number): Date {
  const next = new Date(from);
  next.setDate(next.getDate() + days);
  next.setHours(23, 59, 59, 999);
  return next;
}

export function getWithdrawalDeadline(acceptedAt: Date): Date {
  return addCalendarDays(acceptedAt, WITHDRAWAL_DAYS);
}

export function getBindingStart(acceptedAt: Date): Date {
  const start = addCalendarDays(acceptedAt, WITHDRAWAL_DAYS);
  start.setDate(start.getDate() + 1);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function formatContractDate(date: Date): string {
  return date.toLocaleDateString("nb-NO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
