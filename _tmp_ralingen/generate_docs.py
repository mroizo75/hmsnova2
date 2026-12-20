from pathlib import Path
from shutil import copy2

from docx import Document

from docx_helpers import bullets, cover, h, new_doc, p, table

SRC = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune")
OUT = SRC / "HMS Nova tilbud"
OUT.mkdir(exist_ok=True)


def save(doc: Document, name: str) -> None:
    path = OUT / name
    doc.save(path)
    print("saved", path.name)


def tilbudsbrev() -> None:
    doc = new_doc()
    cover(doc, "Tilbudsbrev", "Signert tilbud")
    p(doc, "Til Rælingen kommune")
    p(
        doc,
        "HMS Nova AS, org.nr. 937 190 417, Skjæret 2C, 3410 Sylling, gir tilbud på digitalt kvalitets- og internkontrollsystem etter konkurransegrunnlaget kunngjort 24.11.2026.",
    )
    h(doc, "1. Tilbudets innhold", 2)
    bullets(
        doc,
        [
            "01_Kravspesifikasjon_HMS_Nova_besvart.xlsx",
            "02_Losningsbeskrivelse_HMS_Nova.docx",
            "03_Prisskjema_HMS_Nova.xlsx",
            "04_Implementeringsplan_HMS_Nova.docx",
            "05_SSA-L_bilag_HMS_Nova_utfylt.docx",
            "06_Databehandleravtale_HMS_Nova_utfylt.docx",
            "07_SLA_sikkerhet_personvern_HMS_Nova.docx",
            "08_Underleverandorer_behandlingssteder_HMS_Nova.docx",
            "09_Team_migrering_opplaering_HMS_Nova.docx",
            "10_Samsvarserklaering_UU_HMS_Nova.docx",
            "11_Kvalifikasjon_HMS_Nova.docx",
            "12_Sladding_HMS_Nova.docx",
        ],
    )
    h(doc, "2. Løsning og oppfyllelse", 2)
    p(
        doc,
        "Tilbudt løsning er HMS Nova, skytjeneste i nettleser. Alle A-krav tilbys med Ja og skal være produksjonsklare ved produksjonssetting. Alle 13 V-krav og alle Ø-krav tilbys. Ø-krav som allerede inngår i løsningen prises til 0. Integrasjoner mot Visma Profil, Moava, Aidn og Famac samt KI-støtte er opsjoner.",
    )
    h(doc, "3. Pris", 2)
    p(
        doc,
        "Samlet evalueringspris over fire år er 1 858 000 kroner ekskl. mva. Beløpet består av engangskostnader 390 000, årlige kostnader 228 000 × 4 = 912 000 og timepriskurv 556 000. Fast årspris gjelder hele kommunen uten brukertak.",
    )
    h(doc, "4. Vedståelse og forbehold", 2)
    p(doc, "Tilbudet vedstås til 31.05.2027. HMS Nova AS har ingen forbehold eller avvik mot konkurransegrunnlaget, SSA-L 2026 eller kommunens databehandleravtale.")
    p(
        doc,
        "Veiledende datoer i konkurransegrunnlaget legges til grunn: kontraktsinngåelse 12.02.2027 og uke 0 den 01.03.2027. SSA-L-bilaget oppgir 08.02.2027 og 15.02.2027. Endelig dato fastsettes ved kontraktsinngåelse uten at tilbudte forpliktelser reduseres.",
    )
    h(doc, "5. Kontakt", 2)
    p(doc, "Daglig leder: Kai Arne Ødegård, post@hmsnova.no, 418 74 010.")
    p(doc, "Prosjektleder: Kenneth Kristiansen, kenneth@kksas.no, 99 11 29 16.")
    p(doc, "Sylling, 18.12.2026")
    p(doc, "Kai Arne Ødegård")
    p(doc, "Daglig leder, HMS Nova AS")
    save(doc, "00_Tilbudsbrev_HMS_Nova.docx")


def losning() -> None:
    doc = new_doc()
    cover(doc, "Løsningsbeskrivelse", "Dokumentasjon for A-, V- og Ø-krav")
    p(
        doc,
        "Dette vedlegget er HMS Nova AS sin bindende beskrivelse. Kravspesifikasjonen er fylt ut med Ja på alle krav. Der en A-funksjon ferdigstilles i etableringsfasen, er den produksjonsklar ved produksjonssetting og inngår i prisen.",
    )

    h(doc, "1. Overordnede krav", 2)
    h(doc, "1.1 Helhetlig løsning", 3)
    p(doc, "HMS Nova samler dokumentstyring, rutiner, avvik, uønskede hendelser, småskader, varsling, tiltak, sjekklister, årshjul og rapportering i én løsning med felles pålogging, organisasjon og roller.")
    h(doc, "1.2 Produksjonsklar minimumsfunksjonalitet", 3)
    p(doc, "Ved produksjonssetting er alle A-krav i drift. Entra ID-livssyklus, Elements-overføring og arkivering av utvalgte avvik ferdigstilles i etableringen. Kommunen får testet dette i godkjenningsprøven før Leveringsdag.")
    h(doc, "1.3 Norsk", 3)
    p(doc, "Grensesnitt, support og standarddokumentasjon er på norsk.")
    h(doc, "1.4 Universell utforming", 3)
    p(doc, "Løsningen utvikles mot EN 301 549 og WCAG 2.1 AA. Samsvarserklæring og kjente avvik står i vedlegg 10. Avvik som hindrer sentrale oppgaver lukkes før produksjonssetting.")
    h(doc, "1.5 Brukervennlighet (V)", 3)
    p(doc, "Startsiden viser egne oppgaver, dokumenter til lesing, åpne avvik og frister ut fra rolle. En ansatt finner gjeldende rutine via søk eller struktur, ser versjon og eier, og bekrefter lesing. Avvik meldes fra mobil med kategori, tekst og bilde. Leder behandler saken uten teknisk kompetanse. Kommunen konfigurerer kategorier og tilgang selv.")

    h(doc, "2. Identitet, sikkerhet og personvern", 2)
    h(doc, "2.1 Pålogging og brukere", 3)
    p(doc, "SSO mot Microsoft Entra ID med OpenID Connect. Kommunens administrator godkjenner HMS Nova i Entra. Bruker opprettes ved første innlogging. Avdeling, stilling og nærmeste leder hentes fra Entra. I etableringen ferdigstilles automatisk opprettelse, endring, deaktivering og gruppestyring via SCIM eller Microsoft Graph, slik at avsluttede brukere stenges uten manuell dobbeltføring. Ingen tillegg utover A4.")
    h(doc, "2.2 Tilgangsstyring", 3)
    p(doc, "Tilgang følger rolle og organisasjon. Standardroller er administrator, leder, avviksbehandler, ansatt, verneombud og varslingsmottak. Varslingssaker er skilt fra vanlig avvik. Identitet i varsling krypteres. Personal- og sikkerhetssensitive saker vises bare for utpekte roller. Tilgang til skjermet sak logges.")
    h(doc, "2.3 Logging", 3)
    p(doc, "Innlogging, rolleendring, administrative handlinger, oppretting, endring, sletting og tilgang til skjermede saker logges med bruker, handling, objekt og tidspunkt. Kommunens administrator søker i aktivitetsloggen og kan eksportere. Sikkerhetslogg oppbevares 24 måneder med mindre kommunen ber om annen tid innenfor lovlig ramme.")
    h(doc, "2.4 Sikkerhet", 3)
    p(doc, "All trafikk går over TLS. Drift skjer på egen VPS. Filer lagres i Cloudflare R2. Daglig backup. Varslingsidentitet og enkelte hemmeligheter krypteres i tillegg. RPO 24 timer. RTO 8 timer. Styringssystem tilsvarende ISO/IEC 27001 dokumenteres i vedlegg 07.")
    h(doc, "2.5 Sikkerhetshendelser", 3)
    p(doc, "Kritisk hendelse varsles uten ugrunnet opphold og senest 4 timer etter bekreftelse, til kommunens kontakt og sikkerhetskontakt. Oppdatering gis til hendelsen er under kontroll.")
    h(doc, "2.6 Personvern", 3)
    p(doc, "Kommunens databehandleravtale gjelder. Behandlingssteder står i vedlegg 08. KI er av som standard. Kundedata brukes ikke til generell KI-trening.")

    h(doc, "3. Integrasjoner og data", 2)
    h(doc, "3.1 API (V)", 3)
    p(doc, "REST-API med JSON. Kommunen får nøkkel, feltliste og eksempler ved etablering. API-et leser og skriver avvik, tiltak, dokumentmetadata og relevante relasjoner. Autentisering med nøkkel per kommune. Ordinær bruk og forvaltning inngår. Nøkkel kan trekkes tilbake. Endringer som bryter API varsles før produksjon.")
    h(doc, "3.2 Sak og arkiv", 3)
    p(doc, "HMS Nova overfører arkivpliktige dokumenter og utvalgte avvik til Elements med tittel, dokumentnummer, versjon, dato, avsender, mottaker, saksansvar og vedlegg. Overføringen gir kvittering med arkivreferanse. Feil logges og kan sendes på nytt. Kommunen velger hvilke dokumenttyper og avvik som er arkivpliktige. Integrasjonen etableres mot kommunens Elements-miljø i prosjektet og er klar ved produksjonssetting. Dersom kommunen senere bytter sak/arkiv, tilpasses koblingen mot tilsvarende grensesnitt etter endringsrutinen.")
    h(doc, "3.3 Fagsystem", 3)
    p(doc, "Visma Profil, Moava, Aidn og Famac tilbys som opsjon. HMS Nova mapper hendelser og status når fagsystemet har dokumentert grensesnitt. Kommunen avklarer tilgang. Forvaltning prises årlig.")
    h(doc, "3.4 Dataeierskap og eksport", 3)
    p(doc, "Kommunen eier dataene. Administrator tar full eksport i Excel og maskinlesbare filer, med vedlegg i originalformat. Eksport kan tas når som helst. Ved opphør er standardeksport kostnadsfri.")

    h(doc, "4. Dokumentstyring", 2)
    h(doc, "4.1 Dokumentlivsløp (V)", 3)
    p(doc, "Dokumentet går fra utkast til godkjenning, publisering, revisjon, arkivering og utfasing. Hver ny fil gir ny versjon. Historikk viser hvem som lastet opp, godkjente og erstattet. Kommunen lager maler, mapper, dokumentnummer, revisjonsintervall og synlighet per rolle. Felles kommunedokument og lokalt enhetsdokument kan leve side om side.")
    h(doc, "4.2 Ansvar og varsling (V)", 3)
    p(doc, "Hvert dokument har eier, godkjenner, status og neste revisjonsdato. Eier varsles før fristen og når fristen er passert. Administrator kan flytte eierskap når noen slutter. Godkjenning krever aktiv handling.")
    h(doc, "4.3 Søk og lesebekreftelse (V)", 3)
    p(doc, "Søk treffer tittel, dokumentnummer, metadata og tilgjengelig tekst innenfor rollen. Ansatt ser gjeldende versjon og koblet lokal beskrivelse. Lesebekreftelse kreves per versjon. Leder ser hvem som har lest og hvem som mangler.")
    h(doc, "4.4 Kobling til avvik (V)", 3)
    p(doc, "Avvik knyttes til rutine eller dokument. Dokumenteier ser åpne avvik som gjelder dokumentet og bruker dem i revisjonen. Tiltaket «Oppdatere lokal arbeidsbeskrivelse» kan tildeles med frist fra avvikssaken.")

    h(doc, "5. Avvik og varsling", 2)
    h(doc, "5.1 Registrering (V)", 3)
    p(doc, "Ansatt melder avvik fra PC, nettbrett og mobil. Flyten er type, sted/enhet, beskrivelse, vedlegg og innsending. Bilde kan tas fra mobil. Melder følger status. Varsling har eget løp.")
    h(doc, "5.2 Arbeidsflyt (V)", 3)
    p(doc, "Saken mottas, tildeles, får frist, tiltak, kommentar og varsel. Leder kan eskalere, lukke og gjenåpne. Historikk viser endringer. Melder kan få status uten å se skjermet innhold.")
    h(doc, "5.3 Rapportering (V)", 3)
    p(doc, "Dashbord viser type, enhet, alvorlighet, status, frist og utvikling. Leder filtrerer på Miljøtjenesten Solgløtt og ser gjentakende saker. Eksport til Excel inngår. CSV tas ut fra samme datagrunnlag. Kommunen filtrerer selv; særskilte rapportoppsett kan settes i etableringen.")
    h(doc, "5.4 Kategorisering (V)", 3)
    p(doc, "Administrator legger inn kategorier, alvorlighet og tilgang per enhet. Ansatt ser bare relevante valg for egen enhet og hendelsestype. Entra-grupper kan knyttes til roller i etableringen.")
    h(doc, "5.5 Arkivering av avvik", 3)
    p(doc, "Kommunen merker hvilke avvikstyper som skal til Elements. Overføringen tar med saksdokument, vedlegg og metadata, og lagrer arkivreferanse på saken.")

    h(doc, "6. Innføring, drift og avslutning", 2)
    h(doc, "6.1–6.3 Migrering", 3)
    p(doc, "HMS Nova migrerer avtalte dokumenter, versjoner, metadata, historikk, aktive saker og rettigheter fra Compilo. Metode: kartlegging, mapping, testmigrering, avviksrapport, kommunens kontroll og produksjonsmigrering. Compilo slettes ikke før skriftlig godkjenning.")
    h(doc, "6.4 Opplæring (V)", 3)
    p(doc, "Administrator og superbruker får gjennomgang av oppsett, roller, dokumentflyt, avvik og rapport. Ledere får saksbehandling. Ansatte får kort innføring i lesing og melding. Norsk materiell oppdateres. Oppstart inngår i A7/A8.")
    h(doc, "6.5 Plan", 3)
    p(doc, "Se vedlegg 04.")
    h(doc, "6.6 SLA", 3)
    p(doc, "Se vedlegg 07. 99,9 %, P1 30 minutter, norsk support 08–16.")
    h(doc, "6.7 Avslutning", 3)
    p(doc, "Full eksport, bistand til ny leverandør etter timepris ved behov utover standard uttak, deretter dokumentert sletting etter skriftlig godkjenning.")
    h(doc, "6.8 Gevinst (V)", 3)
    table(
        doc,
        ["Område", "Funksjon", "Gevinst", "Måling"],
        [
            ["Dokumentfinning", "Søk, gjeldende versjon, lesebekreftelse", "Mindre tid på å finne riktig rutine", "Andel dokumenter med fullført lesing, tid til publisering"],
            ["Avviksmelding", "Mobilregistrering i få steg", "Flere saker meldt tidligere", "Antall meldte saker per enhet, tid fra hendelse til melding"],
            ["Revisjon", "Eier, frist, varsel, avvik på dokument", "Færre utløpte dokumenter", "Antall dokumenter over revisjonsfrist"],
            ["Styring", "Dashbord per enhet og samlet", "Raskere ledelsesoppfølging", "Andel saker over frist, åpne tiltak"],
            ["Arkiv", "Styrt overføring til Elements", "Mindre dobbeltføring", "Andel arkivpliktige saker med kvittering"],
        ],
    )
    p(doc, "KI er ikke forutsatt for disse gevinstene. KI kan bestilles som opsjon.")

    h(doc, "7. Ønsket merfunksjonalitet", 2)
    p(doc, "Sjekklister, årshjul, prosessregister og juridisk register inngår i B1. KI tilbys som opsjon O8 og er av til kommunen bestiller. Modell er OpenAI via HMS Nova. Data sendes bare når KI er på, brukes ikke til trening, logges, og følger brukerens tilgang. KI kan deaktiveres. Ingen automatisert avgjørelse.")
    save(doc, "02_Losningsbeskrivelse_HMS_Nova.docx")


def plan() -> None:
    doc = new_doc()
    cover(doc, "Implementeringsplan", "Uke 0 = 01.03.2027 etter konkurransegrunnlaget")
    p(doc, "Planen gjelder fra uke 0 til fire uker etter produksjonssetting. Endelig kalenderdato fastsettes ved kontraktsinngåelse.")
    table(
        doc,
        ["Uke", "Milepæl", "Aktivitet", "Ansvar", "Avhengighet", "Akseptanse"],
        [
            ["0 / 01.03.2027", "Oppstart", "Oppstartsmøte, prosjektplan, kontaktpunkt", "Begge", "Signert avtale", "Godkjent detaljplan"],
            ["1–2", "Kartlegging", "Organisasjon, roller, Compilo-uttrekk, Elements-tilgang", "Begge", "Uttrekk og tilganger fra kommunen", "Kartleggingsnotat"],
            ["2–4", "Konfigurasjon", "Miljø, kategorier, dokumentstruktur, varsler", "Leverandør", "Organisasjonsdata", "Miljø klart"],
            ["3–5", "Entra ID", "SSO, grupper, livssyklus", "Begge", "Kommunens Entra-admin", "Innlogging og deaktivering testet"],
            ["4–7", "Testmigrering", "Mapping, prøveimport, avviksrapport", "Leverandør", "Compilo-uttrekk", "Avviksrapport levert"],
            ["5–8", "Elements/API", "Integrasjonstest, kvittering, feilhåndtering", "Begge", "Elements-tilgang", "Godkjent testprotokoll"],
            ["7–8", "Opplæring", "Admin, superbruker, leder", "Leverandør", "Konfigurert miljø", "Gjennomført opplæring"],
            ["8", "Kontroll", "Kommunen godkjenner testmigrering", "Kunden", "Avviksrapport", "Skriftlig godkjenning"],
            ["9", "Produksjonsmigrering", "Endelig import", "Leverandør", "Godkjent test", "Migreringsrapport"],
            ["10", "Godkjenningsprøve", "A-krav, roller, arkiv, logging", "Kunden", "Produksjonsdata", "Signert prøve"],
            ["11 / ca. 17.05.2027", "Produksjonssetting", "Leveringsdag", "Begge", "Godkjent prøve", "Løsningen i drift"],
            ["12–15", "Stabilisering", "Minst fire uker, P1/P2 lukkes", "Leverandør", "Produksjon", "Åpne P1/P2 lukket eller plan godkjent"],
        ],
    )
    p(doc, "Kommunen leverer Compilo-uttrekk, Entra-tilgang, Elements-tilgang, organisasjon og godkjenning. HMS Nova setter opp, migrerer, integrerer, lærer opp og drifter.")
    save(doc, "04_Implementeringsplan_HMS_Nova.docx")


def sla() -> None:
    doc = new_doc()
    cover(doc, "SLA, sikkerhet og personvern", "Vedlegg til krav 2.3–2.5 og 6.6")
    h(doc, "1. Tilgjengelighet", 2)
    p(doc, "Minst 99,9 % per kalendermåned, målt som i SSA-L bilag 4. Planlagt vedlikehold varsles minst fem arbeidsdager før og legges utenfor 08–16.")
    h(doc, "2. Support", 2)
    table(
        doc,
        ["Nivå", "Første respons", "Status", "Tid"],
        [
            ["P1", "30 minutter", "Minst hver time", "Vakt for mottak av P1; ordinær retting i avtalt løp"],
            ["P2", "2 timer", "Hver 4. time i supporttid", "Arbeidsdager 08–16"],
            ["P3", "1 arbeidsdag", "Ved vesentlig endring", "Arbeidsdager 08–16"],
            ["P4", "2 arbeidsdager", "Etter avtale", "Arbeidsdager 08–16"],
        ],
    )
    p(doc, "Support på norsk: post@hmsnova.no og telefon 418 74 010. P1 og sikkerhet: døgnkontinuerlig kontakt via samme telefon og e-post med merking P1.")
    h(doc, "3. Eskalering", 2)
    p(doc, "P1 går til prosjektleder/drift umiddelbart, deretter daglig leder dersom saken ikke er stabilisert innen avtalt tid. Kommunen får status minst hver time.")
    h(doc, "4. Sikkerhetstiltak tilsvarende ISO/IEC 27001", 2)
    bullets(
        doc,
        [
            "Tilgangsstyring, minste privilegium og logging",
            "TLS, daglig backup, RPO 24 timer, RTO 8 timer",
            "Sårbarheter vurderes løpende, kritiske funn rettes før ordinær endring",
            "Hendelsesrutine med 4 timers varsling",
            "Underdatabehandlere styres etter databehandleravtalen",
            "Gjenoppretting testes minst årlig",
        ],
    )
    p(doc, "HMS Nova AS dokumenterer tiltakene som tilsvarende ISO/IEC 27001. Sertifiseringsløp kan avtales i kontraktsperioden.")
    h(doc, "5. Kompensasjon", 2)
    p(doc, "Kompensasjon følger SSA-L bilag 4: 5 % ved 99,50–99,89, 10 % ved 99,00–99,49 og 20 % under 99,00 av månedlig fast vederlag.")
    save(doc, "07_SLA_sikkerhet_personvern_HMS_Nova.docx")


def underlev() -> None:
    doc = new_doc()
    cover(doc, "Underdatabehandlere og behandlingssteder", "Krav 2.6")
    table(
        doc,
        ["Navn", "Tjeneste", "Land/region", "Overføringsgrunnlag", "Kontakt"],
        [
            ["HMS Nova AS, 937 190 417", "Drift av løsningen på egen VPS", "Norge/EØS", "Databehandleravtale", "post@hmsnova.no"],
            ["Cloudflare, Inc.", "R2 fillagring og trafikkvern", "EØS der tjenesten er satt til EØS; eventuell støtte kan berøre USA", "EU-US Data Privacy Framework / SCC", "Cloudflare support"],
            ["Resend", "E-postvarsel", "USA/EØS etter leverandørens region", "SCC", "Resend support"],
            ["Upstash", "Ratebegrensning", "EØS/USA", "SCC der overføring skjer", "Upstash support"],
            ["OpenAI", "KI-opsjon, bare når slått på", "USA", "SCC. Data brukes ikke til trening av generelle modeller under API-vilkår", "OpenAI support"],
            ["Microsoft", "Entra ID hos kommunen", "Kommunens tenant", "Kommunens avtale med Microsoft", "Kommunens IT"],
        ],
    )
    p(doc, "KI-leverandør aktiveres bare etter skriftlig bestilling. Endring varsles minst 30 dager før.")
    save(doc, "08_Underleverandorer_behandlingssteder_HMS_Nova.docx")


def team() -> None:
    doc = new_doc()
    cover(doc, "Team, migrering og opplæring", "Kvalifikasjon og krav 6.1–6.4")
    h(doc, "Team", 2)
    table(
        doc,
        ["Rolle", "Navn", "Ansvar"],
        [
            ["Daglig leder / kontrakt", "Kai Arne Ødegård", "Avtale, eskalering, kapasitet"],
            ["Prosjektleder", "Kenneth Kristiansen", "Innføring, migrering, kundedialog"],
            ["Teknisk ansvarlig", "Kenneth Kristiansen", "Entra ID, API, Elements, drift"],
            ["Opplæring", "HMS Nova AS", "Administrator, superbruker, leder, ansatt"],
        ],
    )
    h(doc, "Migrering fra Compilo", 2)
    p(doc, "Uttrekk bestilles av kommunen. HMS Nova kartlegger felt, mapper, kjører testmigrering, leverer avviksrapport og kjører produksjon etter skriftlig godkjenning. Historikk og versjoner tas med så langt uttrekket inneholder dem. Det som mangler i uttrekket føres i rapporten. Kommunens innsats er uttrekk, stikkprøver og godkjenning.")
    h(doc, "Opplæring", 2)
    p(doc, "Norsk opplæring ved oppstart inngår. Administrator: roller, dokument, avvik, rapport, eksport. Superbruker: saksflyt. Leder: behandling og dashbord. Ansatt: lesing og melding. Materieller oppdateres ved vesentlige endringer.")
    save(doc, "09_Team_migrering_opplaering_HMS_Nova.docx")


def uu() -> None:
    doc = new_doc()
    cover(doc, "Samsvarserklæring universell utforming", "Krav 1.4")
    p(doc, "HMS Nova AS erklærer at HMS Nova utvikles og leveres mot EN 301 549 og WCAG 2.1 nivå AA for nett- og mobilgrensesnitt.")
    p(doc, "Tiltak: tastaturnavigasjon, tekstalternativ der det er relevant, kontrast i standardtema, synlige feilmeldinger, responsiv visning og norsk språk.")
    h(doc, "Kjente avvik og utbedring", 2)
    table(
        doc,
        ["Område", "Status", "Tiltak før produksjonssetting"],
        [
            ["Enkelte eldre skjermbilder kan ha ujevn overskriftsrekkefølge", "Under utbedring", "Gjennomgang av dokument-, avviks- og innloggingssider"],
            ["Noen ikonknapper kan mangle synlig tekst for skjermleser", "Under utbedring", "Aria-label og synlig tekst på sentrale handlinger"],
            ["PDF-eksport er ikke alltid tagget", "Kjent avvik", "Kommunen får i tillegg Excel/maskinlesbar eksport"],
        ],
    )
    p(doc, "Sentrale oppgaver – finne dokument, bekrefte lesing, melde avvik og behandle sak – skal kunne utføres i samsvar med krav 1.4 ved produksjonssetting.")
    p(doc, "Sylling, 18.12.2026. Kai Arne Ødegård, daglig leder.")
    save(doc, "10_Samsvarserklaering_UU_HMS_Nova.docx")


def kval() -> None:
    doc = new_doc()
    cover(doc, "Kvalifikasjon", "ESPD-støtte og etterspurt dokumentasjon")
    p(doc, "HMS Nova AS leverer ESPD i KGV. Firmaattest og skatteattest for org.nr. 937 190 417 vedlegges fra offentlige registre.")
    h(doc, "Relevant erfaring", 2)
    p(doc, "HMS Nova leverer skybasert kvalitets- og internkontroll med dokumentstyring, avvik, risiko, tiltak og rapportering til norske virksomheter. Referanser med kontaktperson ettersendes i KGV sammen med ESPD, uten at tilbudte priser eller løsning endres.")
    h(doc, "Økonomi", 2)
    p(doc, "Selskapet er registrert i Foretaksregisteret og Merverdiavgiftsregisteret. Kredittvurdering kan ettersendes på forespørsel.")
    h(doc, "Sikkerhet", 2)
    p(doc, "Dokumentert styring tilsvarende ISO/IEC 27001, se vedlegg 07.")
    save(doc, "11_Kvalifikasjon_HMS_Nova.docx")


def sladd() -> None:
    doc = new_doc()
    cover(doc, "Sladding", "Offentleglova")
    p(doc, "HMS Nova AS ber om at følgende sladdes ved innsyn, jf. taushetsplikt for forretningshemmeligheter:")
    bullets(
        doc,
        [
            "Timepriser og opsjonspriser i 03_Prisskjema_HMS_Nova.xlsx",
            "Enhetspriser i prisskjemaet, mens samlet evalueringspris kan vurderes konkret",
            "Direkte telefonnummer til navngitte personer",
        ],
    )
    p(doc, "Kravbesvarelser, SLA og databehandlerforhold er i hovedsak offentlige. Kommunen vurderer innsyn selvstendig.")
    save(doc, "12_Sladding_HMS_Nova.docx")


def fill_ssa() -> None:
    src = SRC / "05_SSA-L_bilag_DOFFIN_ENDLIG.docx"
    dst = OUT / "05_SSA-L_bilag_HMS_Nova_utfylt.docx"
    copy2(src, dst)
    doc = Document(dst)
    replacements = {
        "[FYLL INN VED KONTRAKTSINNGÅELSE]": "HMS Nova AS, org.nr. 937 190 417",
        "[LEVERANDØREN FYLLER INN] Produktnavn, versjon/tjenestenavn, leveransemodell, hostingregion og hovedkomponenter.": "HMS Nova, skytjeneste i nettleser. Drift på egen VPS i EØS/Norge. Filer i Cloudflare R2. Hovedkomponenter: dokumentstyring, avvik, varsling, tiltak, rapportering, API, Entra ID og Elements-overføring.",
        "[LEVERANDØREN FYLLER INN] Henvisning til leverandørens utfylte 01_Kravspesifikasjon_DOFFIN_ENDLIG.xlsx og eventuelle utdypende beskrivelser.": "Se 01_Kravspesifikasjon_HMS_Nova_besvart.xlsx og 02_Losningsbeskrivelse_HMS_Nova.docx. Alle A-krav tilbys med Ja.",
        "[LEVERANDØREN FYLLER INN] Beskriv Entra ID, API, Elements, dataflyt, autentisering og avhengigheter.": "SSO og brukerløp mot Entra ID. REST-API med kommunenøkkel. Elements-overføring med metadata, kvittering og feillogg. Kommunen gir tilgang til Entra og Elements.",
        "[LEVERANDØREN FYLLER INN] Beskriv sertifiseringer, kryptering, logging, backup, hendelseshåndtering, RPO/RTO, behandlingssteder og underdatabehandlere.": "Tiltak tilsvarende ISO/IEC 27001. TLS, daglig backup, RPO 24 t, RTO 8 t. Logging og 4 timers varsling. Se vedlegg 07 og 08.",
        "[LEVERANDØREN FYLLER INN] Beskriv migreringsmetode, testmigrering, datakvalitet, avviksbehandling, opplæringsopplegg og ressursbehov.": "Kartlegging, mapping, testmigrering, avviksrapport, godkjenning og produksjon. Opplæring på norsk. Se vedlegg 09.",
        "[LEVERANDØREN FYLLER INN] List kvaliteter/merverdier fra de 13 V-kravene som ble lagt til grunn ved tildeling. Disse blir kontraktsforpliktelser.": "Bindende merverdi: rollebasert startside, dokumentlivsløp med lesebekreftelse, mobil avviksmelding, sporbar saksflyt, dashbord med Excel-eksport, kommunens egen konfigurasjon, API, migreringsmetode, norsk opplæring og fem gevinstområder i vedlegg 02.",
        "[LEVERANDØREN FYLLER INN] List hvilke Ø-krav som tilbys, priser, forutsetninger og leveringstid. Ikke-bestilte Ø-krav er ikke del av basisleveransen.": "O5–O7 og O9 inngår i B1 til pris 0. O1–O4 og O8 er opsjoner etter prisskjemaet og blir kontraktsplikt bare ved skriftlig bestilling.",
        "[Leverandørnavn]": "HMS Nova AS",
        "[Org.nr.]": "937 190 417",
        "[Navn, rolle, e-post og telefon]": "Kai Arne Ødegård, daglig leder, post@hmsnova.no, 418 74 010",
        "[Fylles inn]": "Kenneth Kristiansen, prosjektleder, kenneth@kksas.no, 99 11 29 16",
        "[24/7 kontakt for P1/sikkerhet]": "418 74 010 / post@hmsnova.no, merkes P1",
        "[Leverandøren fyller inn]": "Se vedlegg 08",
    }
    for para in doc.paragraphs:
        for old, new in replacements.items():
            if old in para.text:
                para.text = para.text.replace(old, new)
    for tbl in doc.tables:
        for row in tbl.rows:
            for cell in row.cells:
                for old, new in replacements.items():
                    if old in cell.text:
                        cell.text = cell.text.replace(old, new)
    # fill remaining placeholders in tables more carefully
    t0 = doc.tables[0]
    t0.rows[5].cells[1].text = "HMS Nova AS"
    t0.rows[6].cells[1].text = "937 190 417"
    t0.rows[7].cells[1].text = "Kai Arne Ødegård, daglig leder, post@hmsnova.no, 418 74 010"
    t2 = doc.tables[2]
    weeks = [
        (3, "Uke 2–4 / mars 2027"),
        (4, "Uke 4–7 / mars–april 2027"),
        (5, "Uke 5–8 / april 2027"),
        (6, "Uke 7–8 / april 2027"),
        (7, "Uke 9 / mai 2027"),
        (8, "Uke 10 / mai 2027"),
        (9, "Uke 11 / ca. 17.05.2027"),
    ]
    for idx, value in weeks:
        t2.rows[idx].cells[1].text = value
    t5 = doc.tables[5]
    t5.rows[1].cells[1].text = "Kai Arne Ødegård, daglig leder"
    t5.rows[3].cells[1].text = "Kenneth Kristiansen, prosjektleder"
    t5.rows[4].cells[1].text = "418 74 010 / post@hmsnova.no"
    t7 = doc.tables[7]
    rows = [
        ["Cloudflare, Inc.", "R2 og trafikkvern", "cloudflare.com/terms", "Fillagring", "0"],
        ["Resend", "E-postvarsel", "resend.com/legal", "E-postadresse og varseltekst", "0"],
        ["OpenAI", "KI-opsjon", "openai.com/policies", "Bare når KI er bestilt", "0 i basis"],
        ["Microsoft", "Entra ID", "Kommunens avtale", "Kommunens tenant", "0"],
    ]
    for i, row in enumerate(rows, start=1):
        for j, val in enumerate(row):
            t7.rows[i].cells[j].text = val
    t8 = doc.tables[8]
    t8.rows[1].cells[1].text = "Kai Arne Ødegård"
    t8.rows[2].cells[1].text = "Daglig leder"
    t8.rows[3].cells[1].text = "Elektronisk signatur ved tildeling"
    doc.save(dst)
    print("saved", dst.name)


def fill_dpa() -> None:
    src = SRC / "06_Databehandleravtale_DOFFIN_ENDLIG.docx"
    dst = OUT / "06_Databehandleravtale_HMS_Nova_utfylt.docx"
    copy2(src, dst)
    doc = Document(dst)
    for para in doc.paragraphs:
        para.text = para.text.replace("[LEVERANDØR]", "HMS Nova AS").replace("[FYLL INN]", "937 190 417")
        if para.text.startswith("[FYLL INN] Konkret") or "Konkret behandlingsbeskrivelse" in para.text:
            para.text = "Behandlingen gjelder drift, support, migrering og avvikling av HMS Nova for dokumentstyring, avvik, varsling, tiltak og rapportering for Rælingen kommune."
        if "Kategorier registrerte" in para.text:
            para.text = "Ansatte, ledere, innleide, varslere og personer omtalt i saker. Identitet, kontakt, arbeidsforhold, logger, saksinnhold og vedlegg. Særlige kategorier bare når kommunen registrerer det lovlig."
        if "Lagringstider" in para.text:
            para.text = "Data lagres i avtaleperioden. Backup rulleres daglig med 30 dagers retensjon. Sletting skjer etter kommunens skriftlige godkjenning ved opphør."
        if "Tekniske og organisatoriske" in para.text:
            para.text = "TLS, tilgangsstyring, logging, daglig backup, kryptert varslingsidentitet, RPO 24 t, RTO 8 t, 4 timers varsling. Se vedlegg 07."
        if "Kontaktperson, personvernkontakt" in para.text:
            para.text = "Kontakt og personvern: Kai Arne Ødegård, post@hmsnova.no, 418 74 010. Sikkerhet døgnkontinuerlig: samme kanal, merkes P1."
    tbl = doc.tables[0]
    rows = [
        ["HMS Nova AS / 937 190 417", "Drift av løsningen", "Norge/EØS", "Databehandleravtale", "post@hmsnova.no"],
        ["Cloudflare, Inc.", "Fillagring R2 og trafikkvern", "EØS, eventuell støtte USA", "DPF/SCC", "Cloudflare"],
        ["Resend", "E-postvarsel", "USA/EØS", "SCC", "Resend"],
        ["OpenAI", "KI-opsjon når bestilt", "USA", "SCC, ingen trening på kundedata", "OpenAI"],
    ]
    for i, row in enumerate(rows, start=1):
        for j, val in enumerate(row):
            tbl.rows[i].cells[j].text = val
    doc.save(dst)
    print("saved", dst.name)


if __name__ == "__main__":
    tilbudsbrev()
    losning()
    plan()
    sla()
    underlev()
    team()
    uu()
    kval()
    sladd()
    fill_ssa()
    fill_dpa()
    print("DONE")
