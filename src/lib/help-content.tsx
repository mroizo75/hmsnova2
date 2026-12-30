import { HelpContent } from "@/components/dashboard/page-help-dialog";

export const helpContent: Record<string, HelpContent> = {
  documents: {
    title: "Dokumentstyring",
    description: "Styrende dokumenter som skal distribueres til ansatte (IK-HMS § 5)",
    sections: [
      {
        heading: "Hva hører hjemme her?",
        emoji: "📚",
        content:
          "Dokumenter er arkivet for styrende filer du deler med ansatte: KS-dokumenter, policyer, instrukser og andre viktige dokumenter som krever versjon, godkjenning og lesebekreftelse. HMS-håndbok, rutiner, beredskap, stoffkartotek og skjemaer har egne funksjoner.",
      },
      {
        heading: "Hvorfor trenger du dette?",
        emoji: "🎯",
        items: [
          {
            title: "Konsistent arbeidsmetodikk",
            description:
              "Sikrer at alle i organisasjonen jobber på samme måte og følger samme standarder.",
          },
          {
            title: "Sporbarhet og revisjon",
            description:
              "Dokumenterer hva som er gjort, når og av hvem. Viktig for internkontroll og eksterne revisjoner.",
          },
          {
            title: "Kompetanseoverføring",
            description:
              "Nye medarbeidere kan raskt lære seg riktig fremgangsmåte ved å lese dokumentene.",
          },
          {
            title: "ISO-krav oppfylt",
            description:
              "ISO 9001/14001/45001 krever dokumentert informasjon (krav 7.5) med kontrollert utgave.",
          },
        ],
      },
      {
        heading: "Hvordan bruke modulen?",
        emoji: "🔧",
        items: [
          {
            title: "1. Start med maler",
            description:
              "Bruk ferdiglagde maler for å komme raskt i gang med prosedyrer, instrukser og policyer.",
          },
          {
            title: "2. Versjonshåndtering",
            description:
              "Systemet sporer automatisk alle versjoner. Du kan alltid gå tilbake til tidligere versjoner.",
          },
          {
            title: "3. Godkjenningsflyt",
            description:
              "Send dokumenter til godkjenning før de aktiveres. Dette sikrer kvalitet og etterlevelse.",
          },
          {
            title: "4. Regelmessig gjennomgang",
            description:
              "Sett opp påminnelser for revisjoner. Dokumenter skal gjennomgås minimum årlig.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 7.5 - Dokumentert informasjon",
      "ISO 14001 (Miljø): Krav 7.5 - Dokumenterte miljøprosedyrer",
      "ISO 45001 (HMS): Krav 7.5 - Dokumenterte HMS-prosedyrer",
      "ISO 27001 (IT-sikkerhet): Krav 7.5 - ISMS-dokumentasjon",
    ],
    tips: [
      "Start med å lage en dokumenthierarki: Policy → Prosedyre → Instruksjon",
      "Bruk klart og enkelt språk som alle i organisasjonen forstår",
      "Koble dokumenter til risikoer, mål og tiltak for helhetlig oversikt",
      "Sett eier og revisjonsintervall på hvert dokument",
      "Tren medarbeidere i nye og oppdaterte prosedyrer",
    ],
  },

  legalRegister: {
    title: "Juridisk register",
    description: "Oversikt over lover og forskrifter som gjelder for virksomheten din basert på bransje",
    sections: [
      {
        heading: "Hva vises her?",
        emoji: "📋",
        content:
          "Listen viser lover og forskrifter som er relevante for din bransje. Lenkene åpner Lovdata.no eller Arbeidstilsynet der du kan lese fullstendig lovtekst.",
      },
      {
        heading: "Rutiner fra regelverket",
        emoji: "📋",
        content:
          "Juridisk register viser lover og forskrifter. Når profilen er opprettet, foreslår systemet rutiner ut fra kravene. Publisering og vedlikehold skjer under Rutiner — ikke her.",
      },
      {
        heading: "Viktig om juridisk ansvar",
        emoji: "⚠️",
        content:
          "Dette er en oversikt og veiledning. Systemet utgjør ikke juridisk rådgivning. For spesifikke spørsmål om lover og forskrifter, rådfør deg med jurist eller sjekk Lovdata.no.",
      },
      {
        heading: "Regelverksendringer",
        emoji: "🔔",
        content:
          "Internkontrollforskriften § 5 nr. 1 og nr. 2 krever at virksomheten har oversikt over gjeldende HMS-krav og informerer ansatte om endringer. HMS Nova skanner Norsk Lovtidend og Arbeidstilsynet hver mandag. Når en endring er vurdert, får berørte bedrifter varsel her og i varslingssenteret.",
      },
    ],
  },

  risks: {
    title: "Risikostyring",
    description: "Identifiser, vurder og håndter risikoer i din organisasjon",
    sections: [
      {
        heading: "Hva er risikostyring?",
        emoji: "⚠️",
        content:
          "Risikostyring handler om å identifisere hva som kan gå galt, vurdere hvor alvorlig det kan være, og sette inn tiltak for å forebygge eller redusere konsekvensene. Dette gjelder alt fra arbeidsulykker til miljøskader og forretningsrisiko.",
      },
      {
        heading: "Skal tiltak i en risikovurdering lukkes?",
        emoji: "1️⃣",
        content:
          "Ja. Tiltak som opprettes i en risikovurdering skal følges opp og lukkes når de er gjennomført og verifisert (ISO 45001 kap. 6.1 og 8.1, ISO 9001 kap. 6.1). Kravet er: Identifiser risiko → vurder risiko → planlegg tiltak → gjennomfør tiltak → evaluer effekt. Hvis tiltak ikke lukkes, kan du ikke dokumentere at risikoen er redusert.",
        items: [
          {
            title: "Riktig praksis i HMS Nova",
            description:
              "1) Risiko registreres. 2) Tiltak opprettes med ansvarlig og frist. 3) Tiltaket gjennomføres. 4) Risiko revurderes. 5) Tiltaket settes til lukket. 6) Effekt dokumenteres. Tiltaket lukkes – selve risikovurderingen lukkes ikke, den revideres.",
          },
        ],
      },
      {
        heading: "Hvorfor er det viktig?",
        emoji: "🛡️",
        items: [
          {
            title: "Forebygge skader og tap",
            description:
              "Reduserer sannsynligheten for ulykker, miljøhendelser og økonomisk tap.",
          },
          {
            title: "Lovpålagt",
            description:
              "Arbeidsmiljøloven og HMS-forskriften krever systematisk risikostyring.",
          },
          {
            title: "ISO-krav",
            description:
              "Alle relevante ISO-standarder krever strukturert risikohåndtering.",
          },
          {
            title: "Bedre beslutninger",
            description:
              "Hjelper ledelsen å ta informerte beslutninger om ressursbruk og prioriteringer.",
          },
        ],
      },
      {
        heading: "Slik jobber du med risikoer",
        emoji: "📊",
        items: [
          {
            title: "1. Identifiser risikoer",
            description:
              "Kartlegg alle potensielle farer: fysiske, kjemiske, ergonomiske, psykososiale, miljø- og forretningsrisikoer.",
          },
          {
            title: "2. Vurder sannsynlighet og konsekvens",
            description:
              "Bruk risikomatrise (5×5 eller tilsvarende) for å rangere risikoene.",
          },
          {
            title: "3. Bestem tiltak",
            description:
              "Prioriter høye risikoer. Bruk forebyggende tiltak (eliminere, redusere) før beskyttende (verneutstyr).",
          },
          {
            title: "4. Oppfølging",
            description:
              "Sjekk at tiltakene fungerer og at restrisikoen er akseptabel. Revurder årlig eller ved endringer. Lukk tiltak når de er gjennomført.",
          },
        ],
      },
      {
        heading: "Hva skal lukkes – og hva skal ikke?",
        emoji: "3️⃣",
        items: [
          {
            title: "Tiltak i risikovurdering",
            description: "✅ Ja – når gjennomført og kontrollert.",
          },
          {
            title: "Avvik",
            description: "✅ Ja – etter korrigerende tiltak og verifisering.",
          },
          {
            title: "Risikovurdering",
            description: "❌ Nei – den revideres, ikke lukkes.",
          },
          {
            title: "Systemdokumenter",
            description: "❌ Nei – de versjonstyres.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 31000: Risikovurdering – prinsipper og retningslinjer",
      "ISO 9001 (Kvalitet): Krav 6.1 - Risikobasert tilnærming",
      "ISO 14001 (Miljø): Krav 6.1.2 - Miljøaspekter og risikovurdering",
      "ISO 45001 (HMS): Krav 6.1.2 - Fareidentifisering og risikovurdering",
      "ISO 27001 (IT-sikkerhet): Krav 6.1.2 - Informasjonssikkerhetsrisikovurdering",
    ],
    tips: [
      "Involver de ansatte – de kjenner best til farene i sitt arbeid",
      "Bruk vernerunder, HMS-møter og inspeksjoner for å identifisere risikoer",
      "Dokumenter både risikoene og tiltakene grundig",
      "Lukk tiltak når de er gjennomført – ellers kan du ikke dokumentere redusert risiko",
      "Revurder risikoen etter tiltak – fyll ut restrisiko (S×K etter tiltak)",
      "ISO PDCA: Risiko = Plan, Tiltak = Do, Kontroll = Check, Forbedring = Act",
    ],
  },

  checklists: {
    title: "Sjekklister",
    description: "Bedriftens egne kontroller, med tydelig resultat og tilgang",
    sections: [
      {
        heading: "Hva er dette?",
        emoji: "✅",
        content:
          "Her lager bedriften egne sjekklister for oppstart, kontroll og faste rutiner. Det er ikke det samme som vernerunde. Internkontrollforskriften § 5 nr. 6 og 7 krever at farer kartlegges og at tiltak følges opp. Sjekklisten er verktøyet dere bruker til det.",
      },
      {
        heading: "Slik brukes den",
        emoji: "🧭",
        items: [
          {
            title: "Bygg punktene",
            description: "Del opp i bolker. Merk det som må besvares. Avvik krever en forklaring, jf. AML § 2-3.",
          },
          {
            title: "Velg tilgang",
            description: "Alle, utvalgte roller eller utvalgte personer. Andre ser ikke sjekklisten.",
          },
          {
            title: "Velg mottakere",
            description: "De varsles når sjekklisten sendes inn, og ser hvem som fylte ut, hvor, og hvilke avvik som ble funnet.",
          },
        ],
      },
    ],
  },

  inspections: {
    title: "Inspeksjoner og vernerunder",
    description: "Gjennomfør systematiske kontroller av arbeidsmiljøet",
    sections: [
      {
        heading: "Hva er inspeksjoner?",
        emoji: "🔍",
        content:
          "Inspeksjoner er systematiske kontroller for å avdekke risiko, avvik og forbedringsområder. Vernerunder er en form for inspeksjon der verneombud og ledelse går sammen gjennom arbeidsområdene.",
      },
      {
        heading: "Hvorfor gjennomføre inspeksjoner?",
        emoji: "✅",
        items: [
          {
            title: "Lovpålagt",
            description:
              "Arbeidsmiljøloven § 6-2 krever at arbeidsgiver gjennomfører systematisk kontroll.",
          },
          {
            title: "Forebygg ulykker",
            description:
              "Oppdager farer og svakheter før de fører til skader eller tap.",
          },
          {
            title: "Dokumentasjon",
            description:
              "Beviser at du har internkontroll og oppfyller lovkrav.",
          },
          {
            title: "Kontinuerlig forbedring",
            description:
              "Identifiserer forbedringsmuligheter i arbeidsprosesser og utstyr.",
          },
        ],
      },
      {
        heading: "Hvordan gjennomføre inspeksjoner",
        emoji: "📝",
        items: [
          {
            title: "1. Bruk sjekklister",
            description:
              "Lag maler basert på arbeidsområde, utstyr eller prosess. HMS Nova har ferdiglagde maler.",
          },
          {
            title: "2. Involver de ansatte",
            description:
              "Ta med verneombud og medarbeidere som kjenner området godt.",
          },
          {
            title: "3. Ta bilder",
            description:
              "Dokumenter avvik med foto. Enklere å følge opp og kommunisere.",
          },
          {
            title: "4. Oppfølging",
            description:
              "Ikke OK blir et funn. Småting følges opp som utbedring på vernerunden. Meld som avvik når forholdet er mer alvorlig. Lukk funnet når utbedringen er dokumentert.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 45001 (HMS): Krav 9.1 - Overvåking, måling, analyse og evaluering",
      "ISO 14001 (Miljø): Krav 9.1 - Miljøovervåking",
      "ISO 9001 (Kvalitet): Krav 9.1 - Overvåking av kvalitetsprosesser",
    ],
    tips: [
      "Gjennomfør inspeksjoner regelmessig (ukentlig, månedlig eller kvartalsvis)",
      "Variabler frekvens basert på risiko: høyrisiko-områder oftere",
      "Bruk mobil-funksjonen for å gjennomføre vernerunder ute på området",
      "Følg opp funn systematisk – lukk utbedringer med notat, og avvik når tiltak er gjennomført",
      "Gjennomgå inspeksjonsresultater i ledermøter og HMS-utvalg",
    ],
  },

  incidents: {
    title: "Hendelser og avvik",
    description: "Registrer og følg opp uønskede hendelser",
    sections: [
      {
        heading: "Hva er en hendelse?",
        emoji: "🚨",
        content:
          "En hendelse er en uønsket eller uventet hendelse som har, eller kunne ha ført til skade på personer, miljø, materiell eller omdømme. Dette inkluderer ulykker, nestenulykker, miljøhendelser og avvik fra prosedyrer.",
      },
      {
        heading: "Skal avvik lukkes?",
        emoji: "2️⃣",
        content:
          "Ja – avvik skal lukkes. Et avvik skal: 1) Registreres. 2) Vurderes. 3) Årsaksanalyseres (ved behov). 4) Få korrigerende tiltak. 5) Tiltak gjennomføres. 6) Effekt verifiseres. 7) Avviket lukkes. Dette er eksplisitt krav i ISO 9001 kap. 10.2 og ISO 45001 kap. 10.2. Hvis avvik ikke lukkes, vil en revisor stille spørsmålet: Hvordan vet dere at problemet faktisk er løst? Et åpent avvik betyr at systemet ikke fungerer.",
        items: [
          {
            title: "For revisjonssterkt system i HMS Nova",
            description:
              "Status: Åpen → Under behandling → Tiltak iverksatt → Lukket. Sjekk: Årsak vurdert? Tiltak opprettet? Effekt verifisert? Lukk med dato og hvem godkjente. Dette er det Arbeidstilsynet og ISO-revisor ser etter.",
          },
        ],
      },
      {
        heading: "Hvorfor registrere hendelser?",
        emoji: "📋",
        items: [
          {
            title: "Lovkrav",
            description:
              "Arbeidsmiljøloven § 5-1 krever at arbeidsgiver undersøker ulykker og nestenulykker.",
          },
          {
            title: "Lære av feil",
            description:
              "Identifiser grunnårsaker og sett inn tiltak for å unngå gjentakelse.",
          },
          {
            title: "Trendanalyse",
            description:
              "Se mønstre og prioriter innsats på områder med høy risiko.",
          },
          {
            title: "Forbedring",
            description:
              "Hendelsesrapportering er grunnlaget for kontinuerlig forbedring.",
          },
        ],
      },
      {
        heading: "Slik håndterer du avvik (ISO 10.2)",
        emoji: "🔧",
        items: [
          {
            title: "1. Registrer raskt",
            description:
              "Meld hendelsen så snart som mulig. Jo raskere, jo bedre kvalitet på informasjonen.",
          },
          {
            title: "2. Undersøk og årsaksanalyser",
            description:
              "Gjennomfør granskning for å finne grunnårsaker, ikke bare symptomer. Bruk f.eks. 5 Why eller Fishbone.",
          },
          {
            title: "3. Iverksett tiltak",
            description:
              "Registrer konkrete tiltak med ansvarlig person og frist. Følg opp til alle tiltak er fullført.",
          },
          {
            title: "4. Lukk avviket",
            description:
              "Når tiltak er gjennomført og effekt er verifisert: Lukk avviket. Dokumenter effektivitetsvurdering og hvem som godkjente lukking.",
          },
        ],
      },
      {
        heading: "Hva skal lukkes – og hva skal ikke?",
        emoji: "3️⃣",
        items: [
          {
            title: "Tiltak i risikovurdering",
            description: "✅ Ja – når gjennomført og kontrollert.",
          },
          {
            title: "Avvik",
            description: "✅ Ja – etter korrigerende tiltak og verifisering.",
          },
          {
            title: "Risikovurdering",
            description: "❌ Nei – den revideres, ikke lukkes.",
          },
          {
            title: "Systemdokumenter",
            description: "❌ Nei – de versjonstyres.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 45001 (HMS): Krav 10.2 - Hendelser, avvik og korrigerende tiltak",
      "ISO 14001 (Miljø): Krav 10.2 - Miljøhendelser og korrigerende tiltak",
      "ISO 9001 (Kvalitet): Krav 10.2 - Avvik og korrigerende tiltak",
      "ISO 27001 (IT-sikkerhet): Krav 16 - Håndtering av informasjonssikkerhetshendelser",
    ],
    tips: [
      "Skap en kultur hvor det er trygt å melde hendelser",
      "Fokuser på systemfeil, ikke personlig skyld",
      "Lukk avvik når tiltak er gjennomført og effekt er verifisert",
      "Et åpent avvik = systemet fungerer ikke – revisor vil stille spørsmål",
      "ISO PDCA: Hvis du ikke lukker avvik og tiltak, stopper syklusen.",
    ],
  },

  moc: {
    title: "Endringsledelse (MoC)",
    description: "Styr planlagte og utilsiktede endringer som påvirker HMS",
    sections: [
      {
        heading: "Hva er endringsledelse?",
        emoji: "🔀",
        content:
          "Management of Change (MoC) er arbeidsflyten for å foreslå, konsekvensvurdere, godkjenne, iverksette og verifisere endringer. ISO 45001 krav 8.1.3 krever dette for midlertidige og permanente endringer som påvirker HMS. ISO 14001:2026 krav 6.3 krever at konsekvenser for ytre miljø vurderes før endringen godkjennes. Internkontrollforskriften § 5 nr. 2 og nr. 6 krever informasjon til ansatte og risikovurdering ved endrede forhold.",
      },
      {
        heading: "Når må du bruke MoC?",
        emoji: "⚖️",
        items: [
          {
            title: "Før iverksetting",
            description:
              "Planlagte endringer skal godkjennes før de settes i verk. Vesentlige og alvorlige endringer krever koblet risikovurdering og medvirkning fra verneombud (AML § 4-2).",
          },
          {
            title: "Utilsiktede endringer",
            description:
              "Hopper over forhåndsgodkjenning, men krever konsekvensvurdering og tiltak etterpå.",
          },
          {
            title: "Lukking",
            description:
              "Saken kan ikke lukkes før berørte er informert og endringen er verifisert.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 45001 (HMS): Krav 8.1.3 – Styring av endringer",
      "ISO 14001:2026 (Miljø): Krav 6.3 – Planlegging av endringer",
      "ISO 9001 (Kvalitet): Krav 6.3 og 8.5.6 – Planlegging og styring av endringer",
      "IK-HMS § 5 nr. 2 og nr. 6",
      "AML § 4-2 – Medvirkning ved endringer",
    ],
    tips: [
      "Slå på modulen i innstillinger – den er auto-på for høyrisikobransjer",
      "Knytt MoC-saken til risiko, SJA, avvik, miljøaspekt og tiltak",
      "Personkonflikter og varsling går i varslingsmodulen, ikke her",
    ],
  },

  actions: {
    title: "Tiltak og oppgaver",
    description: "Håndter korrigerende og forebyggende tiltak",
    sections: [
      {
        heading: "Hva er tiltak?",
        emoji: "✅",
        content:
          "Tiltak er konkrete handlinger for å løse avvik, redusere risikoer eller forbedre prosesser. De kan være korrigerende (rette opp feil) eller forebyggende (hindre at noe skjer).",
      },
      {
        heading: "Skal tiltak lukkes?",
        emoji: "1️⃣",
        content:
          "Ja. Tiltak skal lukkes når de er gjennomført og verifisert. ISO 45001 kap. 6.1 og 8.1, ISO 9001 kap. 6.1. Hvis tiltak ikke lukkes, kan du ikke dokumentere at risikoen er redusert eller at avviket er løst. I HMS Nova: marker tiltak som fullført, dokumenter effekt, og lukk – da støtter du PDCA-syklusen (Plan–Do–Check–Act) som ISO bygger på.",
        items: [
          {
            title: "Hva skal lukkes – og hva skal ikke?",
            description:
              "Tiltak: ✅ Ja. Avvik: ✅ Ja. Risikovurdering: ❌ Nei (revideres). Systemdokumenter: ❌ Nei (versjonstyres).",
          },
        ],
      },
      {
        heading: "Hvorfor systematisere tiltak?",
        emoji: "🎯",
        items: [
          {
            title: "Sikre gjennomføring",
            description:
              "Med tydelig ansvarlig og frist øker sannsynligheten for at tiltak blir gjennomført.",
          },
          {
            title: "Sporbarhet",
            description:
              "Du kan bevise at tiltak er iverksatt, evaluert og lukket.",
          },
          {
            title: "ISO-krav",
            description:
              "Alle ISO-standarder krever systematisk håndtering av korrigerende tiltak.",
          },
          {
            title: "Kontinuerlig forbedring",
            description:
              "Strukturert tiltakshåndtering driver organisasjonen fremover.",
          },
        ],
      },
      {
        heading: "Slik jobber du med tiltak",
        emoji: "📊",
        items: [
          {
            title: "1. Definer tydelig",
            description:
              "Beskriv hva som skal gjøres, hvorfor og hvilket resultat du forventer.",
          },
          {
            title: "2. Sett ansvarlig og frist",
            description:
              "Én person skal være ansvarlig. Sett realistisk tidsfrist.",
          },
          {
            title: "3. Prioriter",
            description:
              "Merk høyprioriterte tiltak og fokuser på dem først.",
          },
          {
            title: "4. Lukk når fullført",
            description:
              "Når tiltaket er gjennomført: fungerte det? Er problemet løst? Marker som fullført og dokumenter effekt. Lukk tiltaket.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 10.2 - Avvik og korrigerende tiltak",
      "ISO 14001 (Miljø): Krav 10.2 - Miljøavvik og korrigerende tiltak",
      "ISO 45001 (HMS): Krav 10.2 - Hendelser og korrigerende tiltak",
      "ISO 27001 (IT-sikkerhet): Krav A.16.1.6 - Læring av sikkerhetshendelser",
    ],
    tips: [
      "Koble tiltak til risikoer, hendelser eller avvik for full sporbarhet",
      "Bruk SMART-mål: Spesifikk, Målbar, Akseptert, Realistisk, Tidsbestemt",
      "Sett opp påminnelser slik at ansvarlige ikke glemmer fristen",
      "Gjennomgå åpne tiltak i ledermøter og HMS-møter",
      "Lukk tiltak når de er gjennomført og dokumenter resultatet",
    ],
  },

  training: {
    title: "Opplæring",
    description: "Sikre kompetanse og kvalifikasjoner i organisasjonen",
    sections: [
      {
        heading: "Hva er opplæring?",
        emoji: "🎓",
        content:
          "Opplæring omfatter all kompetansebygging som sikrer at medarbeidere har nødvendig kunnskap, ferdigheter og holdninger for å utføre arbeidet trygt, effektivt og i samsvar med krav.",
      },
      {
        heading: "Hvorfor er opplæring viktig?",
        emoji: "📚",
        items: [
          {
            title: "Lovpålagt",
            description:
              "Arbeidsmiljøloven § 4-2 krever at arbeidsgiver gir nødvendig opplæring.",
          },
          {
            title: "Forebygg ulykker",
            description:
              "Manglende kompetanse er en vanlig årsak til arbeidsulykker.",
          },
          {
            title: "ISO-krav",
            description:
              "ISO 9001, 14001, 45001 og 27001 krever dokumentert kompetanse og opplæring.",
          },
          {
            title: "Bedre resultater",
            description:
              "Kompetente medarbeidere leverer høyere kvalitet og er mer effektive.",
          },
        ],
      },
      {
        heading: "Hvordan bruke opplæringsmodulen",
        emoji: "🔧",
        items: [
          {
            title: "1. Lag opplæringsmatrise",
            description:
              "Kartlegg hvilke kurs og kompetanser hver stilling eller person trenger.",
          },
          {
            title: "2. Registrer kurs",
            description:
              "Legg inn gjennomførte kurs med dato, varighet og eventuelt sertifikat.",
          },
          {
            title: "3. Sett påminnelser",
            description:
              "Mange kurs har utløpsdato (førstehjelp, varme arbeider, truck). Sett opp automatiske påminnelser.",
          },
          {
            title: "4. Gjennomgå kompetanse",
            description:
              "Se oversikt over hvem som mangler hvilke kurs og planlegg opplæring.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 7.2 - Kompetanse",
      "ISO 14001 (Miljø): Krav 7.2 - Miljøkompetanse",
      "ISO 45001 (HMS): Krav 7.2 - HMS-kompetanse",
      "ISO 27001 (IT-sikkerhet): Krav 7.2 - Sikkerhetskompetanse og bevissthet",
    ],
    tips: [
      "Start med å identifisere kritisk kompetanse for sikkerhet og kvalitet",
      "Bruk både eksterne kurs og intern opplæring (on-the-job)",
      "Dokumenter all opplæring: hvem, hva, når, varighet",
      "Evaluer om opplæringen fungerer – test forståelse og se på resultater",
      "Gjennomfør introduksjonsprogram for nye ansatte",
      "Opprett kompetanseprofiler for å definere krav per rolle/stilling",
      "Bruk gap-analysen til å identifisere og prioritere opplæringsbehov",
    ],
  },

  competenceProfiles: {
    title: "Kompetanseprofiler og gap-analyse",
    description: "Definer kompetansekrav per rolle og mål oppfyllelsesgrad",
    sections: [
      {
        heading: "Kompetanseprofiler",
        emoji: "📋",
        content:
          "En kompetanseprofil definerer hvilke kurs og sertifikater en rolle krever. Profiler kan tilordnes ansatte for å beregne gap-analyse.",
      },
      {
        heading: "Lovkrav",
        emoji: "⚖️",
        items: [
          { title: "AML § 3-2", description: "Arbeidsgiver skal sikre nødvendig opplæring for alle ansatte." },
          { title: "AML § 3-5", description: "Arbeidsgiver (daglig leder) skal ha HMS-opplæring." },
          { title: "IK-HMS § 5 nr. 2", description: "Arbeidstakere skal ha tilstrekkelig kunnskap og ferdigheter." },
          { title: "IK-HMS § 5 nr. 5", description: "Dokumentert oversikt over kompetansekrav." },
        ],
      },
      {
        heading: "Gap-analyse",
        emoji: "📊",
        items: [
          { title: "Prosentvis oppfyllelse", description: "Se hvor stor andel av kravene hver ansatt oppfyller." },
          { title: "Lovpålagte mangler", description: "Kritiske mangler med lovhenvisning flagges automatisk." },
          { title: "Avdelingsoversikt", description: "Se aggregert gap per avdeling for å prioritere opplæring." },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 7.2 - Kompetanse",
      "ISO 45001 (HMS): Krav 7.2 - HMS-kompetanse",
    ],
    tips: [
      "Start med standardprofiler og tilpass til virksomheten",
      "Prioriter lovpålagte kurs (rød markering i gap-analysen)",
      "Tilordne profiler til alle ansatte for fullstendig oversikt",
    ],
  },

  hmsHandbok: {
    title: "Kvalitet, HMS og personal",
    description: "Ett versjonskontrollert styringssystem med tre deler",
    sections: [
      {
        heading: "Hva er styringssystemet?",
        emoji: "📖",
        content:
          "Håndboken samler kvalitet (ISO 9001), HMS (IK-HMS § 5) og personal (arbeidsavtale, arbeidstid, ferie, sykefravær, permisjon, personvern og opphør) i ett dokument. Ansatte leser og signerer per versjon. Avvik, dokumentstyring, rutiner, internrevisjon og ledelsens gjennomgang gjelder både kvalitet og HMS.",
      },
      {
        heading: "De tre delene",
        emoji: "👤",
        items: [
          { title: "Kvalitet", description: "Kvalitetspolicy og mål, kundeklager og leverandører (ISO 9001:2015 pkt. 5.2, 6.2, 8.2, 8.4 og 9.1.2)." },
          { title: "HMS", description: "Internkontroll etter IK-HMS § 5, inkludert ytre miljø og beredskap." },
          { title: "Personal", description: "AML § 14-5 og § 14-6, arbeidstid, ferieloven, sykefravær og GDPR art. 13." },
        ],
      },
      {
        heading: "Slik bruker du den",
        emoji: "🔧",
        items: [
          { title: "1. Tilpass teksten", description: "Rediger utkastet og sett inn bedriftens egne regler og mål." },
          { title: "2. Godkjenn versjonen", description: "Ny versjon krever godkjenning før den er gjeldende." },
          { title: "3. Be ansatte signere", description: "Ansatte signerer i ansattportalen per versjon." },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001: kvalitetsstyring",
      "ISO 45001: dokumentert HMS-styring",
      "IK-HMS § 5: internkontroll og kjente rutiner",
    ],
    tips: [
      "Bruk filteret Alle / Kvalitet / HMS / Personal",
      "Felles kapitler vises i både Kvalitet og HMS",
      "Be alle ansatte signere etter hver publisert versjon",
    ],
  },

  audits: {
    title: "Revisjoner",
    description: "Gjennomfør internrevisjoner av styringssystemet",
    sections: [
      {
        heading: "Hva er en revisjon?",
        emoji: "🔍",
        content:
          "En revisjon er en systematisk og uavhengig undersøkelse for å vurdere om aktiviteter, prosesser og resultater er i samsvar med krav og standarder. Internrevisjoner gjennomføres av egen organisasjon.",
      },
      {
        heading: "Hvorfor gjennomføre revisjoner?",
        emoji: "✅",
        items: [
          {
            title: "ISO-krav",
            description:
              "Alle ISO-standarder krever årlige internrevisjoner av hele styringssystemet.",
          },
          {
            title: "Verifiser etterlevelse",
            description:
              "Sikrer at dere faktisk følger egne prosedyrer og oppfyller lovkrav.",
          },
          {
            title: "Identifiser forbedringsområder",
            description:
              "Avdekker svakheter, ineffektivitet og muligheter for forbedring.",
          },
          {
            title: "Forbered eksternrevisjon",
            description:
              "Internrevisjoner avdekker avvik før sertifiseringsrevisjoner.",
          },
        ],
      },
      {
        heading: "Slik gjennomfører du revisjoner",
        emoji: "📋",
        items: [
          {
            title: "1. Planlegg revisjonen",
            description:
              "Lag årlig revisjonsplan. Dekk hele styringssystemet over en periode.",
          },
          {
            title: "2. Forbered revisor",
            description:
              "Gjennomgå relevante dokumenter, tidligere avvik og endringer siden sist.",
          },
          {
            title: "3. Gjennomfør revisjon",
            description:
              "Intervju personell, gjennomgå dokumenter, observer praksis. Dokumenter funn.",
          },
          {
            title: "4. Rapporter og følg opp",
            description:
              "Lag revisjonsrapport, registrer avvik og tiltak. Følg opp til lukket.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 9.2 - Internrevisjon",
      "ISO 14001 (Miljø): Krav 9.2 - Internrevisjon av miljøstyringssystemet",
      "ISO 45001 (HMS): Krav 9.2 - Internrevisjon av HMS-systemet",
      "ISO 27001 (IT-sikkerhet): Krav 9.2 - Internrevisjon av ISMS",
      "ISO 19011: Retningslinjer for revisjon av styringssystemer",
    ],
    tips: [
      "Bruk revisorer som ikke har ansvar for det området som revideres",
      "Tren dine interne revisorer i revisjonsteknikk",
      "Fokuser på både etterlevelse og effektivitet av prosesser",
      "Involver de ansatte – dette er en læringsmulighet, ikke straff",
      "Gjennomgå revisjonsfunn i ledelsens gjennomgåelse",
    ],
  },

  goals: {
    title: "Mål og målstyring",
    description: "Sett og følg opp organisasjonens HMS-, kvalitets- og miljømål",
    sections: [
      {
        heading: "Hva er mål?",
        emoji: "🎯",
        content:
          "Mål er konkrete, målbare resultater organisasjonen ønsker å oppnå innen HMS, kvalitet, miljø eller forretningsområder. Gode mål gir retning og gjør det mulig å måle fremgang.",
      },
      {
        heading: "Hvorfor sette mål?",
        emoji: "📈",
        items: [
          {
            title: "ISO-krav",
            description:
              "ISO 9001, 14001, 45001 og 27001 krever at organisasjonen setter målbare mål.",
          },
          {
            title: "Gi retning",
            description:
              "Tydelige mål gir hele organisasjonen felles retning og prioriteringer.",
          },
          {
            title: "Måle fremgang",
            description:
              "Uten mål vet du ikke om du lykkes eller om tiltakene fungerer.",
          },
          {
            title: "Engasjere ansatte",
            description:
              "Involvering i målsetting øker motivasjon og eierskap.",
          },
        ],
      },
      {
        heading: "Slik jobber du med mål",
        emoji: "🔧",
        items: [
          {
            title: "1. Bruk SMART-kriterier",
            description:
              "Spesifikk, Målbar, Akseptert, Realistisk, Tidsbestemt. Eks: 'Redusere H-verdi til under 3,0 innen 31.12.2026'.",
          },
          {
            title: "2. Koble til risikoer og tiltak",
            description:
              "Mål skal adressere identifiserte risikoer og støttes av konkrete tiltak.",
          },
          {
            title: "3. Følg opp regelmessig",
            description:
              "Mål må måles og rapporteres kvartalsvis eller oftere. Juster kursen ved behov.",
          },
          {
            title: "4. Gjennomgå i ledelsen",
            description:
              "Måloppnåelse skal være fast punkt i ledelsens gjennomgåelse.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 6.2 - Kvalitetsmål",
      "ISO 14001 (Miljø): Krav 6.2 - Miljømål",
      "ISO 45001 (HMS): Krav 6.2 - HMS-mål",
      "ISO 27001 (IT-sikkerhet): Krav 6.2 - Informasjonssikkerhetsmål",
    ],
    tips: [
      "Sett få, men viktige mål – bedre med 5 gode enn 20 uklare",
      "Involver både ledelse og ansatte i målsettingsprosessen",
      "Koble mål til organisasjonens strategi og verdier",
      "Bruk nøkkeltall (KPI) for å måle fremgang",
      "Feire når mål nås – dette motiverer videre innsats",
    ],
  },

  meetings: {
    title: "Møter",
    description: "Dokumenter HMS-møter, verneombudsmøter og ledelsens gjennomgåelse",
    sections: [
      {
        heading: "Hva er møteoppfølging?",
        emoji: "🗓️",
        content:
          "Møter er viktige arenaer for dialog om HMS, kvalitet og miljø. Strukturert møteoppfølging sikrer at avgjørelser blir dokumentert og fulgt opp.",
      },
      {
        heading: "Hvorfor dokumentere møter?",
        emoji: "📝",
        items: [
          {
            title: "Lovkrav",
            description:
              "Arbeidsmiljøloven § 7-2 krever skriftlig referat fra AMU-møter og verneombudsmøter.",
          },
          {
            title: "Beslutningssporbarhet",
            description:
              "Dokumenterer hvilke beslutninger som er tatt, av hvem og hvorfor.",
          },
          {
            title: "Oppfølging",
            description:
              "Møtereferat sikrer at tiltak og oppgaver følges opp til neste møte.",
          },
          {
            title: "ISO-krav",
            description:
              "Ledelsens gjennomgåelse (management review) skal dokumenteres grundig.",
          },
        ],
      },
      {
        heading: "Hvordan bruke møtemodulen",
        emoji: "✅",
        items: [
          {
            title: "1. Opprett møte",
            description:
              "Registrer møtetype, deltakere, dato og agenda på forhånd.",
          },
          {
            title: "2. Dokumenter underveis",
            description:
              "Skriv inn saker, beslutninger og tiltak direkte i systemet under møtet.",
          },
          {
            title: "3. Registrer referat og oppmøte",
            description:
              "Merk møtet som gjennomført, registrer hvem som deltok, og skriv eller last opp referat (AML § 7-2).",
          },
          {
            title: "4. Følg opp tiltak",
            description:
              "Tiltak fra møter kobles til tiltaksmodulen og følges opp der.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 9.3 - Ledelsens gjennomgåelse",
      "ISO 14001 (Miljø): Krav 9.3 - Ledelsens gjennomgåelse av miljøsystemet",
      "ISO 45001 (HMS): Krav 9.3 - Ledelsens gjennomgåelse av HMS-systemet",
      "ISO 27001 (IT-sikkerhet): Krav 9.3 - Ledelsens gjennomgåelse av ISMS",
    ],
    tips: [
      "Avhold regelmessige HMS-møter (månedlig eller kvartalsvis)",
      "Ledelsens gjennomgåelse skal holdes minimum årlig",
      "Involver verneombud i alle HMS-relaterte møter",
      "Gjennomgå status på mål, risikoer, hendelser og tiltak i hvert møte",
      "Distribuer referat raskt til alle deltakere",
    ],
  },

  "management-reviews": {
    title: "Ledelsens gjennomgåelse",
    description: "Gjennomfør systematisk evaluering av styringssystemet",
    sections: [
      {
        heading: "Hva er ledelsens gjennomgåelse?",
        emoji: "👔",
        content:
          "Ledelsens gjennomgåelse (Management Review) er et formelt møte der toppledelsen gjennomgår styringssystemets ytelse, effektivitet og resultater. Dette er ledelsens viktigste verktøy for å sikre at systemet fungerer og forbedres.",
      },
      {
        heading: "Hvorfor er det viktig?",
        emoji: "🎯",
        items: [
          {
            title: "ISO-krav",
            description:
              "Alle ISO-standarder krever at toppledelsen gjennomgår systemet minimum årlig.",
          },
          {
            title: "Lederansvar",
            description:
              "Viser at ledelsen tar ansvar for HMS, kvalitet og miljø.",
          },
          {
            title: "Strategisk styringsverktøy",
            description:
              "Gir ledelsen oversikt og grunnlag for strategiske beslutninger.",
          },
          {
            title: "Kontinuerlig forbedring",
            description:
              "Identifiserer forbedringsområder og setter retning for fremtiden.",
          },
        ],
      },
      {
        heading: "Hva skal gjennomgås?",
        emoji: "📊",
        items: [
          {
            title: "1. Input fra forrige gjennomgåelse",
            description:
              "Oppfølging av tiltak og beslutninger fra forrige ledelsens gjennomgåelse.",
          },
          {
            title: "2. Måloppnåelse og KPIer",
            description:
              "Status på HMS-, kvalitets- og miljømål. Nøkkeltall og trender.",
          },
          {
            title: "3. Revisjoner og avvik",
            description:
              "Resultater fra interne og eksterne revisjoner, samt status på korrigerende tiltak.",
          },
          {
            title: "4. Endringer og risiko",
            description:
              "Relevante endringer i organisasjon, lover, marked. Oppdatert risikovurdering.",
          },
          {
            title: "5. Ressurser og kompetanse",
            description:
              "Vurdering av om systemet har tilstrekkelige ressurser for å fungere.",
          },
          {
            title: "6. Miljøprestasjon",
            description:
              "ISO 14001:2026 9.3 krever gjennomgang av miljøaspekter, målinger og mål. Bruk «Last inn miljødata» for å fylle feltet.",
          },
          {
            title: "7. Muligheter for forbedring",
            description:
              "Identifisere områder for forbedring og beslutte nye tiltak.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 9.3 - Ledelsens gjennomgåelse",
      "ISO 14001:2026 (Miljø): Krav 9.3 - Ledelsens gjennomgåelse av miljøprestasjon",
      "ISO 45001 (HMS): Krav 9.3 - Ledelsens gjennomgåelse",
      "ISO 27001 (IT-sikkerhet): Krav 9.3 - Ledelsens gjennomgåelse",
    ],
    tips: [
      "Gjennomfør minimum én gang i året, gjerne to ganger",
      "Forbered grundig – systemet kan autofylle mye data",
      "Involver toppledelsen – dette skal ikke delegeres",
      "Fokuser på både resultater og systemets egnethet",
      "Dokumenter beslutninger og tiltak tydelig",
      "Følg opp tiltak fra møtet systematisk",
    ],
  },

  chemicals: {
    title: "Kjemikaliestyring",
    description: "Administrer kjemikalier og sikkerhetsdatablad",
    sections: [
      {
        heading: "Hva er kjemikaliestyring?",
        emoji: "⚗️",
        content:
          "Kjemikaliestyring handler om å ha oversikt over alle kjemikalier i virksomheten, vurdere risiko ved bruk, og sikre trygg håndtering gjennom rutiner, verneutstyr og opplæring.",
      },
      {
        heading: "Hvorfor er det viktig?",
        emoji: "⚠️",
        items: [
          {
            title: "Lovpålagt",
            description:
              "Kjemikalieforskriften krever kartlegging, risikovurdering og sikkerhetsdatablad.",
          },
          {
            title: "Helsefarer",
            description:
              "Mange kjemikalier kan forårsake akutt eller kronisk helseskade.",
          },
          {
            title: "Miljøkonsekvenser",
            description:
              "Utslipp av farlige kjemikalier kan skade miljøet betydelig.",
          },
          {
            title: "ISO-krav",
            description:
              "ISO 14001 (miljø) og ISO 45001 (HMS) krever styring av farlige stoffer.",
          },
        ],
      },
      {
        heading: "Slik bruker du kjemikaliemodulen",
        emoji: "📋",
        items: [
          {
            title: "1. Registrer alle kjemikalier",
            description:
              "Legg inn produktnavn, leverandør og last opp sikkerhetsdatablad (SDS).",
          },
          {
            title: "2. Risikovurder bruken",
            description:
              "Vurder eksponering, faregrad og tiltak. HMS Nova hjelper deg med struktur.",
          },
          {
            title: "3. Definer verneutstyr og rutiner",
            description:
              "Dokumenter hvilke verneutstyr og sikkerhetstiltak som kreves.",
          },
          {
            title: "4. Opplær personell",
            description:
              "Alle som bruker kjemikalier må ha opplæring. Koble til opplæringsmodulen.",
          },
          {
            title: "5. Hold oppdatert",
            description:
              "Sikkerhetsdatablad skal oppdateres når leverandør sender nye versjoner.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 45001 (HMS): Krav 8.1.2 – Hierarki av tiltak og kjemikalier",
      "ISO 14001 (Miljø): Krav 8.1 - Miljøaspekter knyttet til kjemikalier",
    ],
    tips: [
      "Lagre sikkerhetsdatablad digitalt og gjør dem tilgjengelige for ansatte",
      "Merk kjemikalier tydelig med farepiktogrammer",
      "Erstatt farlige kjemikalier med mindre farlige alternativer når mulig",
      "Gjennomgå kjemikalieoversikten årlig",
      "Koble kjemikalier til risikovurderinger og inspeksjoner",
    ],
  },

  environment: {
    title: "Miljøstyring",
    description: "Kartlegg og håndter miljøaspekter og miljøpåvirkning",
    sections: [
      {
        heading: "Hva er miljøstyring?",
        emoji: "🌍",
        content:
          "Miljøstyring handler om å identifisere og håndtere organisasjonens påvirkning på miljøet. Dette inkluderer energiforbruk, utslipp, avfall, kjemikaliebruk og andre miljøaspekter.",
      },
      {
        heading: "Hvorfor jobbe med miljøstyring?",
        emoji: "♻️",
        items: [
          {
            title: "Lovkrav",
            description:
              "Forurensningsloven og ulike forskrifter stiller krav til miljøhåndtering.",
          },
          {
            title: "ISO 14001",
            description:
              "Miljøsertifisering krever systematisk kartlegging og forbedring av miljøprestasjon.",
          },
          {
            title: "Samfunnsansvar",
            description:
              "Bidra til bærekraftig utvikling og redusert miljøbelastning.",
          },
          {
            title: "Økonomi",
            description:
              "Redusert energiforbruk og avfall gir ofte kostnadsbesparelser.",
          },
        ],
      },
      {
        heading: "Slik bruker du miljømodulen",
        emoji: "📊",
        items: [
          {
            title: "1. Identifiser miljøaspekter",
            description:
              "Kartlegg aktiviteter som påvirker miljøet i hele livsløpet (design, innkjøp, drift, bruk og avhending). Merk om aspektet berører klima, naturmangfold, ressurser eller forurensning (ISO 14001:2026 6.1.2 og 4.1).",
          },
          {
            title: "2. Vurder betydning",
            description:
              "Prioriter de miljøaspektene som har størst påvirkning eller er regulert av lov.",
          },
          {
            title: "3. Sett miljømål",
            description:
              "Definer konkrete mål for reduksjon av miljøbelastning, f.eks. 'Redusere energiforbruk med 15% innen 2027'.",
          },
          {
            title: "4. Overvåk og rapporter",
            description:
              "Mål forbruk og utslipp regelmessig. Rapporter fremgang mot mål.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 14001:2026: Miljøstyringssystemer – krav og veiledning (6.1.2, 4.1, 6.3, 9.3)",
      "ISO 14004: Retningslinjer for implementering av miljøstyringssystem",
      "ISO 50001: Energistyringssystemer (frivillig)",
    ],
    tips: [
      "Start med å kartlegge de mest åpenbare miljøaspektene: avfall, energi, transport",
      "Involver ansatte – de har ofte gode ideer til miljøforbedringer",
      "Kombiner miljø- og HMS-vurderinger for kjemikalier",
      "Sett opp målere for å følge forbruk og utslipp over tid",
      "Gjennomgå miljøaspekter årlig eller ved endringer",
    ],
  },

  wellbeing: {
    title: "Psykososialt arbeidsmiljø",
    description: "Kartlegg og forbedre det psykososiale arbeidsmiljøet",
    sections: [
      {
        heading: "Hva er psykososialt arbeidsmiljø?",
        emoji: "💚",
        content:
          "Psykososialt arbeidsmiljø omfatter faktorer som arbeidsmengde, kontroll, støtte, rolleavklaring, konflikter og trivsel. Det handler om hvordan organisering og ledelse påvirker ansattes psykiske helse og velvære.",
      },
      {
        heading: "Hvorfor er det viktig?",
        emoji: "🧠",
        items: [
          {
            title: "Lovpålagt",
            description:
              "Arbeidsmiljøloven § 4-3 pålegger arbeidsgiver å forebygge psykiske og fysiske helseskader.",
          },
          {
            title: "Høyt sykefravær",
            description:
              "Psykiske plager er en av de vanligste årsakene til langvarig sykefravær.",
          },
          {
            title: "ISO 45003",
            description:
              "Ny standard for psykososial risikohåndtering gir retningslinjer for systematisk arbeid.",
          },
          {
            title: "Bedre resultater",
            description:
              "Godt psykososialt arbeidsmiljø øker engasjement, produktivitet og trivsel.",
          },
        ],
      },
      {
        heading: "Slik jobber du med psykososialt arbeidsmiljø",
        emoji: "🔧",
        items: [
          {
            title: "1. Kartlegg med spørreundersøkelser",
            description:
              "Gjennomfør strukturerte undersøkelser om arbeidsmengde, kontroll, støtte, mobbing, trakassering.",
          },
          {
            title: "2. Identifiser risikofaktorer",
            description:
              "Analyser svarene og identifiser områder med høy belastning eller risiko.",
          },
          {
            title: "3. Involver ansatte i tiltak",
            description:
              "Diskuter resultatene åpent og la ansatte være med på å finne løsninger.",
          },
          {
            title: "4. Følg opp systematisk",
            description:
              "Sett inn tiltak, evaluer effekt og gjenta undersøkelsen jevnlig (årlig eller annethvert år).",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 45003: Psykososial risikohåndtering i arbeidsmiljøet",
      "ISO 45001 (HMS): Omfatter også psykososiale faktorer",
      "ISO 10002: Håndtering av klager (også fra ansatte)",
    ],
    tips: [
      "Bruk validerte spørreundersøkelser som QPSNordic eller lignende",
      "Gjennomfør undersøkelsen anonymt for å få ærlige svar",
      "Kommuniser resultatene åpent til alle ansatte",
      "Kombiner kvantitative data (spørreundersøkelser) med kvalitative (samtaler, vernerunder)",
      "Gjennomfør undersøkelsen årlig for å følge trender",
    ],
  },

  bcm: {
    title: "Beredskap",
    description: "Evakuering, hendelser, krisekommunikasjon og kontinuitetsplaner",
    sections: [
      {
        heading: "Hva er beredskap?",
        emoji: "🛡️",
        content:
          "Beredskap dekker både akutt håndtering (brann, evakuering, personskade) og kontinuitet (BCM). Arbeidsgiver skal sørge for opplæring og varsling (AML § 3-2), internkontroll av beredskap (IK-HMS § 5) og brannvern (forskrift om brannforebygging). ISO 22301 dekker i tillegg evnen til å fortsette kritiske tjenester etter krise.",
      },
      {
        heading: "Hvorfor er det viktig?",
        emoji: "🚨",
        items: [
          {
            title: "Redusere konsekvenser",
            description:
              "Minimerer tap av tid, penger og omdømme ved kriser.",
          },
          {
            title: "Økt motstandsdyktighet",
            description:
              "Gjør organisasjonen robust og i stand til å håndtere det uventede.",
          },
          {
            title: "ISO 22301",
            description:
              "Internasjonal standard for kontinuitetsstyring gir strukturert rammeverk.",
          },
          {
            title: "Kundetillit",
            description:
              "Viser at dere tar ansvar og har kontroll.",
          },
        ],
      },
      {
        heading: "Hvordan bruke modulen",
        emoji: "📋",
        items: [
          {
            title: "1. Identifiser kritiske prosesser",
            description:
              "Hvilke prosesser er avgjørende for å levere tjenester? Hva skjer hvis de stopper?",
          },
          {
            title: "2. Gjennomfør BIA",
            description:
              "Business Impact Analysis: Vurder konsekvenser av driftsavbrudd og definer akseptabel nedetid (RTO).",
          },
          {
            title: "3. Lag beredskapsplaner",
            description:
              "Dokumenter hvordan dere gjenoppretter drift: backup, alternativt utstyr, kommunikasjon.",
          },
          {
            title: "4. Registrer hendelser og evakuering",
            description:
              "Bruk samme side til operative hendelser, evakueringsplan og krisekommunikasjon (AML § 3-2, IK-HMS § 5, forskrift om brannforebygging).",
          },
          {
            title: "5. Øv og test",
            description:
              "Gjennomfør regelmessige øvelser for å sikre at planene fungerer.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 22301: Business Continuity Management Systems (BCMS)",
      "ISO 27001 (IT-sikkerhet): Krav A.17 - Informasjonssikkerhet i BCM",
    ],
    tips: [
      "Start med å identifisere 3-5 kritiske prosesser",
      "Lag kontaktlister for kriseteam og nøkkelpersonell",
      "Dokumenter backup-løsninger for IT, lokaler og utstyr",
      "Gjennomfør minst én BCM-øvelse i året",
      "Oppdater beredskapsplanene ved endringer i organisasjonen",
    ],
  },

  "annual-hms-plan": {
    title: "Årlig HMS-plan",
    description: "Steg-for-steg sjekkliste som samler alle lov- og standardkrav – huk av når hvert steg er fullført",
    sections: [
      {
        heading: "Hva er årlig HMS-plan?",
        emoji: "📆",
        content:
          "Årlig HMS-plan er en sjekkliste med alle viktige HMS-krav for året. Du går steg for steg gjennom listen og huker av når hvert punkt er fullført. Når hele listen er avkrysset, har dere dokumentert at årets krav er oppfylt – uten å måtte sette dere inn i alle lover og standarder selv.",
      },
      {
        heading: "Hvilke krav dekker planen?",
        emoji: "⚖️",
        items: [
          {
            title: "Norsk lovverk",
            description:
              "Arbeidsmiljøloven, Internkontrollforskriften, Forskrift om organisering, ledelse og medvirkning, Kjemikalieforskriften og Brann-/EL-krav krever systematisk, planlagt HMS-arbeid med dokumentasjon.",
          },
          {
            title: "Ledelsens gjennomgåelse",
            description:
              "Minst årlig, med dokumentert vurdering av mål, resultater, avvik, risiko, ressurser og forbedringstiltak.",
          },
          {
            title: "Årlig risikovurdering",
            description:
              "Systematisk gjennomgang av arbeidsmiljørisiko, inkludert fysiske, kjemiske, ergonomiske og psykososiale forhold.",
          },
          {
            title: "Kontroll og revisjon",
            description:
              "Vernerunder, internrevisjoner, oppfølging av funn og tiltak, og jevnlig gjennomgang av dokumenter og stoffkartotek.",
          },
        ],
      },
      {
        heading: "Hvordan bruke sjekklisten?",
        emoji: "🔧",
        items: [
          {
            title: "1. Gå gjennom stegene i rekkefølge",
            description:
              "Les beskrivelsen og kravet for hvert steg. Fullfør arbeidet (f.eks. gjennomfør ledelsens gjennomgang, oppdater risikovurderingen) i den tilknyttede modulen.",
          },
          {
            title: "2. Huk av når steget er fullført",
            description:
              "Kryss av i sjekklisten når dere har gjennomført og dokumentert steget. Dato og bruker lagres automatisk.",
          },
          {
            title: "3. Bruk «Gå til modul»-lenkene",
            description:
              "Hvert steg har en lenke til den relevante delen av HMS Nova (dokumenter, vernerunder, revisjoner osv.) slik at du kommer raskt til riktig sted.",
          },
          {
            title: "4. Når alle steg er avkrysset",
            description:
              "Da har dere dokumentert at årets HMS-krav er oppfylt. God for både internkontroll og ev. sertifisering.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 45001 (HMS): 6.1, 6.2, 9.1, 9.2, 9.3 og 10.2 – planlagt, systematisk HMS-arbeid gjennom året",
      "ISO 9001 (Kvalitet): 6.2, 9.1, 9.2 og 9.3 – mål, overvåking, internrevisjon og ledelsens gjennomgåelse",
      "ISO 14001 (Miljø): 6.1, 6.2, 9.1, 9.2 og 9.3 – miljøaspekter, mål, overvåking og ledelsens gjennomgåelse",
      "ISO 27001 (Informasjonssikkerhet): 9.1, 9.2 og 9.3 – overvåking, internrevisjon og ledelsens gjennomgåelse",
    ],
    tips: [
      "Bruk årshjulet som fast punkt i ledermøter og HMS-utvalg.",
      "Sørg for at alle lovpålagte aktiviteter ligger inne med dato og ansvarlig.",
      "Tilpass frekvensen på aktiviteter etter virksomhetens risiko – høyrisiko oftere.",
      "Bruk rapportene fra året (hendelser, tiltak, målinger) som input til ledelsens gjennomgåelse.",
      "Evaluer den årlige planen hver vinter og juster årshjulet for neste år.",
    ],
  },

  whistleblowing: {
    title: "Varsling",
    description: "Håndter varslingssaker i henhold til arbeidsmiljøloven kapittel 2 A",
    sections: [
      {
        heading: "Hva er varsling?",
        emoji: "📢",
        content:
          "Varsling er når en arbeidstaker melder fra om kritikkverdige forhold i virksomheten, som brudd på lov, etiske regler, fare for liv og helse, eller miljøskade.",
      },
      {
        heading: "Hvorfor er det viktig?",
        emoji: "⚖️",
        items: [
          {
            title: "Lovpålagt",
            description:
              "Arbeidsmiljøloven kapittel 2 A krever varslingskanal og vern mot gjengjeldelse.",
          },
          {
            title: "Avdekke alvorlige forhold",
            description:
              "Varsling kan avsløre korrupsjon, svindel, HMS-brudd eller diskriminering.",
          },
          {
            title: "Beskytte varsleren",
            description:
              "Systemet sikrer at varsler kan melde fra trygt uten frykt for represalier.",
          },
          {
            title: "Bygge tillit",
            description:
              "Viser at organisasjonen tar ansvar og vil rette opp feil.",
          },
        ],
      },
      {
        heading: "Hvem kan se hva?",
        emoji: "🔐",
        items: [
          {
            title: "Varslingsansvarlig",
            description:
              "Eneste rolle som kan åpne saksinnhold, identitet og vedlegg, og behandle saken (AML kap. 2 A, GDPR art. 5).",
          },
          {
            title: "Administrator og HMS-ansvarlig",
            description:
              "Ingen automatisk tilgang til varslingssaker. De utnevner varslingsansvarlig, men ser ikke saksinnhold.",
          },
          {
            title: "Øvrige roller",
            description:
              "Kan sende inn varsel, men har ikke innsyn i saker.",
          },
        ],
      },
      {
        heading: "Hvordan håndtere varslingssaker",
        emoji: "🔧",
        items: [
          {
            title: "1. Sikre konfidensialitet",
            description:
              "Varslerens identitet behandles konfidensielt og gjøres bare tilgjengelig for personer som har et dokumentert behov. Absolutt anonymitet kan ikke garanteres dersom lov, domstol eller kontradiksjon krever utlevering.",
          },
          {
            title: "2. Motta og registrer",
            description:
              "Logg saken trygt. Bekreft mottak til varsler innen rimelig tid.",
          },
          {
            title: "3. Undersøk grundig",
            description:
              "Gjennomfør objektiv granskning. Høre alle berørte parter.",
          },
          {
            title: "4. Iverksett tiltak",
            description:
              "Basert på funn: Korrigerende tiltak, disiplinærtiltak, eller avklaring om intet galt skjedde.",
          },
          {
            title: "5. Tilbakemelding",
            description:
              "Informer varsler om sakens utfall i henhold til lovkrav.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 37002: Ledelsessystemer for varsling (Whistleblowing)",
      "ISO 37001: Anti-korrupsjonsstyring",
    ],
    tips: [
      "Lag tydelig varslingsrutine og kommuniser den til alle ansatte",
      "Tilby både intern kanal og ekstern tredjepart for varsling",
      "Tren ledere og HR i varslingshåndtering",
      "Beskytt varsler mot gjengjeldelse – dette er lovpålagt",
      "Dokumenter hele prosessen grundig",
    ],
  },

  complaints: {
    title: "Klagebehandling",
    description: "Håndter klager fra kunder og interessenter systematisk",
    sections: [
      {
        heading: "Hva er klagebehandling?",
        emoji: "📞",
        content:
          "Klagebehandling handler om å motta, dokumentere og følge opp tilbakemeldinger og klager fra kunder, brukere eller andre interessenter på en strukturert og rettferdig måte.",
      },
      {
        heading: "Hvorfor er det viktig?",
        emoji: "💬",
        items: [
          {
            title: "Kundetilfredshet",
            description:
              "God klagehåndtering kan snu en misfornøyd kunde til en lojal ambassadør.",
          },
          {
            title: "ISO 10002",
            description:
              "Gir retningslinjer for effektiv og transparent klagebehandling.",
          },
          {
            title: "Kontinuerlig forbedring",
            description:
              "Klager avslører svakheter i produkter, tjenester eller prosesser.",
          },
          {
            title: "Omdømme",
            description:
              "Hvordan dere håndterer klager påvirker omdømmet betydelig.",
          },
        ],
      },
      {
        heading: "Hvordan håndtere klager",
        emoji: "✅",
        items: [
          {
            title: "1. Gjør det enkelt å klage",
            description:
              "Tydelig informasjon om hvordan kunder kan klage: e-post, telefon, skjema.",
          },
          {
            title: "2. Motta og bekreft",
            description:
              "Bekreft mottak av klagen raskt og informer om videre prosess.",
          },
          {
            title: "3. Undersøk saken",
            description:
              "Gjennomgå klagen objektivt. Innhent fakta og hør berørte parter.",
          },
          {
            title: "4. Gi svar og løsning",
            description:
              "Tilby en rettferdig løsning. Forklar beslutningen tydelig.",
          },
          {
            title: "5. Lær og forbedre",
            description:
              "Analyser klager for å identifisere systemfeil og forbedringsområder.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 10002: Ledelse av kundetilfredshet – klagebehandling",
      "ISO 9001 (Kvalitet): Krav 9.1.2 - Kundetilfredshet",
    ],
    tips: [
      "Sett mål for svarfrister på klager (f.eks. 24 timer for bekreftelse)",
      "Tren ansatte i god klagehåndtering og kundeservice",
      "Analyser klagedata for å se trender og gjentakende problemer",
      "Bruk klager som input til forbedringsarbeid og produktutvikling",
      "Følg opp med kunden etter at saken er løst",
    ],
  },

  processes: {
    title: "Prosesser",
    description: "Prosessene i styringssystemet og samspillet mellom dem (ISO 9001:2015 pkt. 4.4)",
    sections: [
      {
        heading: "Hva skal ligge her?",
        emoji: "🗺️",
        content:
          "Registeret viser prosessene bedriften trenger for å styre kvalitet og HMS: formål, innganger, resultater, steg, prosesseier, kriterier, ressurser, risiko og hvilken prosess resultatet går videre til. Forslagene er utkast. De skal tilpasses før de settes aktive. En prosess som ikke gjelder, merkes utenfor omfang med begrunnelse.",
      },
    ],
    isoStandards: ["ISO 9001:2015 pkt. 4.4 – Ledelsessystem for kvalitet og dets prosesser", "ISO 9001:2015 pkt. 4.3 – Omfang"],
    tips: [
      "Sett prosesseier og dato for neste vurdering før prosessen merkes aktiv.",
      "Knytt utførelsen til rutinen som allerede beskriver arbeidet.",
      "Utforming eller installasjon merkes utenfor omfang når bedriften ikke gjør det.",
    ],
  },

  suppliers: {
    title: "Leverandører",
    description: "Godkjenning og oppfølging av leverandører (ISO 9001:2015 pkt. 8.4)",
    sections: [
      {
        heading: "Hva registreres?",
        emoji: "📦",
        content:
          "Registeret holder kriterier, type og omfang av styring, kravene som er kommunisert, og kontakt. Status og dato for re-evaluering settes av siste vurdering. Utløp for sertifikat og forsikring ligger på det enkelte dokumentet. Selvevaluering, dokumentasjon, leverandørrevisjon og erfaring fra leveranser lagres som vurderinger.",
      },
    ],
    isoStandards: ["ISO 9001:2015 pkt. 8.4 – Styring av eksternt leverte prosesser, produkter og tjenester"],
    tips: [
      "Standardskjemaet ligger under Leverandører og gjelder alle leverandører. Det må ikke redigeres før hver utsending. Svaret lagres på leverandørkortet.",
      "Godkjenning skjer i vurderingen. Da kreves kriterier, styring, kommuniserte krav, e-post og én dato for neste re-evaluering.",
    ],
  },

  feedback: {
    title: "Tilbakemeldinger",
    description: "Motta og følg opp tilbakemeldinger, forslag og innspill",
    sections: [
      {
        heading: "Hva er tilbakemeldinger?",
        emoji: "💭",
        content:
          "Tilbakemeldinger omfatter alle typer innspill fra ansatte, kunder eller andre interessenter: forbedringsforslag, ros, observasjoner eller ønsker.",
      },
      {
        heading: "Hvorfor samle tilbakemeldinger?",
        emoji: "🎯",
        items: [
          {
            title: "Engasjere ansatte",
            description:
              "Gir medarbeidere mulighet til å påvirke og bidra til forbedringer.",
          },
          {
            title: "Identifisere muligheter",
            description:
              "Gode ideer kan komme fra alle nivåer i organisasjonen.",
          },
          {
            title: "Kontinuerlig forbedring",
            description:
              "Strukturert innsamling av tilbakemeldinger driver forbedringsarbeidet.",
          },
          {
            title: "ISO-ånd",
            description:
              "Alle ISO-standarder legger vekt på forbedring basert på data og tilbakemeldinger.",
          },
        ],
      },
      {
        heading: "Hvordan bruke tilbakemeldingsmodulen",
        emoji: "📝",
        items: [
          {
            title: "1. Gjør det enkelt å gi tilbakemelding",
            description:
              "Tydelig og tilgjengelig skjema. Lave terskler for å sende inn.",
          },
          {
            title: "2. Motta og vurder",
            description:
              "Gjennomgå alle tilbakemeldinger. Prioriter de med størst potensial.",
          },
          {
            title: "3. Følg opp",
            description:
              "Gi tilbakemelding til innsender om hva som skjer med forslaget.",
          },
          {
            title: "4. Implementer gode ideer",
            description:
              "Sett inn tiltak basert på verdifulle forslag og anerkjenn bidragsyterne.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 9001 (Kvalitet): Krav 10.3 - Kontinuerlig forbedring",
      "ISO 45001 (HMS): Krav 5.4 - Konsultasjon og deltakelse av arbeidstakere",
    ],
    tips: [
      "Anerkjenn og takk for alle tilbakemeldinger",
      "Del gode eksempler på implementerte forslag",
      "Gjennomgå tilbakemeldinger i ledermøter",
      "Feire forbedringer som er basert på ansattes forslag",
      "Kombiner digitale skjemaer med fysiske forslag-bokser",
    ],
  },

  settings: {
    title: "Innstillinger",
    description: "Administrer brukerkontoer, roller, varsler og systeminnstillinger",
    sections: [
      {
        heading: "Hva er innstillinger?",
        emoji: "⚙️",
        content:
          "Her administrerer du brukere, roller, varsler, integrasjoner og generelle systeminnstillinger. Dette er kontrollpanelet for systemadministratorer.",
      },
      {
        heading: "Viktige funksjoner",
        emoji: "🔧",
        items: [
          {
            title: "Brukeradministrasjon",
            description:
              "Legg til nye brukere, definer roller (admin, leder, medarbeider) og administrer tilganger.",
          },
          {
            title: "Roller og tilganger",
            description:
              "Styr hvem som kan se, redigere og godkjenne ulike typer data basert på rolle.",
          },
          {
            title: "Varslingsoppsett",
            description:
              "Konfigurer e-postvarsler for hendelser, tiltak, frister og godkjenninger.",
          },
          {
            title: "Organisasjonsdata",
            description:
              "Oppdater virksomhetsinformasjon, logo og kontaktopplysninger.",
          },
          {
            title: "Regnskap og timer",
            description:
              "Arbeidstid (AML kap. 10), km-satser og Tripletex. Ansatte sender inn egne timer. Individuell lønn og skattekort ligger i lønnssystemet.",
          },
        ],
      },
      {
        heading: "Import av brukere",
        emoji: "📥",
        items: [
          {
            title: "1. Last ned Excel-eksempel",
            description:
              "Klikk «Last ned Excel-eksempel» for å få en ferdig mal med kolonnene email, navn og rolle.",
          },
          {
            title: "2. Fyll ut og importer",
            description:
              "Bruk Excel (.xlsx) eller CSV. Gyldige roller: ANSATT, LEDER, HMS, HMS_KOORDINATOR, VERNEOMBUD, BHT, REVISOR, ADMIN. Invitasjon med innloggingsinfo sendes på e-post med en gang.",
          },
        ],
      },
      {
        heading: "Best practices",
        emoji: "💡",
        items: [
          {
            title: "Minste tilgangs-prinsippet",
            description:
              "Gi brukere bare de tilgangene de trenger for å utføre sine oppgaver.",
          },
          {
            title: "Gjennomgå tilganger regelmessig",
            description:
              "Fjern tilgang for ansatte som har sluttet eller byttet rolle.",
          },
          {
            title: "Aktiver varsler",
            description:
              "Sørg for at relevante personer får varsler om viktige hendelser.",
          },
          {
            title: "Sikre sterke passord",
            description:
              "Krev komplekse passord og vurder multi-faktor autentisering.",
          },
        ],
      },
    ],
    isoStandards: [
      "ISO 27001 (IT-sikkerhet): Krav 9.2 - Tilgangskontroll",
      "ISO 27001: Krav 9.4 - Gjennomgang av brukertilgang",
      "GDPR: Krav om tilgangsstyring og logging",
    ],
    tips: [
      "Dokumenter hvem som har hvilke roller og hvorfor",
      "Logg alle administrative endringer for sporbarhet",
      "Test varslingsfunksjonen for å sikre at e-poster kommer fram",
      "Gjennomfør tilgangsgjennomgang minst én gang i året",
      "Tren nye administratorer i systemets funksjoner",
    ],
  },

  electrical: {
    title: "Samsvarserklæringer",
    description: "Slik samler du samsvarserklæringer fra alle fag på ett sted.",
    sections: [
      {
        heading: "Hva er en samsvarserklæring?",
        emoji: "📋",
        content:
          "En samsvarserklæring dokumenterer at fagarbeid er utført i henhold til gjeldende regelverk. Autorisert personell (elektriker, rørlegger, ventilasjonstekniker m.fl.) skal utstede denne etter installasjon, endring eller kontroll.",
      },
      {
        heading: "Kategorier",
        emoji: "🏷️",
        items: [
          {
            title: "Elektro",
            description:
              "Samsvarserklæringer etter NEK 400 / FEL – elektriske installasjoner, kontroller og verifikasjoner.",
          },
          {
            title: "Rørlegger",
            description:
              "Erklæringer for sanitær- og VVS-arbeid – rør, avløp, varmeanlegg.",
          },
          {
            title: "Ventilasjon",
            description:
              "Kontroller og erklæringer for ventilasjonsanlegg og luftkvalitet.",
          },
          {
            title: "Brann",
            description:
              "Samsvarserklæringer for brannalarmanlegg, slokkeanlegg og brannsikring.",
          },
          {
            title: "Annet",
            description:
              "Andre fagområder som krever dokumentert samsvar.",
          },
        ],
      },
      {
        heading: "Hvordan bruke modulen",
        emoji: "🔧",
        items: [
          {
            title: "Last opp erklæring",
            description:
              "Klikk «Legg til», velg kategori, fyll inn tittel, firma, dato og last opp filen.",
          },
          {
            title: "Filtrer på fag",
            description:
              "Bruk kategori-knappene for å filtrere listen etter elektro, rørlegger, ventilasjon osv.",
          },
          {
            title: "Alle ansatte ser dokumentene",
            description:
              "Erklæringer er synlige for alle med lesetilgang, inkludert ansatte.",
          },
        ],
      },
    ],
    isoStandards: [
      "FEL (Forskrift om elektriske lavspenningsanlegg) - krav om samsvarserklæring",
      "NEK 400 - Elektriske lavspenningsinstallasjoner",
      "Internkontrollforskriften - krav om dokumentasjon av teknisk sikkerhet",
      "TEK17 - Tekniske krav til byggverk (sanitær, ventilasjon, brann)",
    ],
    tips: [
      "Last opp erklæring umiddelbart etter at arbeidet er utført",
      "Velg riktig kategori slik at erklæringene er enkle å finne igjen",
      "Inkluder firma og dato for enkel sporing ved tilsyn",
      "Oppbevar alle erklæringer digitalt – DLE og kommunen kan be om innsyn",
    ],
  },

  routines: {
    title: "Rutiner og prosedyrer",
    description: "Slik oppretter, vedlikeholder og reviderer du rutiner i HMS-systemet.",
    sections: [
      {
        heading: "Hva er rutiner?",
        emoji: "📋",
        content:
          "Rutiner beskriver hvordan virksomheten skal utføre bestemte oppgaver for å ivareta helse, miljø og sikkerhet. Internkontrollforskriften krever at virksomheten har dokumenterte rutiner som er kjent for dem de gjelder.",
      },
      {
        heading: "Ulike fag i samme firma",
        emoji: "🏢",
        content:
          "Knytt rutinen til avdelingene den gjelder, for eksempel elektriker, låsesmed eller automatiker. Da ser bare de avdelingene rutinen, og lovreferansen kan være en annen enn for naboavdelingen. Lar du feltet stå tomt, gjelder rutinen hele virksomheten. Underavdelinger følger med. Hjemmel: IK-HMS § 5 og AML § 3-1.",
      },
      {
        heading: "Rutiner fra regelverket",
        emoji: "⚖️",
        content:
          "Etter at juridisk register er kartlagt vises anbefalte rutiner her. Huk av hvilke som skal gjelde og klikk «Publiser valgte rutiner». Da opprettes de som vanlige rutiner i listen under, der du kan tilpasse, sette ansvarlig og revidere dem. Hjemmel: IK-HMS § 5.",
      },
      {
        heading: "Hvordan komme i gang",
        emoji: "🚀",
        items: [
          {
            title: "Opprett fra mal",
            description:
              "Klikk «Opprett fra mal» for å velge en ferdig rutinemal tilpasset din bransje. Du kan tilpasse innholdet etterpå.",
          },
          {
            title: "Fyll ut innholdet",
            description:
              "Hver rutine har faste seksjoner: formål, omfang, ansvar, gjennomføring, dokumentasjon, avvik og oppfølging. Fyll ut det som er relevant.",
          },
          {
            title: "Sett ansvarlig",
            description:
              "Velg hvem i organisasjonen som er ansvarlig for at rutinen følges og holdes oppdatert.",
          },
        ],
      },
      {
        heading: "Revisjon – hold rutinene oppdatert",
        emoji: "🔄",
        items: [
          {
            title: "Revisjonsintervall",
            description:
              "Angi hvor ofte rutinen skal gjennomgås (f.eks. 12 måneder). Systemet varsler automatisk når fristen nærmer seg.",
          },
          {
            title: "Gjennomfør revisjon",
            description:
              "Åpne rutinen, klikk «Rediger», huk av «Registrer gjennomført revisjon» og velg dato. Status settes til gjeldende og neste frist beregnes automatisk.",
          },
          {
            title: "Statusforklaring",
            description:
              "Aktiv = rutinen er gjeldende. Krever revisjon = fristen er passert og rutinen må gjennomgås. Kladd = ikke publisert ennå. Arkivert = ikke lenger i bruk.",
          },
        ],
      },
      {
        heading: "Kategori og organisering",
        emoji: "🏷️",
        content:
          "Velg en kategori fra listen (f.eks. HMS-styring, Elektrisk sikkerhet, Bygg og anlegg) slik at rutinene er enkle å finne igjen. Hvis ingen passer, velg «Annet» og skriv din egen.",
      },
      {
        heading: "Opplastede rutiner",
        emoji: "📎",
        content:
          "Har du rutiner som PDF, Word eller bilde? Last dem opp under «Last opp rutine eller instruks». Filen blir en digital rutine med samme innholdsfelt som malene, og bilder vises i rutinen.",
      },
    ],
    isoStandards: [
      "Internkontrollforskriften (IK-HMS) - krav til dokumenterte rutiner",
      "ISO 45001:2018 - Kap. 8.1: Driftsplanlegging og -styring",
      "ISO 9001:2015 - Kap. 8.1: Driftsplanlegging og -styring",
      "Arbeidsmiljoloven - krav til systematisk HMS-arbeid",
    ],
    tips: [
      "Start med de viktigste rutinene for din bransje – malbiblioteket foreslår relevante maler",
      "Sett revisjonsintervall til 12 måneder som standard – juster ved behov",
      "Involver verneombud og ansatte når rutiner oppdateres",
      "Bruk «Registrer gjennomført revisjon» for å dokumentere at rutinen er gjennomgått",
      "Sørg for at alle ansatte har lest og forstått rutinene som gjelder dem",
    ],
  },
  forms: {
    title: "Skjemaer",
    description: "Bygg egne skjemaer og sjekklister for din virksomhet",
    sections: [
      {
        heading: "Hva er skjemamodulen?",
        emoji: "📋",
        content:
          "Her kan du bygge egendefinerte skjemaer, sjekklister og rapporter tilpasset din virksomhet. Skjemaene kan brukes til vernerunder, møtereferater, inspeksjoner og mye mer.",
      },
      {
        heading: "Slik bruker du skjemabyggeren",
        emoji: "🛠️",
        items: [
          {
            title: "Opprett nytt skjema",
            description: "Klikk «Nytt skjema» og dra felt fra biblioteket til skjemaet.",
          },
          {
            title: "Fyll ut skjema",
            description: "Klikk på et skjema for å fylle det ut. Svarene lagres automatisk.",
          },
          {
            title: "Eksporter data",
            description: "Eksporter alle svar til Excel for analyse og rapportering.",
          },
        ],
      },
    ],
    tips: [
      "Bruk kategorier for å organisere skjemaene dine",
      "Globale maler kan kopieres og tilpasses din virksomhet",
      "Sjekklister du henter fra malbiblioteket ligger her, under Skjemaer i menyen",
      "Sjekklister kan kobles til vernerunder og inspeksjoner",
    ],
  },

  absence: {
    title: "Fravær & ferie",
    description:
      "Registrering og oppfølging av fravær, ferie og permisjon i henhold til arbeidsmiljøloven og ferieloven",
    sections: [
      {
        heading: "Fraværstyper",
        emoji: "📋",
        items: [
          {
            title: "Egenmelding",
            description:
              "Ansatt melder eget fravær (maks 3 dager x 4 per 12 mnd, eller 8 med IA-avtale). AML / folketrygdloven § 8-23 – § 8-27.",
          },
          {
            title: "Sykemelding",
            description:
              "Legemeldt sykefravær. Diagnosekode er kun synlig for HMS-ansvarlig og BHT (GDPR art. 9).",
          },
          {
            title: "Ferie",
            description:
              "Ferie i henhold til ferieloven § 5. Godkjennes av leder.",
          },
          {
            title: "Permisjon",
            description:
              "Foreldrepermisjon, omsorgsdager, velferdspermisjon, militærtjeneste m.m.",
          },
        ],
      },
      {
        heading: "Arbeidsflyt",
        emoji: "🔄",
        items: [
          {
            title: "Registrering",
            description:
              "Ansatt eller leder registrerer fravær. Leder varsles automatisk.",
          },
          {
            title: "Godkjenning",
            description:
              "Leder, HMS-ansvarlig eller administrator godkjenner eller avviser.",
          },
          {
            title: "Statistikk",
            description:
              "AML § 5-1 (4) pålegger arbeidsgiver å føre sykefraværsstatistikk. Dashbordet beregner prosenten automatisk.",
          },
        ],
      },
      {
        heading: "Personvern",
        emoji: "🔐",
        items: [
          {
            title: "Diagnosekode",
            description:
              "Kun HMS-ansvarlig og BHT kan se diagnosekoden. Leder ser kun type og varighet (GDPR art. 9).",
          },
          {
            title: "Statistikk",
            description:
              "Fraværsstatistikk vises kun i aggregert form. Individdata er begrenset til de med tjenstlig behov.",
          },
        ],
      },
    ],
    tips: [
      "Egenmelding må registreres innen første fraværsdag",
      "Leder kan se fravær for sine direkte rapporterende",
      "Fraværsstatistikk oppdateres automatisk for AMO/verneombudsmøter",
    ],
  },
  boarding: {
    title: "Onboarding & offboarding",
    description:
      "Malbaserte sjekklister for mottak av nyansatte og avslutning av arbeidsforhold, i tråd med AML, internkontrollforskriften og GDPR",
    sections: [
      {
        heading: "Onboarding",
        emoji: "👋",
        items: [
          {
            title: "Arbeidsavtale",
            description:
              "Skriftlig arbeidsavtale skal være klar senest sju dager etter oppstart (AML § 14-5). Innholdskrav står i § 14-6.",
          },
          {
            title: "HMS-opplæring",
            description:
              "Nyansatte skal ha nødvendig opplæring, instruksjon og kjennskap til farer, rutiner og beredskap (AML § 3-2, org.forskr. kap. 8 og IK-HMS § 5 nr. 2). Varslingsrutiner skal gjennomgås (AML § 2 A-6). AML § 3-5 gjelder øverste leders personlige HMS-opplæring, ikke alle nyansatte.",
          },
          {
            title: "Oppfølgingssamtaler",
            description:
              "Systemet setter opp automatiske påminnelser for oppfølgingssamtaler etter 2 uker, 1 måned, 2 måneder og prøvetidsevaluering.",
          },
        ],
      },
      {
        heading: "Offboarding",
        emoji: "🚪",
        items: [
          {
            title: "Sluttsamtale",
            description:
              "Leder gjennomfører sluttsamtale for erfaringsoverføring.",
          },
          {
            title: "Utstyr og tilganger",
            description:
              "Sjekkliste for innlevering av utstyr, nøkler og stenging av IT-tilganger.",
          },
          {
            title: "Sluttattest og personvern",
            description:
              "Utsted sluttattest (AML § 15-15). Begrens personopplysninger etter GDPR art. 5(1)e og art. 17, men behold det loven krever (bokføring, a-melding).",
          },
        ],
      },
    ],
    tips: [
      "Opprett egne maler tilpasset ulike stillingstyper",
      "Oppgaver tildeles automatisk basert på rolle (HR, IT, leder, ansatt)",
      "Forfallte oppgaver varsles automatisk til ansvarlig person",
    ],
  },
  personnelArchive: {
    title: "Personalarkiv",
    description:
      "Strukturert personalmappe i Cloudflare R2. Kun saklige og relevante dokumenter, jf. GDPR art. 5 og 6. Ansatte har innsyn i egen mappe (art. 15).",
    sections: [
      {
        heading: "Hva skal ligge her?",
        emoji: "📁",
        items: [
          {
            title: "Arbeidsavtale",
            description:
              "Skriftlig arbeidsavtale og senere endringer (AML § 14-5/14-6 og § 14-8).",
          },
          {
            title: "Attester og korrespondanse",
            description:
              "Sluttattest, skattekort, advarsler og annen saklig personalinformasjon.",
          },
          {
            title: "Ikke helseopplysninger",
            description:
              "Diagnose, sykmelding og dialogmøter hører hjemme i fraværsmodulen, ikke i personalmappen.",
          },
        ],
      },
      {
        heading: "Lagring og sletting",
        emoji: "☁️",
        items: [
          {
            title: "Cloudflare R2",
            description:
              "Filer lagres per bedrift, ansatt og kategori: tenant/personnel/userId/category/.",
          },
          {
            title: "Slettefrist",
            description:
              "Sett oppbevaringsdato. Personopplysninger skal ikke lagres lenger enn nødvendig (GDPR art. 5).",
          },
        ],
      },
    ],
    tips: [
      "Last opp PDF der det er mulig",
      "Sett slettefrist når arbeidsforholdet avsluttes",
      "Ansatte finner egen mappe under Min personalmappe",
    ],
  },
};
