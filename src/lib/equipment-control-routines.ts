import type { RoutineTemplateLibraryEntry } from "@/lib/routine-template-library";

const FUA = "https://lovdata.no/dokument/SF/forskrift/2011-12-06-1357";

function routine(params: Omit<RoutineTemplateLibraryEntry, "industryScope" | "reviewIntervalMonths">): RoutineTemplateLibraryEntry {
  return { ...params, industryScope: ["all"], reviewIntervalMonths: 12 };
}

export const EQUIPMENT_CONTROL_ROUTINE_TEMPLATES: RoutineTemplateLibraryEntry[] = [
  routine({
    title: "Årlig sakkyndig kontroll av arbeidsutstyr",
    description: "Gaffeltruck, traverskran og annet utstyr som FuA § 13-1 krever sakkyndig kontroll av.",
    category: "HMS_STYRING",
    legalReference: "FuA § 13-1, § 13-2, § 13-3 og § 13-4",
    content: {
      formaal: "Sikre at arbeidsutstyr med krav om sakkyndig kontroll har gyldig attest og ikke brukes når kontrollen er utløpt.",
      omfang: "Utstyr i FuA § 13-1. Gaffeltruck er løfte- og stablevogn for gods, jf. § 1-4 nr. 38. Traverskran er arbeidsutstyr for løfting av hengende last. Oppheng av traverskran kontrolleres også etter § 13-3.",
      ansvar: [
        "Arbeidsgiver: bestiller sakkyndig virksomhet og tar utstyr ut av bruk når attesten ikke er gyldig.",
        "Sakkyndig virksomhet: utfører kontrollen og skriver attest.",
        "Den som skal bruke utstyret: bruker det ikke etter utløpt kontroll.",
      ],
      gjennomforing: [
        "Kontrollen utføres hver 12. måned, jf. FuA § 13-2.",
        "Kontroll skal også utføres når utstyret ikke har vært i bruk de siste 6 månedene og ny bruk kan være farlig, når miljøet krever tettere kontroll, etter betydelig overbelastning, og etter større reparasjon eller ombygging.",
        "Lengre intervall enn 12 måneder krever at det er dokumentert forsvarlig, og at den sakkyndige finner det fullt forsvarlig.",
        "Traverskran, brokran og taljebane skal ha sakkyndig kontroll av oppheng eller oppstilling før første gangs bruk og etter flytting, jf. § 13-3.",
        "Registrer attest, sakkyndig virksomhet og gyldig-til-dato på utstyret under Utstyr med godkjenning. Last opp attesten.",
      ],
      dokumentasjon: [
        "Attest som viser at det er fullt forsvarlig å bruke utstyret.",
        "Attesten oppbevares slik at tilsyn og sakkyndig virksomhet kan se den, og følger utstyret ved eierskifte.",
      ],
      avvikOppfolging: ["Utstyr uten gyldig attest tas ut av bruk. Manglende bestilling før utløp er avvik."],
      revisjon: "Revideres årlig og når utstyrslisten endres.",
      kilder: [FUA],
    },
  }),
  routine({
    title: "Daglig kontroll før bruk av gaffeltruck og kran",
    description: "Kontroll den dagen utstyret tas i bruk, med spor på utstyrskortet.",
    category: "HMS_STYRING",
    legalReference: "FuA § 10-6, § 12-5 og § 12-8",
    content: {
      formaal: "Oppdage feil før gaffeltruck, traverskran eller annet godkjent utstyr tas i bruk den dagen.",
      omfang: "Alt utstyr som står i bruk under Utstyr med godkjenning. Kontrollen gjøres hver dag utstyret skal brukes, etter produsentens bruksanvisning.",
      ansvar: [
        "Fører eller operatør: utfører kontrollen og registrerer den på utstyret før bruk.",
        "Arbeidsgiver: sørger for at feil med betydning for sikkerheten blir rettet, og at utstyret ikke brukes imens.",
      ],
      gjennomforing: [
        "Åpne utstyret og fyll ut dagens kontroll. Punktene i systemet er virksomhetens kontroll. Følg bruksanvisningen der den krever flere punkt.",
        "Bare utstyr som er i samsvar med forskriftskravene, skal brukes, jf. FuA § 10-6.",
        "Feil som har betydning for sikkerheten: ta utstyret ut av bruk med en gang. Det skal ikke brukes igjen før feilen er rettet, jf. FuA § 12-5.",
        "Registreringen viser hva som er kontrollert, hvem som kontrollerte, og datoen, jf. FuA § 12-8.",
      ],
      dokumentasjon: ["Dagens kontroll på utstyrskortet.", "Avvik når kontrollen avdekker feil.", "Bruksanvisning fra produsenten."],
      avvikOppfolging: ["Åpen sikkerhetsfeil holder utstyret ute av drift til feilen er rettet og ny kontroll er uten avvik."],
      revisjon: "Revideres årlig og når produsenten endrer bruksanvisningen.",
      kilder: [FUA],
    },
  }),
];
