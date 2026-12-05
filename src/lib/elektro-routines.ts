import type { RoutineTemplateLibraryEntry } from "@/lib/routine-template-library";

/**
 * Egne rutinemaler for elektroforetak.
 * Teksten er skrevet for HMS Nova ut fra gjeldende forskrift.
 * NEK-standarder og andres maler er ikke gjengitt.
 * Faglig ansvarlig skal gjennomgå malen før virksomheten tar den i bruk.
 */

const ELEKTRO = ["elektro"] as const;

const FSE = "https://lovdata.no/dokument/SF/forskrift/2006-04-28-458";
const FEK = "https://lovdata.no/dokument/SF/forskrift/2013-06-19-739";
const FEL = "https://lovdata.no/dokument/SF/forskrift/1998-11-06-1060";
const IK = "https://lovdata.no/dokument/SF/forskrift/1996-12-06-1127";
const AML = "https://lovdata.no/dokument/NL/lov/2005-06-17-62";
const ELTILSYN = "https://lovdata.no/dokument/NL/lov/1929-05-24-4";
const AVFALL = "https://lovdata.no/dokument/SF/forskrift/2004-06-01-930";
const FEF = "https://lovdata.no/dokument/SF/forskrift/2005-12-20-1626";

function elektroRoutine(params: {
  title: string;
  description: string;
  category: "HMS_STYRING" | "EL_SIKKERHET" | "MILJO";
  legalReference: string;
  content: RoutineTemplateLibraryEntry["content"];
}): RoutineTemplateLibraryEntry {
  return {
    title: params.title,
    description: params.description,
    category: params.category,
    legalReference: params.legalReference,
    industryScope: [...ELEKTRO],
    reviewIntervalMonths: 12,
    content: params.content,
  };
}

const aarlig = "Tas i bruk etter gjennomgang av faglig ansvarlig. Revideres årlig og når hjemmelen endres.";

function figur(file: string, alt: string, caption: string) {
  return { src: `/routine-figures/elektro/${file}.svg`, alt, caption };
}

export const ELEKTRO_ROUTINE_TEMPLATES: RoutineTemplateLibraryEntry[] = [
  elektroRoutine({
    title: "Faglig ansvarlig i elektroforetak",
    description: "Kvalifikasjon, tilgjengelighet og oppgaver for den som har det faglige ansvaret.",
    category: "HMS_STYRING",
    legalReference: "FEK § 5 tredje ledd og § 7",
    content: {
      formaal: "Sikre at foretaket har en faglig ansvarlig som faktisk utøver ansvaret for det arbeidet som er registrert.",
      omfang: "Bygging og vedlikehold av andres elektriske anlegg, og reparasjon av elektrisk utstyr der foretaket tilbyr det.",
      ansvar: [
        "Daglig leder: ansetter faglig ansvarlig som oppfyller FEK § 7, og sørger for at vedkommende er tilgjengelig i foretakets normale arbeidstid.",
        "Faglig ansvarlig: følger opp montører, kvalifikasjoner, utførelse, dokumentasjon og henvendelser fra ansatte og tilsynsmyndigheten.",
        "Faglig ansvarlig kan ikke samtidig ha en stilling med sammenfallende arbeidstid i et annet foretak.",
      ],
      gjennomforing: [
        "For andres anlegg: relevant master, bachelor eller toårig fagskoletekniker med relevant fagbrev, minst tre års relevant praksis etter endt utdanning, og bestått prøve administrert av DSB eller den DSB bemyndiger.",
        "Ny prøve kreves dersom vedkommende ikke har hatt det faglige ansvaret sammenhengende i minst ett av de siste ti årene, og ikke kan dokumentere annen relevant praksis.",
        "For reparasjon av elektrisk utstyr gjelder FEK § 8, ikke § 7.",
        "For drift og vedlikehold av arbeidsgiverens egne anlegg gjelder FEK § 7 tredje ledd.",
        "Registrer personen i Elvirksomhetsregisteret før arbeidet tilbys.",
      ],
      dokumentasjon: ["Vitnemål, fagbrev, praksisoversikt og prøvebevis.", "Ansettelsesavtale som faglig ansvarlig.", "Registrering i Elvirksomhetsregisteret."],
      avvikOppfolging: ["Arbeid uten kvalifisert og tilgjengelig faglig ansvarlig stanses og meldes som avvik."],
      revisjon: aarlig,
      kilder: [FEK, "https://www.dsb.no/elsikkerhet/presiseringer-til-regelverket/faglig-ansvarlig---tilstedevarelse-og-oppgaver/"],
    },
  }),
  elektroRoutine({
    title: "Stedfortreder for faglig ansvarlig",
    description: "Hvem som dekker fravær, og når det skal søkes dispensasjon.",
    category: "HMS_STYRING",
    legalReference: "FEK § 5 tredje ledd, dispensasjon ved fravær over 30 virkedager",
    content: {
      formaal: "Sikre at det faglige ansvaret er dekket når faglig ansvarlig er borte.",
      omfang: "Fravær i foretakets normale arbeidstid, inkludert ferie, sykdom og permisjon.",
      ansvar: [
        "Daglig leder: utpeker stedfortreder som selv oppfyller kravene for det arbeidet som utføres i fraværet.",
        "Faglig ansvarlig: overlater pågående oppdrag med kjent status før fraværet starter.",
      ],
      gjennomforing: [
        "Stedfortreder skal være kvalifisert for de anleggs- og utstyrstypene det arbeides på i fraværsperioden.",
        "Fravær ut over 30 virkedager i løpet av ett år krever søknad til DSB. Søknaden sendes via DLE. Dispensasjon kan gis i inntil seks måneder.",
        "De 30 dagene tar utgangspunkt i lovbestemt ferie. Planlegg søknaden før fraværet passerer grensen.",
        "Flere personer kan dele det faglige ansvaret. Alle skal være registrert, og én skal være tilgjengelig i åpningstiden.",
      ],
      dokumentasjon: ["Navn på stedfortreder og periode.", "Kopi av dispensasjonssøknad og vedtak.", "Oversikt over fraværsdager i kalenderåret."],
      avvikOppfolging: ["Arbeid i fravær uten kvalifisert stedfortreder, eller fravær over 30 virkedager uten søknad, er avvik."],
      revisjon: aarlig,
      kilder: [FEK, "https://www.dsb.no/elsikkerhet/presiseringer-til-regelverket/fravar-av-faglig-ansvarlig-utover-30-dager/"],
    },
  }),
  elektroRoutine({
    title: "Ansvarsfordeling i elektroforetak",
    description: "Hvem som har ansvar, oppgaver og myndighet i HMS- og elektroarbeidet.",
    category: "HMS_STYRING",
    legalReference: "Internkontrollforskriften § 5 femte strekpunkt, FSE § 6",
    content: {
      formaal: "Gjøre ansvar, oppgaver og myndighet kjent før arbeid utføres.",
      omfang: "Daglig leder, faglig ansvarlig, montører, lærlinger, hjelpearbeidere og innleid personell.",
      ansvar: [
        "Daglig leder: det overordnede ansvaret for internkontrollen og for at foretaket bare bruker kvalifisert personell.",
        "Faglig ansvarlig: det faglige ansvaret for utførelse, kompetanse og dokumentasjon.",
        "Driftsansvarlig eller driftsleder: drift og vedlikehold av anlegg virksomheten har dette ansvaret for, jf. FSE § 6.",
      ],
      gjennomforing: [
        "Beskriv rollene skriftlig: daglig leder, faglig ansvarlig, montør, lærling og hjelpearbeider.",
        "Skill mellom faglig ansvar etter FEK og rollene ansvarlig for arbeidet og leder for sikkerhet etter FSE.",
        "Gjør organiseringen kjent ved ansettelse og når rollene endres.",
      ],
      dokumentasjon: ["Rollebeskrivelser.", "Organisasjonskart med navn.", "Bekreftelse på at ansatte er gjort kjent med rollen."],
      avvikOppfolging: ["Uklar myndighet på et oppdrag stanses til ansvarlig person er navngitt."],
      revisjon: aarlig,
      kilder: [IK, FSE, AML],
    },
  }),
  elektroRoutine({
    title: "Registrering i Elvirksomhetsregisteret",
    description: "Hva som skal stå i registeret, og når opplysningene skal oppdateres.",
    category: "HMS_STYRING",
    legalReference: "FEK § 3, Elvirksomhetsregisteret",
    content: {
      formaal: "Holde registreringen i samsvar med det arbeidet foretaket faktisk utfører.",
      omfang: "Foretak og underenheter som tilbyr eller utfører arbeid på elektriske anlegg eller reparasjon av elektrisk utstyr.",
      ansvar: [
        "Daglig leder: sørger for registrering før arbeidet tilbys.",
        "Faglig ansvarlig: kontrollerer at arbeidsoppgaver, anleggstyper og egne kvalifikasjoner stemmer.",
      ],
      gjennomforing: [
        "Registrer navn, adresse og organisasjonsnummer, arbeidsoppgaver, anleggs- og utstyrstyper, navn og fødselsnummer på den som utøver det faglige ansvaret, referanse til kvalifikasjonene og antall ansatte med elektrofaglige oppgaver.",
        "Avkryssing for en anleggstype forutsetter dokumentert kompetanse hos både faglig ansvarlig og den som utfører arbeidet.",
        "Endring registreres uten opphold. Gjennomgå hele registreringen minst én gang i året, og sammenhold den med opplysningene i Brønnøysundregistrene.",
        "Virksomhet som bare arbeider på egne forsyningsanlegg, egen bolig eller fritidsbolig, eller som selv er pålagt lokalt eltilsyn, er unntatt fra registreringsplikten.",
      ],
      dokumentasjon: ["Utskrift fra Elvirksomhetsregisteret.", "Dato for årlig gjennomgang og hva som ble endret."],
      avvikOppfolging: ["Avvik mellom utført arbeid og registrert virkeområde meldes og rettes før nye oppdrag av den typen startes."],
      revisjon: aarlig,
      kilder: [FEK],
    },
  }),
  elektroRoutine({
    title: "FSE-opplæring",
    description: "Nødvendig opplæring, øvelse og instruksjon for arbeid på eller nær ved elektriske anlegg.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 7 annet ledd, FSE-opplæring og AUS-opplæring",
    content: {
      formaal: "Sikre at personellet kjenner FSE, virksomhetens rutiner og risikoen i eget arbeid.",
      omfang: "Alle som arbeider på eller nær ved elektriske anlegg, inkludert innleide. Personell som bare arbeider under spenning, har i tillegg egen AUS-opplæring.",
      ansvar: [
        "Faglig ansvarlig: fastsetter hvem som skal ha opplæring, og kontrollerer at den er gitt før arbeidet starter.",
        "Den ansatte: møter og sier fra hvis opplæringen ikke dekker oppgaven.",
      ],
      gjennomforing: [
        "Gjennomfør FSE-opplæring med øvelse og instruksjon før personen settes til arbeid på eller nær ved anlegg.",
        "Gjenta opplæringen minst én gang per år. Forskriften krever nødvendig opplæring og setter ikke selv et annet tall.",
        "Ta med virksomhetens egne rutiner for frakoblet anlegg, arbeid nær ved, arbeid under spenning, adgang og melding av ulykker.",
        "Arbeid under spenning krever særskilt og tilstrekkelig opplæring i den metoden som skal brukes, jf. FSE § 16.",
        "Personer med fagutdanning fra EØS følger FEK § 11. Personer utenfor EØS skal ha godkjenning etter FEK § 12 før de utfører arbeidet.",
      ],
      dokumentasjon: ["Navn, dato, innhold og varighet.", "Gyldig til-dato i kompetansemodulen.", "Oversikt over hvem som mangler eller har utløpt opplæring."],
      avvikOppfolging: ["Person med manglende eller utløpt FSE-opplæring tas ut av slikt arbeid til opplæringen er gjennomført."],
      revisjon: aarlig,
      kilder: [FSE, FEK],
    },
  }),
  elektroRoutine({
    title: "Førstehjelp ved strømulykker",
    description: "Opplæring og beredskap for elektrisk støt og strøm gjennom kroppen.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 7, førstehjelp ved strømulykker",
    content: {
      formaal: "Gjøre personellet i stand til å gi førstehjelp uten selv å bli en del av strømkretsen.",
      omfang: "Personell som arbeider på eller nær ved elektriske anlegg, og andre som virksomheten har gitt denne beredskapsoppgaven.",
      ansvar: [
        "Faglig ansvarlig: sørger for opplæring og for at førstehjelpsutstyr er tilgjengelig på oppdrag.",
        "Den som kommer først til: bryter strømmen på sikker måte og varsler 113 når personen er skadet.",
      ],
      gjennomforing: [
        "Gjennomfør praktisk førstehjelp ved strømulykker minst én gang per år, sammen med FSE-opplæringen.",
        "Øv på å få den skadde løs fra spenning uten å berøre personen eller anlegget direkte.",
        "Øv på varsling til 113, frie luftveier og hjerte-lunge-redning.",
        "Ta med forbrenning etter strømgjennomgang. Synlig skade kan være mindre enn den indre skaden.",
      ],
      dokumentasjon: ["Deltakerliste, dato og innhold.", "Plassering av førstehjelpsutstyr på bil og i lokale."],
      avvikOppfolging: ["Manglende førstehjelpsutstyr på et oppdrag med elektrisk arbeid er avvik."],
      revisjon: aarlig,
      kilder: [FSE],
      figurer: [
        figur(
          "stromulykke",
          "Bryt strømmen før den skadde berøres, og varsle 113",
          "Den skadde berøres ikke mens anlegget kan være spenningssatt. Bryt strømmen på sikker måte, og varsle 113.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Kompetansekontroll for elektrofagarbeidere",
    description: "Kontroll av fagbrev, innleie og utenlandsk godkjenning før personen settes i arbeid.",
    category: "EL_SIKKERHET",
    legalReference: "FEK § 5 og § 6, innleie, yrkeskvalifikasjon, EØS",
    content: {
      formaal: "Bruke bare personell som oppfyller kvalifikasjonskravet for den oppgaven som skal utføres.",
      omfang: "Fast ansatte, lærlinger, innleide og personer med utdanning fra utlandet.",
      ansvar: [
        "Faglig ansvarlig: godkjenner personen for anleggstypen før første selvstendige oppdrag.",
        "Bas eller prosjektleder: setter ikke en person på et oppdrag utenfor godkjent kompetanse.",
      ],
      gjennomforing: [
        "Den som bygger og vedlikeholder elektriske anlegg, skal ha relevant fagbrev, jf. FEK § 6 første ledd.",
        "Kontroller fagbrev mot registrerte arbeidsoppgaver og anleggstyper.",
        "Fast ansettelse er hovedregelen. Innleie og midlertidig ansettelse brukes bare der arbeidsmiljøloven § 14-9, § 14-12 eller § 14-13, eller annen lov, åpner for det.",
        "EØS: adgang etter yrkeskvalifikasjonsloven, jf. FEK § 11. Utenfor EØS: godkjenning fra DSB etter FEK § 12 før arbeidet starter.",
        "FEK § 13 om språk er opphevet. Personen skal likevel kunne forstå instruksjonen som gjelder arbeidet.",
      ],
      dokumentasjon: ["Fagbrev eller godkjenning.", "Hvilke anleggstyper personen kan arbeide på.", "Avtalegrunnlag ved innleie."],
      avvikOppfolging: ["Arbeid utført av person uten nødvendig kvalifikasjon er avvik og vurderes mot FEK § 5."],
      revisjon: aarlig,
      kilder: [FEK, AML],
    },
  }),
  elektroRoutine({
    title: "Oppfølging av lærlinger på elektriske anlegg",
    description: "Lærlinger og andre ufaglærte arbeider under direkte oppfølging.",
    category: "EL_SIKKERHET",
    legalReference: "FEK § 6 fjerde ledd, lærling",
    content: {
      formaal: "La lærlingen lære faget uten å utføre elektrisk arbeid alene.",
      omfang: "Lærlinger og andre ufaglærte som bygger eller vedlikeholder elektriske anlegg.",
      ansvar: [
        "Faglig ansvarlig: godkjenner hvilke oppgaver lærlingen kan delta i.",
        "Fagarbeider på oppdraget: følger lærlingen direkte og stopper arbeidet hvis oppfølgingen ikke kan holdes.",
      ],
      gjennomforing: [
        "Ufaglærte kan bygge og vedlikeholde anlegg når de blir direkte fulgt opp av en person med relevant fagbrev, jf. FEK § 6.",
        "Lærlingen signerer ikke samsvarserklæring og er ikke ansvarlig for arbeidet.",
        "Mindre arbeid som forskriften tillater utført av ufaglærte, skal fortsatt være sikkerhetsmessig forsvarlig.",
        "Gjennomgå FSE-rutinen med lærlingen før første oppdrag, og la lærlingen delta i den årlige opplæringen.",
      ],
      dokumentasjon: ["Lærekandidat eller lærekontrakt.", "Navn på fagarbeider som følger opp.", "Oppgaver lærlingen ikke skal utføre alene."],
      avvikOppfolging: ["Lærling som er funnet alene i elektrisk arbeid, tas ut av oppdraget og forholdet registreres som avvik."],
      revisjon: aarlig,
      kilder: [FEK, FSE],
    },
  }),
  elektroRoutine({
    title: "Bemyndigelse til elektrisk arbeid",
    description: "Skriftlig avgrensning av hvem som kan utføre hvilke oppgaver, inkludert instruert person og adgang.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 6, FSE § 9 adgang til anlegg og § 12",
    content: {
      formaal: "Gjøre det tydelig hvem som har myndighet til å planlegge, lede og utføre det enkelte arbeidet.",
      omfang: "Fagarbeidere, personer som skal være ansvarlig for arbeidet eller leder for sikkerhet, og instruert personell med begrenset adgang.",
      ansvar: [
        "Faglig ansvarlig: utsteder og trekker tilbake bemyndigelsen.",
        "Den bemyndigede: arbeider bare innenfor det som står i bemyndigelsen.",
      ],
      gjennomforing: [
        "Skriv hvem som kan utpeke ansvarlig for arbeidet, hvem som kan lede sikkerhet ved høyspenning, og hvem som kan arbeide under spenning.",
        "Sett varighet. Forny bemyndigelsen når opplæringen fornyes, og trekk den tilbake når kompetansen eller ansettelsen opphører.",
        "Instruert person som får adgang til tavle eller rom, skal ha skriftlig instruks som navngir sakkyndig og instruert person, beskriver omfang og anleggsdel, angir varighet og hvor ofte instruksjonen gjentas.",
        "Adgang til rom og områder der anlegget ikke er beskyttet mot berøring, reguleres etter FSE § 9. For høyspenningsanlegg skal det dokumenteres hvem som har fått adgang.",
      ],
      dokumentasjon: ["Signert bemyndigelse med omfang og dato.", "Instruks for instruert person.", "Liste over hvem som har nøkkel eller adgang til høyspenningsanlegg."],
      avvikOppfolging: ["Arbeid utenfor bemyndigelsen stanses. Instruks som er utløpt, fornyes før ny adgang gis."],
      revisjon: aarlig,
      kilder: [FSE, FEK],
    },
  }),
  elektroRoutine({
    title: "Arbeid på frakoblet anlegg",
    description: "Etablering og avvikling av sikkerhetstiltak før arbeid på et anlegg som er gjort spenningsløst.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 14 og § 15, frakoblet anlegg",
    content: {
      formaal: "Hindre at noen arbeider på et anlegg som fortsatt kan være spenningssatt eller kan bli satt under spenning.",
      omfang: "Arbeid på frakoblet lavspennings- og høyspenningsanlegg.",
      ansvar: [
        "Ansvarlig for arbeidet, eller leder for sikkerhet ved høyspenning: etablerer og avvikler tiltakene.",
        "Hver deltaker: starter ikke før tiltakene er bekreftet.",
      ],
      gjennomforing: [
        "Frakoble alle tilførseler, også eventuell tilbakemating.",
        "Sikre mot innkobling med lås, merking eller annen sperre som ikke kan oppheves utilsiktet.",
        "Kontroller at anlegget er spenningsløst. Kontroller spenningsprøveren mot kjent spenning før og etter målingen.",
        "Vurder jord- og kortslutning ut fra risikovurderingen. I høyspenningsanlegg er jord- og kortslutning et absolutt krav, og den skal være synlig fra arbeidsstedet eller gi samme sikkerhet.",
        "Beskytt mot andre spenningssatte deler nær arbeidsstedet der det trengs.",
        "Ved høyspenning skal to personer være til stede ved etablering og avvikling, med mindre en risikovurdering viser at én person ikke øker risikoen.",
        "Før tiltakene fjernes: varsle alle som har deltatt og andre som kan bli berørt. Alle skal ha forlatt anlegget før det meldes klart for innkobling.",
      ],
      dokumentasjon: ["SJA eller arbeidsbeskrivelse med valgt metode.", "Hvem som etablerte tiltakene.", "Avvik fra rekkefølgen, med grunn."],
      avvikOppfolging: ["Arbeid startet uten spenningskontroll, eller innkobling før området er forlatt, er avvik og gjennomgås før neste oppdrag."],
      revisjon: aarlig,
      kilder: [FSE],
      figurer: [
        figur(
          "frakoblet",
          "Fem tiltak før arbeid på frakoblet anlegg",
          "Rekkefølgen i rutinen: frakoble, sikre mot innkobling, spenningskontroll, jord og kortslutning der det kreves, og skjerm det som fortsatt er spenningssatt. Figuren er HMS Novas egen, ikke en gjengivelse av en standard.",
        ),
        figur(
          "spenningsprover",
          "Spenningsprøver kontrolleres mot kjent spenning",
          "Prøv instrumentet på kjent spenning før målingen, og igjen etterpå.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Arbeid under spenning",
    description: "Når arbeid under spenning kan brukes, og hvilke krav som gjelder før start.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 16, AUS-opplæring",
    content: {
      formaal: "Begrense arbeid under spenning til oppdrag der metoden er valgt etter risikovurdering og kan utføres forsvarlig.",
      omfang: "Arbeid der personen, verktøyet eller materiell kan berøre spenningssatte deler, eller komme innenfor område der det er fare for berøring.",
      ansvar: [
        "Faglig ansvarlig: godkjenner hvilke metoder og hvilket personell som kan brukes.",
        "Ansvarlig for arbeidet: avbryter hvis forutsetningen endres.",
      ],
      gjennomforing: [
        "Velg frakobling når det er forsvarlig og praktisk mulig. Arbeid under spenning er ikke standardmetoden.",
        "Personen skal ha tilstrekkelig opplæring, og arbeidet skal følge en anerkjent metode og en skriftlig prosedyre for den oppgaven.",
        "Eliminer brann- og eksplosjonsfare før start.",
        "Bruk isolert verktøy, avskjerming og verneutstyr som risikovurderingen krever for spenning og lysbueenergi.",
        "Måling og feilsøking utføres etter fastsatt prosedyre, jf. FSE § 19. Betjening av sikringer utføres med teknisk tiltak eller egnet isolerende redskap, jf. FSE § 20.",
        "Ved betjening av høyspenningssikringer under spenning fra plattform skal to personer være til stede.",
      ],
      dokumentasjon: ["Prosedyre for den aktuelle AUS-metoden.", "Opplæring per person.", "SJA som viser hvorfor anlegget ikke er frakoblet."],
      avvikOppfolging: ["AUS uten prosedyre eller uten dokumentert opplæring stanses og registreres som avvik."],
      revisjon: aarlig,
      kilder: [FSE],
      figurer: [
        figur(
          "arbeid-under-spenning",
          "Person med avskjerming og isolert verktøy ved spenningssatt del",
          "Arbeid under spenning brukes bare når frakobling ikke er valgt, og med metode, verktøy og vern som oppdraget krever.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Arbeid nær ved spenningssatte deler",
    description: "Sikkerhetsavstand, avskjerming og avsperring når det arbeides nær ved.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 17 og § 18, nær ved",
    content: {
      formaal: "Hindre berøring og kortslutning når arbeidet skjer nær spenningssatte deler.",
      omfang: "Arbeid nær ved lavspenning og høyspenning, inkludert inntak og kabler som føres inn i spenningssatt tavle.",
      ansvar: [
        "Ansvarlig for arbeidet: fastsetter sikkerhetsavstand og kontrollerer at avskjerming eller avsperring står til arbeidet er avsluttet.",
        "Deltakerne: krysser ikke markert grense.",
      ],
      gjennomforing: [
        "Marker sikkerhetsavstanden for det aktuelle arbeidet.",
        "Sett opp avskjerming eller avsperring. Beskyttelsesinnretningen skal passe til spenningen og være i forsvarlig stand.",
        "Kan tiltakene ikke gjennomføres fullt ut, skal en annen arbeidsmetode brukes.",
        "Ved høyspenning og ved uisolert spenningssatt lavspenningsluftledning skal minst to personer være til stede, jf. FSE § 12.",
        "Varsle deltakerne før tiltakene fjernes.",
      ],
      dokumentasjon: ["SJA med avstand, avskjerming og personell.", "Kontroll av beskyttelsesinnretning før bruk."],
      avvikOppfolging: ["Brudd på sikkerhetsavstand eller skadet avskjerming stanser arbeidet."],
      revisjon: aarlig,
      kilder: [FSE],
      figurer: [
        figur(
          "sikkerhetsavstand",
          "Avsperring mellom arbeidssted og spenningssatt del",
          "Sikkerhetsavstanden settes for det aktuelle arbeidet. Figuren viser prinsippet, ikke en avstand fra en norm.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Valg av arbeidsmetode etter FSE",
    description: "Hvordan oppdraget planlegges og hvilken av de tre arbeidsmetodene som skal brukes.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 10 og § 1",
    content: {
      formaal: "Velge arbeidsmetode ut fra opplysninger om anlegget og en risikovurdering for det aktuelle arbeidet.",
      omfang: "Alt arbeid på eller nær ved elektriske anlegg, og funksjonskontroll av anlegg.",
      ansvar: [
        "Den som planlegger oppdraget: henter inn opplysninger og velger metode.",
        "Faglig ansvarlig: fastsetter hvem som kan planlegge på virksomhetens vegne. Delegeringen skal være skriftlig.",
      ],
      gjennomforing: [
        "Hent opplysninger om anlegget: tilførsel, tilbakemating, spenningsnivå, tilstand og hva som ligger nær arbeidsstedet.",
        "Vurder risiko for støt, lysbue, brann og skade på anlegg.",
        "Velg én metode: arbeid på frakoblet anlegg etter FSE § 14, arbeid nær ved etter FSE § 17, eller arbeid under spenning etter FSE § 16.",
        "Bekreft at nødvendig utstyr er tilgjengelig, hvor mye verneutstyr som skal brukes, og at personellet er valgt, vurdert og instruert.",
        "Endres forutsetningen, stoppes arbeidet og metoden vurderes på nytt.",
      ],
      dokumentasjon: ["SJA eller tilsvarende risikovurdering for oppdraget.", "Valgt metode og navn på ansvarlig for arbeidet."],
      avvikOppfolging: ["Oppdrag uten risikovurdering før start er avvik."],
      revisjon: aarlig,
      kilder: [FSE],
      figurer: [
        figur(
          "metodevalg",
          "Tre arbeidsmetoder: frakoblet, nær ved og under spenning",
          "Ett oppdrag får én metode etter opplysninger om anlegget og risikovurderingen.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Utpeking av ansvarlig for arbeidet",
    description: "Hvem som leder sikkerheten på arbeidsstedet ved lavspenning og høyspenning.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 6 og § 12, ansvarlig for arbeidet og leder for sikkerhet",
    content: {
      formaal: "Ha én navngitt person som leder sikkerhetstiltakene på hvert arbeid.",
      omfang: "Arbeid på eller nær ved elektriske anlegg der flere deltar, og alt arbeid der FSE krever utpekt leder.",
      ansvar: [
        "Driftsansvarlig ved lavspenning, eller driftsleder ved høyspenning: godkjenner hvem som kan ha funksjonen. Godkjenningen tidsbegrenses.",
        "Utpekt person: leder etablering, gjennomføring og avvikling, og kan kommunisere med driftsansvarlig personell og deltakerne.",
      ],
      gjennomforing: [
        "Ved lavspenning heter funksjonen ansvarlig for arbeidet. Ved høyspenning heter den leder for sikkerhet. Ved jernbane brukes leder for elsikkerhet, med samme krav.",
        "Utpeking for det enkelte arbeidet kan gjøres muntlig, men det skal være klart hvem som er utpekt før start.",
        "Bare utpekt leder for sikkerhet kan gi tillatelse til å starte arbeid på eller nær ved høyspenningsanlegg.",
        "Ved høyspenningskobling skal leder for kobling være utpekt i tillegg.",
      ],
      dokumentasjon: ["Liste over personer som er godkjent, med utløpsdato.", "På oppdraget: navn på den som er utpekt den dagen."],
      avvikOppfolging: ["Arbeid der ingen er utpekt, avbrytes til funksjonen er fylt."],
      revisjon: aarlig,
      kilder: [FSE],
    },
  }),
  elektroRoutine({
    title: "Sikring mot innkobling",
    description: "Hvordan et frakoblet anlegg holdes frakoblet mens det arbeides.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 14 bokstav b",
    content: {
      formaal: "Hindre at anlegget settes under spenning mens personer eller verktøy er i arbeidsstedet.",
      omfang: "Alle frakoblinger før arbeid på anlegg, inkludert brytere, sikringer og styring som kan koble inn.",
      ansvar: [
        "Den som etablerer sikkerhetstiltakene: låser eller sperrer og merker.",
        "Ingen andre fjerner sperren før ansvarlig for arbeidet har avviklet tiltakene.",
      ],
      gjennomforing: [
        "Bryt alle kilder som kan sette arbeidsstedet under spenning, også nødstrøm, aggregat, solcelle og batteri der det kan mate inn.",
        "Lås betjeningsutstyret eller fjern og ta med sikringen der det er metoden. Merk med navn og telefon til den som har sperret.",
        "Ved høyspenning låses bryter og betjeningsutstyr slik at utilsiktet kobling hindres, jf. FSE § 9 tredje ledd.",
        "Sperren oppheves først når alle er varslet og har forlatt anlegget, jf. FSE § 15.",
      ],
      dokumentasjon: ["Hva som er sperret, og hvem som har nøkkel eller sikring.", "Tidspunkt for etablering og avvikling."],
      avvikOppfolging: ["Fjernet sperre uten avvikling er avvik. Arbeidet stanses og anlegget kontrolleres på nytt."],
      revisjon: aarlig,
      kilder: [FSE],
      figurer: [
        figur(
          "las-og-merking",
          "Bryter med hengelås og merkelapp",
          "Sperre og merking skal vise hvem som har frakoblet, og at innkobling ikke skal skje før arbeidet er avviklet.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Risikovurdering av elektrisk anlegg",
    description: "Risikovurdering ved planlegging og utførelse av anlegget, ikke av personsikkerheten på jobben.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 16, herunder solcelleanlegg",
    content: {
      formaal: "Planlegge anlegget slik at mennesker, husdyr og eiendom er beskyttet ved normal bruk, og slik at anlegget passer til forutsatt bruk.",
      omfang: "Nye anlegg og endringer. Personsikkerhet under selve arbeidet vurderes etter FSE § 10, i rutinen for valg av arbeidsmetode.",
      ansvar: [
        "Den som prosjekterer: dokumenterer farene og valgene.",
        "Faglig ansvarlig: gjennomgår vurderingen før utførelse på anlegg der virksomheten har det ansvaret.",
      ],
      gjennomforing: [
        "Beskriv bruk, ytre påvirkning, forsyning, jordingsforhold og hva som kan gi støt, brann eller svikt.",
        "Skriv hvilke valg som er gjort for de farene som er funnet, og hvorfor valget oppfyller FEL kapittel V.",
        "For solcelleanlegg: ta med DC-side, tilbakemating inn på anlegget og merking.",
        "En annen løsning enn normen i veiledningen kan brukes når tilsvarende sikkerhetsnivå er dokumentert, jf. FEL § 10.",
      ],
      dokumentasjon: ["Risikovurdering med dato og navn.", "Henvisning til valgt løsning og eventuelle avvik fra norm med begrunnelse."],
      avvikOppfolging: ["Anlegg som er påbegynt uten risikovurdering, stoppes til vurderingen er skrevet og gjennomgått."],
      revisjon: aarlig,
      kilder: [FEL],
    },
  }),
  elektroRoutine({
    title: "Planlegging av elektrisk arbeid",
    description: "Opplysninger som skal være på plass før montørene starter.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 10, planlegging av arbeid",
    content: {
      formaal: "Starte arbeidet først når anlegget er kjent og sikkerhetstiltakene er valgt.",
      omfang: "Service, installasjon, feilretting og funksjonskontroll.",
      ansvar: [
        "Den som tar imot oppdraget: innhenter underlag fra kunde og netteier der det trengs.",
        "Ansvarlig for arbeidet: gjennomgår planen med dem som skal delta.",
      ],
      gjennomforing: [
        "Avklar spenningsnivå, tilførsel, eksisterende dokumentasjon, andre fag på stedet og om anlegget kan frakobles.",
        "Bestill materiell og verktøy som risikovurderingen krever, før avreise.",
        "Informer kunden og andre som blir berørt, om frakobling og om når anlegget settes i drift igjen.",
        "Ved melding til netteier: send meldingen før utførelse og endring der FEL § 14 krever det. Mindre endringer og anleggene forskriften unntar, meldes ikke.",
      ],
      dokumentasjon: ["Arbeidsgrunnlag og SJA.", "Melding til netteier der den er sendt.", "Navn på ansvarlig for arbeidet."],
      avvikOppfolging: ["Mangelfullt underlag som gjør metoden usikker, er grunn til å utsette oppdraget."],
      revisjon: aarlig,
      kilder: [FSE, FEL],
    },
  }),
  elektroRoutine({
    title: "Dimensjonering av lavspenningsanlegg",
    description: "Hvordan valg av tverrsnitt, vern og fordeling dokumenteres uten å gjengi normtabeller.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 10, § 16 og kapittel V",
    content: {
      formaal: "Dimensjonere anlegget slik at det tåler forutsatt last og ytre påvirkning, og slik at vernet beskytter ledere og utstyr.",
      omfang: "Prosjektering og endring av lavspenningsinstallasjoner. Forsyningsanlegg følger i tillegg forskrift om elektriske forsyningsanlegg.",
      ansvar: [
        "Den som prosjekterer: beregner og dokumenterer.",
        "Faglig ansvarlig: kontrollerer at dokumentasjonen gjør det mulig å vurdere samsvar.",
      ],
      gjennomforing: [
        "Ta utgangspunkt i samtidig last, forlegning, ytre påvirkning, kortslutningsstrøm og selektivitet.",
        "Følg normen som veiledningen til FEL viser til, eller dokumenter at en annen løsning gir tilsvarende sikkerhetsnivå. Ikke bland deler av ulike normer uten å dokumentere resultatet.",
        "Skriv forutsetningene slik at en annen fagperson kan etterprøve valget. Selve normtabellene kopieres ikke inn i rutinen.",
        "Endret last eller forlegning underveis krever ny vurdering før utførelse.",
      ],
      dokumentasjon: ["Beregningsforutsetninger og resultat.", "Valgt vern, tverrsnitt og forlegning.", "Kursfortegnelse som stemmer med det som er montert."],
      avvikOppfolging: ["Avvik mellom beregnet og montert løsning rettes før samsvarserklæring skrives."],
      revisjon: aarlig,
      kilder: [FEL, FEF],
    },
  }),
  elektroRoutine({
    title: "Valg av elektrisk materiell",
    description: "Krav til utstyr som bygges inn i anlegget.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 10 og § 28, forskrift om elektrisk utstyr",
    content: {
      formaal: "Bruke materiell som passer til spenning, strøm og ytre påvirkning på stedet.",
      omfang: "Alt materiell virksomheten monterer i andres eller egne anlegg.",
      ansvar: [
        "Prosjekterende og utførende: velger materiell ut fra risikovurderingen.",
        "Den som tar imot varer: avviser materiell uten sporbarhet eller med synlig skade.",
      ],
      gjennomforing: [
        "Kontroller at utstyret er beregnet for spenningen og for miljøet det monteres i. Utstyr som ikke tåler miljøet, kan bare brukes med egnet tilleggsbeskyttelse, jf. FEL § 28.",
        "Elektrisk utstyr som settes på markedet, skal oppfylle forskrift om elektrisk utstyr. Behold produsentens dokumentasjon der den trengs for samsvarsvurderingen.",
        "Ikke bland komponenter slik at produsentens forutsetning for tavle eller vern brytes, uten ny vurdering.",
        "Skadet eller ukjent materiell brukes ikke.",
      ],
      dokumentasjon: ["Datablad eller monteringsanvisning for valgt utstyr.", "Avvik der annet utstyr er brukt enn det som var prosjektert, med begrunnelse."],
      avvikOppfolging: ["Feil materiell oppdaget etter montering, byttes eller vurderes på nytt før anlegget tas i bruk."],
      revisjon: aarlig,
      kilder: [FEL],
    },
  }),
  elektroRoutine({
    title: "Sluttkontroll av elektrisk anlegg",
    description: "Kontroll og prøving før anlegget tas i bruk eller etter endring.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 12 første ledd, FSE § 21 idriftsetting",
    content: {
      formaal: "Bekrefte at anlegget oppfyller forskriftens krav før det spenningssettes for bruk.",
      omfang: "Nytt anlegg og hver endring, også der byggeplassen allerede er spenningssatt.",
      ansvar: [
        "Den som er ansvarlig for utførelsen eller endringen: sørger for kontroll og prøving.",
        "Faglig ansvarlig: fastsetter sjekklisten og hvem som kan gjennomføre kontrollen.",
      ],
      gjennomforing: [
        "Kontroller utførelse mot risikovurdering, tegning og valgt materiell. Se etter feil montasje, manglende merking og vern som ikke stemmer med kursen.",
        "Prøv det som er nødvendig for å avdekke feil før bruk, inkludert utstyr som er montert for å oppfylle sikkerhetskravene.",
        "Kontroller at kursfortegnelse, merking av brytere og dokumentasjon stemmer med det ferdige anlegget.",
        "Før spenning settes på nytt anlegg, eller på anlegg som har vært frakoblet, skal de som blir berørt få beskjed, jf. FSE § 21.",
        "Samsvarserklæring skrives ikke før sluttkontrollen er gjennomført.",
      ],
      dokumentasjon: ["Utfylt sluttkontroll med dato, navn og resultat.", "Feil som er rettet før overlevering.", "Melding om idriftsetting til berørte."],
      avvikOppfolging: ["Åpent avvik fra sluttkontrollen hindrer overlevering. Alvorlig feil rettes før annet arbeid prioriteres når feilen står i et tilsynsvedtak, jf. FEK § 4."],
      revisjon: aarlig,
      kilder: [FEL, FSE, FEK],
    },
  }),
  elektroRoutine({
    title: "Egenkontroll under installasjon",
    description: "Løpende kontroll mens arbeidet pågår, før den formelle sluttkontrollen.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 9 annet ledd og § 12",
    content: {
      formaal: "Fange feil mens anlegget fortsatt er tilgjengelig for retting.",
      omfang: "Alle montører på installasjons- og serviceoppdrag.",
      ansvar: [
        "Montør: kontrollerer eget arbeid før området lukkes eller forlates.",
        "Ansvarlig for arbeidet: tar stikkprøve der flere arbeider på samme anlegg.",
      ],
      gjennomforing: [
        "Kontroller tilkobling, forlegning, avstand, merking og at materiell stemmer med underlaget, før kledning eller jord skjuler det.",
        "Skjult varme og annet som ikke kan ses senere, kontrolleres og dokumenteres før det bygges inne.",
        "Noter avvik med en gang. Ikke overlat feilen til sluttkontrollen uten at den er kjent.",
      ],
      dokumentasjon: ["Notat på arbeidsordren om hva som er kontrollert før innbygging.", "Foto der det er nødvendig for å vise skjult utførelse."],
      avvikOppfolging: ["Gjennomgående feil fra samme montør tas opp i faglig oppfølging."],
      revisjon: aarlig,
      kilder: [FEL],
    },
  }),
  elektroRoutine({
    title: "Stikkprøvekontroll av utført elektrisk arbeid",
    description: "Faglig ansvarliges kontroll av ferdig arbeid og ferdig dokumentasjon.",
    category: "EL_SIKKERHET",
    legalReference: "FEK § 5 tredje ledd, stikkprøve",
    content: {
      formaal: "Etterprøve at utførelse og dokumentasjon holder det nivået foretaket har satt, og at lovkravene er fulgt.",
      omfang: "Et utvalg av avsluttede oppdrag. Utvalget skal treffe ulike montører og anleggstyper foretaket har registrert.",
      ansvar: [
        "Faglig ansvarlig: velger utvalg, gjennomfører eller bemyndiger kontrollen, og følger opp funn.",
        "Montør: stiller anlegg og dokumentasjon til disposisjon.",
      ],
      gjennomforing: [
        "Kontroller både det fysiske anlegget og at samsvarserklæring, sluttkontroll og kursfortegnelse er levert og stemmer.",
        "Ta med tilstedeværelse på byggeplass i et omfang som gjør det mulig å se at rutinene brukes.",
        "Funn som er brudd på forskrift, registreres som avvik. Funn som er svak praksis uten forskriftsbrudd, tas inn i opplæringen.",
        "Hyppighet fastsettes av faglig ansvarlig ut fra volum, erfaring og tidligere funn, og skrives i årsplanen.",
      ],
      dokumentasjon: ["Hvilke oppdrag som er kontrollert, funn og tiltak.", "Dato og navn på den som kontrollerte."],
      avvikOppfolging: ["Gjentatte funn hos samme person gir tettere oppfølging og kan begrense bemyndigelsen."],
      revisjon: aarlig,
      kilder: [FEK, FEL],
    },
  }),
  elektroRoutine({
    title: "Samsvarserklæring for elektrisk anlegg",
    description: "Hvem som skriver erklæringen, hva den skal inneholde, og hvor lenge den oppbevares.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 12 annet og fjerde ledd, FEL § 13, samsvarserklæring",
    content: {
      formaal: "Erklære at prosjektering, utførelse eller endring oppfyller sikkerhetskravene i FEL kapittel V.",
      omfang: "Enhver som er ansvarlig for prosjektering, utførelse eller endring. Lærlinger utsteder ikke erklæring.",
      ansvar: [
        "Faglig ansvarlig: sørger for at erklæring blir skrevet og levert eier.",
        "Den som signerer: står inne for den delen vedkommende erklærer.",
      ],
      gjennomforing: [
        "Skriv erklæringen etter sluttkontroll. Beskriv arbeidet slik at det er klart hva som er utført.",
        "Der ansvaret er delt, skal grensesnittet fremgå. Delegering skal kunne dokumenteres.",
        "Lever erklæring og underlagsdokumentasjon til eier av anlegget.",
        "Virksomheten oppbevarer kopi i minst fem år fra datoen på erklæringen.",
        "For bolig kan dokumentasjonen bygges opp slik at den dekker det DSB har akseptert som tilstrekkelig når den er korrekt utfylt. Skjemaet kopieres ikke inn i rutinen. Kravet er fortsatt FEL § 12.",
      ],
      dokumentasjon: ["Signert erklæring.", "Kvittering eller spor på at eier har fått den.", "Kopi i minst fem år."],
      avvikOppfolging: ["Anlegg levert uten erklæring er avvik og ettersendes så snart kontrollen er komplett."],
      revisjon: aarlig,
      kilder: [FEL],
    },
  }),
  elektroRoutine({
    title: "Kursfortegnelse",
    description: "Krav til kursfortegnelse og merking som følger anlegget.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 12, kursfortegnelse",
    content: {
      formaal: "Gjøre det mulig å se hva hver kurs forsyner, og hvilket vern som beskytter den.",
      omfang: "Fordelinger virksomheten bygger eller endrer.",
      ansvar: [
        "Montør: oppdaterer fortegnelsen før overlevering.",
        "Faglig ansvarlig: avviser overlevering der fortegnelsen ikke stemmer med anlegget.",
      ],
      gjennomforing: [
        "Før opp kursnummer, vern, tverrsnitt og hva kursen forsyner, slik at det stemmer med det som er montert.",
        "Merk brytere og utstyr som sluttkontrollen krever at er merket.",
        "Ved endring: oppdater eksisterende fortegnelse. Ikke lever en fortegnelse som bare viser den nye kursen når fordelingen er endret.",
        "Fest fortegnelsen ved fordelingen og legg kopi i dokumentasjonen til eier.",
      ],
      dokumentasjon: ["Kursfortegnelse som er datert.", "Notat om hvilke eksisterende kurser som er kontrollert ved en delendring."],
      avvikOppfolging: ["Fortegnelse som ikke stemmer, rettes før erklæring leveres."],
      revisjon: aarlig,
      kilder: [FEL],
      figurer: [
        figur(
          "fordeling",
          "Fordeling med merkede kurser",
          "Hver kurs merkes med nummer, vern og hva den forsyner. Fortegnelsen skal stemme med det som er montert.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Kundedokumentasjon for elektrisk anlegg",
    description: "Hvilket underlag eier skal ha, inkludert tavleskjema og bruksanvisning.",
    category: "EL_SIKKERHET",
    legalReference: "FEL § 12 tredje ledd, underlagsdokumentasjon og tavleskjema",
    content: {
      formaal: "Gi eier dokumentasjon som gjør det mulig å vurdere om anlegget er i samsvar med forskriften.",
      omfang: "Alle anlegg virksomheten prosjekterer, utfører eller endrer.",
      ansvar: [
        "Prosjekterende og utførende: utarbeider underlaget for sin del.",
        "Faglig ansvarlig: kontrollerer at pakken er levert før oppdraget lukkes.",
      ],
      gjennomforing: [
        "Samle risikovurdering, sluttkontroll, samsvarserklæring, kursfortegnelse og tekniske opplysninger om fordelingen.",
        "Legg ved monterings- og bruksanvisning der eier trenger den for sikker bruk og vedlikehold, inkludert skjult varme.",
        "Der det er tatt særlige forholdsregler for elektromagnetisk kompatibilitet, skal det følge instruks for bruk og vedlikehold av tiltakene.",
        "Eier skal oppbevare erklæringen og oppdatert dokumentasjon. Det fritar ikke utførende fra å levere den og fra å beholde egen kopi av erklæringen.",
      ],
      dokumentasjon: ["Komplett pakke per anlegg.", "Spor på utlevering."],
      avvikOppfolging: ["Manglende underlag ettersendes. Oppdraget regnes ikke som avsluttet i kvalitetssikringen før det er levert."],
      revisjon: aarlig,
      kilder: [FEL],
    },
  }),
  elektroRoutine({
    title: "Kontroll av måleinstrumenter",
    description: "Bruk og daglig kontroll av spenningsprøver og måleinstrument.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 14 bokstav c og § 19, måleinstrument",
    content: {
      formaal: "Unngå at et defekt instrument brukes til å friskmelde et anlegg.",
      omfang: "Spenningsprøvere, multimetre og annet måleutstyr som brukes i elektrisk arbeid.",
      ansvar: [
        "Bruker: kontrollerer instrumentet før og etter måling der metoden krever det.",
        "Faglig ansvarlig: tar defekt utstyr ut av bruk.",
      ],
      gjennomforing: [
        "Ved kontroll av spenningsløst anlegg: prøv instrumentet mot en kjent spenningskilde før måling, mål anlegget, og prøv instrumentet mot kjent kilde igjen.",
        "Bruk instrument som er beregnet for spenningen og kategorien på målestedet.",
        "Følg fastsatt prosedyre for måling og feilsøking, jf. FSE § 19.",
        "Instrument med skadet ledning, sikring eller hus brukes ikke.",
      ],
      dokumentasjon: ["Utstyrsliste med eier eller bil.", "Merknad når et instrument er tatt ut av bruk."],
      avvikOppfolging: ["Måling utført med instrument som ikke ble kontrollert, gjennomgås. Ved tvil måles anlegget på nytt."],
      revisjon: aarlig,
      kilder: [FSE],
    },
  }),
  elektroRoutine({
    title: "Kalibrering av måleinstrumenter",
    description: "Når instrumentet skal ha sporbar kontroll ut over den daglige funksjonskontrollen.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 19, kalibrering etter produsentens anvisning",
    content: {
      formaal: "Holde måleutstyr som brukes til å vurdere samsvar, innenfor den nøyaktigheten oppgaven krever.",
      omfang: "Instrumenter der produsenten eller måleoppgaven krever periodisk kalibrering. Enkel spenningsprøver som bare funksjonskontrolleres før og etter bruk, følger rutinen for måleinstrumenter.",
      ansvar: [
        "Faglig ansvarlig: avgjør hvilke instrumenter som skal kalibreres, og med hvilket intervall produsenten angir.",
        "Den som har utstyret: leverer det inn før datoen og bruker ikke utløpt instrument til samsvarsvurdering.",
      ],
      gjennomforing: [
        "Følg produsentens intervall. Ikke sett et årsintervall der produsenten ikke krever det, og ikke forleng et intervall produsenten har satt.",
        "Kalibrering skal kunne spores til den som utførte den.",
        "Juster eller kasser instrument som er utenfor toleranse. Vurder om målinger gjort siden forrige godkjente kontroll må gjøres om.",
      ],
      dokumentasjon: ["Kalibreringsbevis med dato og neste forfall.", "Liste over instrumenter som er inne til kontroll."],
      avvikOppfolging: ["Bruk av instrument med utløpt kalibrering til en måling som krever det, er avvik."],
      revisjon: aarlig,
      kilder: [FSE],
    },
  }),
  elektroRoutine({
    title: "Isolert verktøy og AUS-utstyr",
    description: "Kontroll av isolert verktøy, avskjerming og utstyr for arbeid under spenning.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 16 og § 17, AUS-utstyr, årlig oppfølging av verktøy",
    content: {
      formaal: "Bruke bare verktøy og beskyttelse som er helt og beregnet for spenningen.",
      omfang: "Isolert håndverktøy, isolerende matter og duker, avskjerming og annet AUS-utstyr.",
      ansvar: [
        "Bruker: ser over utstyret før hver bruk.",
        "Faglig ansvarlig: gjennomgår felles utstyr og personlig utstyr minst hver 12. måned.",
      ],
      gjennomforing: [
        "Kontroller isolasjon for kutt, slitasje og merking som viser hvilken spenning utstyret er beregnet for.",
        "Beskyttelsesinnretninger skal være egnet for arbeidet og spenningen og være i forsvarlig stand, jf. FSE § 17.",
        "Utstyr som feiler kontrollen, merkes og tas ut av bruk samme dag.",
        "Den årlige gjennomgangen erstatter ikke kontrollen før bruk.",
      ],
      dokumentasjon: ["Årlig gjennomgang med dato og resultat.", "Utstyr som er kassert."],
      avvikOppfolging: ["Funn av skadet utstyr i bruk er avvik og gjennomgås med den som har brukt det."],
      revisjon: aarlig,
      kilder: [FSE],
      figurer: [
        figur(
          "isolert-verktoy",
          "Isolert skrutrekker og avskjerming",
          "Se over isolasjon og merking før bruk. Skadet utstyr tas ut av bruk samme dag.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Personlig verneutstyr ved elektrisk arbeid",
    description: "Hvordan behovet for verneutstyr vurderes for det enkelte oppdraget.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 10, verneutstyr",
    content: {
      formaal: "Bruke verneutstyr i det omfanget risikovurderingen krever, og ikke som erstatning for frakobling.",
      omfang: "Alt arbeid på eller nær ved elektriske anlegg.",
      ansvar: [
        "Ansvarlig for arbeidet: fastsetter verneutstyr ut fra metode, spenning og mulig lysbue.",
        "Arbeidsgiver: holder utstyret tilgjengelig og i stand.",
        "Bruker: bruker det som er bestemt, og sier fra om skade.",
      ],
      gjennomforing: [
        "Vurder omfanget i planleggingen: øyevern, hansker, hjelm, hørsel og bekledning mot lysbue der energien tilsier det.",
        "Verneutstyr velges etter oppgaven. Ikke angi en bekledningsklasse i rutinen som om den gjelder alle tavler.",
        "Skadet eller forurenset utstyr byttes før bruk.",
        "Overordnet planlegging skal også dekke anskaffelse, bruk, vedlikehold og kontroll av verne- og sikkerhetsutstyr.",
      ],
      dokumentasjon: ["Verneutstyr som er krevd, står i SJA.", "Utstyrsliste og den årlige gjennomgangen."],
      avvikOppfolging: ["Manglende pålagt verneutstyr stanser oppdraget."],
      revisjon: aarlig,
      kilder: [FSE, AML],
      figurer: [
        figur(
          "verneutstyr",
          "Hjelm, visir, hansker og bekledning",
          "Hvilket vern som skal brukes, bestemmes i risikovurderingen for oppdraget. Figuren viser typene, ikke en bekledningsklasse.",
        ),
      ],
    },
  }),
  elektroRoutine({
    title: "Beredskap ved strømulykke",
    description: "Første handling når en person har fått strøm gjennom kroppen.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 8, AML § 5-2, strømulykke",
    content: {
      formaal: "Få den skadde løs fra spenningen og under medisinsk hjelp uten at flere blir skadet.",
      omfang: "Alle oppdrag og egne lokaler.",
      ansvar: [
        "Nærmeste person: bryter strømmen hvis det kan gjøres sikkert, varsler 113 og starter førstehjelp.",
        "Leder: varsler pårørende og sikrer stedet for tilsyn og politi der hendelsen krever det.",
      ],
      gjennomforing: [
        "Ikke berør personen eller anlegget. Koble fra om det kan gjøres uten ny risiko. Bruk ikke kroppen som isolasjon.",
        "Ring 113 ved bevisstløshet, brannskade, smerter i brystet eller hvis personen har sittet fast i strøm.",
        "Start hjerte-lunge-redning hvis personen ikke puster normalt og den som hjelper er øvd.",
        "Den skadde skal vurderes av helsepersonell også når vedkommende føler seg fin etter støtet.",
        "Meld hendelsen videre etter rutinen for varsling av elektriske ulykker.",
      ],
      dokumentasjon: ["Intern melding samme dag.", "Navn på den som varslet nødetat."],
      avvikOppfolging: ["Etter hendelsen gjennomgås metode, utstyr og opplæring før likt arbeid fortsetter."],
      revisjon: aarlig,
      kilder: [FSE, AML],
    },
  }),
  elektroRoutine({
    title: "Beredskap ved lysbueskade",
    description: "Førstehjelp og stans etter lysbue, uten å blande det med vanlig brannskade alene.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 8 og § 10, lysbue",
    content: {
      formaal: "Begrense skade etter lysbue og hindre at arbeidet fortsetter i et anlegg som ikke er sikret.",
      omfang: "Tavler, fordelinger og annet utstyr der kortslutning kan gi lysbue.",
      ansvar: [
        "Den som leder arbeidet: får folk ut av området og varsler 113 ved personskade.",
        "Faglig ansvarlig: beslutter når anlegget kan arbeides på igjen.",
      ],
      gjennomforing: [
        "Fjern personen fra området når det kan gjøres uten ny lysbue. Slokk flamme i klær.",
        "Kjøl forbrenning med rennende, lunkent vann. Ikke dra av klær som sitter fast i såret, og ikke smør på noe.",
        "Beskytt mot nedkjøling etter kjølingen. Ring 113 ved lysbue mot hud, øyne eller luftveier.",
        "Anlegget betjenes ikke videre før skaden på utstyret er vurdert.",
      ],
      dokumentasjon: ["Hendelsesmelding med anlegg, avstand og hvilket arbeid som pågikk.", "Helseoppfølging der personen samtykker til at virksomheten registrerer det som trengs for HMS-oppfølgingen."],
      avvikOppfolging: ["Lysbue er avvik uansett om noen ble sykmeldt. Risikovurdering og verneutstyr gjennomgås."],
      revisjon: aarlig,
      kilder: [FSE],
    },
  }),
  elektroRoutine({
    title: "Varsling av elektriske ulykker",
    description: "Hvem som skal ha melding etter støt, lysbue eller skade på anlegg.",
    category: "EL_SIKKERHET",
    legalReference: "FSE § 8, FEL § 15, melding av ulykke",
    content: {
      formaal: "Melde elektriske ulykker og uhell snarest mulig til tilsynsmyndigheten, og ta vare på alvorlige arbeidsulykker etter arbeidsmiljøloven.",
      omfang: "Personskade og skade på anlegg eller eiendom som er forårsaket av elektrisitet, eller som oppstår ved arbeid på eller betjening av elektriske anlegg.",
      ansvar: [
        "Den som oppdager hendelsen: varsler leder umiddelbart.",
        "Daglig leder eller faglig ansvarlig: sender meldingen til DSB og vurderer melding til Arbeidstilsynet og politiet.",
      ],
      gjennomforing: [
        "Meld personskade og skade på anlegg eller eiendom til tilsynsmyndigheten snarest mulig, jf. FSE § 8 og FEL § 15.",
        "Meld også støt uten fravær internt, slik at årsaken kan følges opp.",
        "Dødsfall og alvorlig personskade varsles i tillegg Arbeidstilsynet og politiet så snart som mulig, jf. arbeidsmiljøloven § 5-2. Skriftlig bekreftelse sendes som loven krever.",
        "Varsle pårørende ved personskade. Ikke vent på intern avklaring før nødetat er varslet.",
        "Farlige forhold ved installasjon eller utstyr som virksomheten oppdager, meldes til DSB eller DLE selv om virksomheten ikke har forårsaket dem.",
      ],
      dokumentasjon: ["Tidspunkt for intern melding og for melding til myndighet.", "Kvittering eller referansenummer.", "Tiltak som er gjort for å hindre gjentakelse."],
      avvikOppfolging: ["Manglende melding oppdaget i ettertid sendes så snart den oppdages, og registreres som avvik."],
      revisjon: aarlig,
      kilder: [FSE, FEL, AML],
    },
  }),
  elektroRoutine({
    title: "Forberedelse til DLE-tilsyn",
    description: "Hva som skal være tilgjengelig når det lokale eltilsynet reviderer internkontrollen.",
    category: "HMS_STYRING",
    legalReference: "El-tilsynsloven §§ 3 og 5, FEL § 9 periodisk kontroll av eget anlegg",
    content: {
      formaal: "Kunne vise internkontrollen og det elektriske anlegget i egne lokaler når DLE kommer.",
      omfang: "Varslet revisjon og uvarslet tilsyn. Tilsynet skal ha uhindret adgang og skal legitimere seg.",
      ansvar: [
        "Daglig leder og faglig ansvarlig: setter av tid og er til stede, eller stiller med stedfortreder som kan redegjøre.",
        "HMS-ansvarlig: samler rutinene, kompetanseoversikten og avvikene.",
      ],
      gjennomforing: [
        "Gå gjennom intervjulisten før besøket: internkontroll, faglig ansvarlig, FSE, utførte anlegg og egne lokaler.",
        "Ha Elvirksomhetsregisteret, kvalifikasjoner, FSE- og førstehjelpsopplæring, samsvarserklæringer og sluttkontroller tilgjengelig.",
        "Egne lokaler: vis rutine for ettersyn og vedlikehold etter FEL § 9, eller skriftlig bekreftelse fra eier av bygget. Eget utstyr som virksomheten bruker, følges opp uansett hvem som eier bygget.",
        "Skriv opp andre bygg og boliger virksomheten eier, med adresse.",
        "Punktet der DLE selv verifiserer lokalene, fylles ut av tilsynet. Virksomheten skal gi adgang til tavlerom og vise merking og kursfortegnelse.",
      ],
      dokumentasjon: ["Mappe eller systemuttrekk som følger intervjupunktene.", "Kontroll av eget anlegg eller eiers bekreftelse."],
      avvikOppfolging: ["Hull som oppdages før tilsynet, registreres og får tiltak med frist. Ikke skjul åpne avvik."],
      revisjon: aarlig,
      kilder: [ELTILSYN, FEL, IK, FEK, FSE],
    },
  }),
  elektroRoutine({
    title: "Lukking av avvik fra DLE",
    description: "Hvordan pålegg og avvik fra tilsynet rettes, og hva som prioriteres først.",
    category: "HMS_STYRING",
    legalReference: "FEK § 4, el-tilsynsloven § 6",
    content: {
      formaal: "Rette feil og mangler som tilsynsmyndigheten har påpekt, og prioritere det alvorlige foran annet arbeid.",
      omfang: "Vedtak, pålegg og avvik fra DLE eller DSB. En anmerkning er et forhold tilsynet peker på uten at det er brudd på krav. Den følges opp, men er ikke et avvik etter tilsynets definisjon.",
      ansvar: [
        "Faglig ansvarlig: vurderer alvorlighet og setter rekkefølge.",
        "Daglig leder: frigjør tid slik at alvorlige feil går foran annet arbeid.",
      ],
      gjennomforing: [
        "Registrer hvert punkt med frist fra vedtaket.",
        "Alvorlige feil og mangler i vedtak utbedres før annet arbeid, jf. FEK § 4.",
        "Dokumenter hva som er gjort, og meld tilbake slik vedtaket krever.",
        "Vurder om samme feil kan finnes på andre anlegg virksomheten har levert. Rett der det er grunn til det.",
        "Pålegg kan følges av tvangsmulkt etter el-tilsynsloven. Fristen er derfor en del av oppfølgingen, ikke en orientering.",
      ],
      dokumentasjon: ["Vedtaket.", "Utbedring med foto eller ny kontroll der det er relevant.", "Dato for tilbakemelding."],
      avvikOppfolging: ["Frist som ikke holdes, eskaleres til daglig leder før fristen går ut."],
      revisjon: aarlig,
      kilder: [FEK, ELTILSYN],
    },
  }),
  elektroRoutine({
    title: "Faglig oppfølging av montører",
    description: "Hvordan faglig ansvarlig følger opp utførelse, opplæring og hendelser.",
    category: "HMS_STYRING",
    legalReference: "FEK § 5, faglig ansvarlig",
    content: {
      formaal: "Oppdage svak utførelse og manglende rutinebruk før det blir skade eller tilsynsavvik.",
      omfang: "Alle som utfører elektrisk arbeid for foretaket, inkludert innleide.",
      ansvar: [
        "Faglig ansvarlig: planlegger oppfølgingen og er til stede på prosjekter i et omfang som gjør kontrollen reell.",
        "Montør: tar imot veiledning og melder fra om forhold vedkommende ikke kan løse innenfor bemyndigelsen.",
      ],
      gjennomforing: [
        "Følg opp nye montører tettere de første oppdragene.",
        "Bruk funn fra stikkprøve, avvik og nestenulykker som grunnlag for neste gjennomgang.",
        "Hold personellet oppdatert på faglige endringer som gjelder foretakets anleggstyper.",
        "Infoskriv fra DLE gjennomgås av faglig ansvarlig og gjøres kjent for dem som trenger det.",
      ],
      dokumentasjon: ["Dato, hvem som er fulgt opp, og hva som ble avtalt.", "Kobling til avvik der oppfølgingen kommer derfra."],
      avvikOppfolging: ["Montør som gjentar samme brudd, tas ut av den oppgaven til ny opplæring og kontroll er gjort."],
      revisjon: aarlig,
      kilder: [FEK, FSE],
    },
  }),
  elektroRoutine({
    title: "Internrevisjon av internkontrollen",
    description: "Systematisk gjennomgang av om internkontrollen virker.",
    category: "HMS_STYRING",
    legalReference: "Internkontrollforskriften § 5 åttende strekpunkt, internrevisjon",
    content: {
      formaal: "Kontrollere at rutinene brukes, og at de fortsatt treffer kravene som gjelder foretaket.",
      omfang: "Hele internkontrollen for elektrovirksomheten, minst én gang i året.",
      ansvar: [
        "Daglig leder: setter av tid og behandler resultatet.",
        "Faglig ansvarlig og HMS-ansvarlig: gjennomfører gjennomgangen og foreslår endringer.",
      ],
      gjennomforing: [
        "Se på mål, organisasjon, kompetanse, risikovurderinger, avvik, FSE-rutiner og om registreringen i Elvirksomhetsregisteret stemmer.",
        "Ta med åpne avvik, ulykker, stikkprøver og funn fra forrige tilsyn.",
        "Skriv hva som fungerer, hva som skal endres, hvem som eier tiltaket og fristen.",
        "Medvirkning fra ansatte tas med der de har erfaring som ledelsen ikke har.",
      ],
      dokumentasjon: ["Referat med dato og deltakere.", "Tiltak med ansvar og frist."],
      avvikOppfolging: ["Tiltak fra gjennomgangen som ikke er startet ved neste møte, tas opp på nytt og får ny frist eller ny eier."],
      revisjon: aarlig,
      kilder: [IK],
    },
  }),
  elektroRoutine({
    title: "EE-avfall fra elektrooppdrag",
    description: "Sortering og levering av kasserte elektriske og elektroniske produkter.",
    category: "MILJO",
    legalReference: "Avfallsforskriften kapittel 1",
    content: {
      formaal: "Holde EE-avfall ute av restavfallet og levere det til godkjent mottak.",
      omfang: "Utstyr virksomheten demonterer eller tar med fra oppdrag, og EE-produkter virksomheten selv kasserer. Løse batterier følger rutinen for batterier.",
      ansvar: [
        "Montør: tar med demontert EE-utstyr og legger det i merkede beholdere.",
        "Daglig leder: har avtale om henting eller levering.",
      ],
      gjennomforing: [
        "Sorter EE-avfall fra annet avfall. Ikke knus produkter som kan inneholde miljøskadelige komponenter.",
        "Lever næringsavfall til aktør som samler inn for godkjent returselskap, eller til kommunalt mottak som tar imot næringsavfall. Kommunen kan ta betalt for næringsavfall.",
        "EE-avfall skal ikke hentes av aktør uten grunnlag i avfallsforskriften § 1-3a.",
        "Der virksomheten selv omsetter EE-produkter, gjelder forhandlerpliktene i avfallsforskriften § 1-4 til § 1-6 i tillegg.",
      ],
      dokumentasjon: ["Hentelapp eller kvittering fra mottak.", "Avtale med innsamler."],
      avvikOppfolging: ["EE-avfall i restavfall eller henting uten avtale registreres som avvik."],
      revisjon: aarlig,
      kilder: [AVFALL],
    },
  }),
  elektroRoutine({
    title: "Kasserte batterier",
    description: "Sortering av løse batterier og batterier som er farlig avfall.",
    category: "MILJO",
    legalReference: "Avfallsforskriften kapittel 3 og § 11-5",
    content: {
      formaal: "Samle kasserte batterier for seg, og hindre brann ved lagring.",
      omfang: "Løse batterier fra oppdrag og fra eget lager. Batterier som sitter i EE-produkt, følger EE-avfallet til de tas ut.",
      ansvar: [
        "Montør: legger kasserte batterier i merket beholder, ikke i restavfall.",
        "Lageransvarlig: holder poler beskyttet mot kortslutning og leverer videre.",
      ],
      gjennomforing: [
        "Løse batterier omfattes av avfallsforskriften kapittel 3 og skal ikke kastes sammen med annet avfall.",
        "Blybatterier, nikkel-kadmiumbatterier og andre batterier som er farlig avfall, oppbevares og leveres etter kapittel 11.",
        "Teip poler eller bruk original eske slik at batterier ikke kan kortslutte i beholderen.",
        "Skadet litiumbatteri legges for seg, beskyttet mot støt og varme, og leveres som farlig avfall.",
      ],
      dokumentasjon: ["Kvittering ved levering.", "Avvik hvis batterier er funnet i restavfall."],
      avvikOppfolging: ["Bulk lagring uten polbeskyttelse tømmes og ryddes samme dag."],
      revisjon: aarlig,
      kilder: [AVFALL],
    },
  }),
  elektroRoutine({
    title: "Kabelavfall",
    description: "Skille mellom ren kabel, EE-utstyr og kabel som er farlig avfall.",
    category: "MILJO",
    legalReference: "Avfallsforskriften kapittel 1 og kapittel 11, kabelavfall",
    content: {
      formaal: "Sortere kabel slik at metall kan gjenvinnes og farlig avfall ikke blandes inn.",
      omfang: "Kabel og ledning som demonteres på oppdrag eller kasseres fra lager.",
      ansvar: [
        "Montør: sorterer på bil eller lager etter typen.",
        "Daglig leder: har mottak for metallkabel og for farlig avfall.",
      ],
      gjennomforing: [
        "Ren installasjonskabel uten olje, blymantel eller annen farlig isolasjon leveres som kabelavfall til mottak som tar imot den.",
        "Armatur, bryter og annet produkt på kabelen er EE-avfall og tas av før kabelen legges i metallfraksjonen.",
        "Kabel med olje, kulltjære eller annet farlig stoff leveres som farlig avfall og blandes ikke med ren kabel.",
        "Kapp som ligger igjen hos kunde, tas med. Ikke legg kabel i kundens restavfall.",
      ],
      dokumentasjon: ["Leveringskvittering.", "Beskrivelse av fraksjoner på lageret."],
      avvikOppfolging: ["Blanding av farlig kabel i ren fraksjon stoppes, og partiet vurderes på nytt før levering."],
      revisjon: aarlig,
      kilder: [AVFALL],
    },
  }),
  elektroRoutine({
    title: "Farlig avfall fra elektrovirksomhet",
    description: "Oppbevaring og levering av farlig avfall som oppstår i virksomheten.",
    category: "MILJO",
    legalReference: "Avfallsforskriften § 11-5 og § 11-8",
    content: {
      formaal: "Oppbevare og levere farlig avfall slik at det ikke forurenser eller skader noen.",
      omfang: "Spray, løsemiddel, maling, olje, batterier som er farlig avfall, og annet farlig avfall fra verksted og oppdrag.",
      ansvar: [
        "Daglig leder: sørger for merket oppbevaring og levering minst én gang i året når mengden overstiger 1 kg.",
        "Ansatt: legger farlig avfall i riktig beholder og sier fra når beholderen er full.",
      ],
      gjennomforing: [
        "Farlig avfall blandes ikke med annet avfall. Ulike typer blandes ikke hvis det kan gi forurensning eller problem for videre håndtering.",
        "Lever til virksomhet som kan håndtere avfallet etter avfallsforskriften § 11-6 og § 11-7. Ved bruk av transportør skal det foreligge avtale med mottaket.",
        "Leveringsplikten inntrer ikke før samlet mengde overstiger 1 kg, men avfallet skal likevel oppbevares forsvarlig fra første kilo.",
        "Ved driftsstans ut over tre måneder eller nedleggelse leveres avfallet med en gang.",
        "Ta vare på skriftlig dokumentasjon på hvor avfallet er levert, i minst tre år.",
      ],
      dokumentasjon: ["Deklarasjon eller kvittering.", "Oversikt over beholdere og hva de er merket med."],
      avvikOppfolging: ["Søl og feilsortering ryddes opp og meldes. Manglende levering før årsfristen er avvik."],
      revisjon: aarlig,
      kilder: [AVFALL],
    },
  }),
];
