from copy import copy
from pathlib import Path
from shutil import copy2

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

SRC = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune")
OUT = SRC / "HMS Nova tilbud"
OUT.mkdir(exist_ok=True)

ANSWERS = {
    8: "Ja. HMS Nova er én felles SaaS-løsning for styrende dokumenter, rutiner, avvik, uønskede hendelser, småskader, varsling, tiltak og rapportering. Felles pålogging, organisasjon, roller og navigasjon. Se vedlegg 02 punkt 1.1.",
    9: "Ja. A-kravene leveres produksjonsklart senest ved produksjonssetting. Entra ID-livssyklus, Elements-overføring og arkivering av utvalgte avvik ferdigstilles i etableringsfasen og inngår i prisen. Ingen A-krav baseres på senere veikart. Se vedlegg 02 punkt 1.2 og implementeringsplanen.",
    10: "Ja. Brukergrensesnitt, support og standard brukerdokumentasjon er på norsk (bokmål). Nynorsk kan velges i grensesnittet. Support gis på norsk.",
    11: "Ja. Nett- og mobilgrensesnitt utvikles mot EN 301 549 og WCAG 2.1 AA. Samsvarserklæring og oversikt over kjente avvik med utbedringsplan følger vedlegg 10. Avvik som påvirker A-krav lukkes før produksjonssetting.",
    12: "Ja. Ansatte finner gjeldende dokument, bekrefter lesing og melder avvik fra PC, nettbrett og mobil i få steg. Startsiden er rollebasert. Demonstreres i scenario 1–3. Se vedlegg 02 punkt 1.5.",
    14: "Ja. SSO mot Microsoft Entra ID med OpenID Connect. Bruker opprettes ved første innlogging. Avdeling, stilling og leder hentes fra Entra. Full livssyklus for opprettelse, endring, deaktivering og grupper via SCIM/Graph ferdigstilles i etableringen og inngår i A4 uten tillegg. Se vedlegg 02 punkt 2.1.",
    15: "Ja. Rollebasert tilgang etter minste privilegium. Egne roller for leder, avviksbehandler, administrator, verneombud og varslingsmottak. Varslings-, personal- og sikkerhetssensitive saker skjermes. Identitet i varsling krypteres. Tilgang til skjermet sak logges. Se vedlegg 02 punkt 2.2.",
    16: "Ja. Innlogging, administrative handlinger, endring, sletting og tilgang til skjermede saker logges med hvem, hva, objekt og tidspunkt. Kommunens administrator søker i aktivitetsloggen. Logger kan eksporteres. Oppbevaring avtales, standard 24 måneder for sikkerhetslogg. Se vedlegg 02 punkt 2.3.",
    17: "Ja. TLS under overføring. Database og filer på egen VPS med daglig backup. Sensitive identitetsfelt krypteres. Dokumentert sårbarhets-, hendelses-, backup- og kontinuitetsstyring tilsvarende ISO/IEC 27001 vedlegges. RPO 24 timer, RTO 8 timer. Se vedlegg 07.",
    18: "Ja. Kritiske hendelser som kan berøre kommunens data varsles uten ugrunnet opphold og senest innen 4 timer etter bekreftet hendelse. Døgnkontinuerlig sikkerhetskontakt. Varselet inneholder omfang, berørte data, tiltak og neste status. Se vedlegg 07.",
    19: "Ja. HMS Nova AS inngår kommunens databehandleravtale. Behandlingssteder og underdatabehandlere står i vedlegg 06 og 08. Data brukes ikke til generell KI-trening. KI er av til kommunen bestiller opsjonen.",
    21: "Ja. Dokumentert REST-API med JSON for lesing og skriving av avvik, dokumentmetadata, tiltak og relaterte data. Autentisering med API-nøkkel utstedt til kommunen. Ordinær bruk inngår i B4/B1. Ratebegrensning og nøkkelbytte inngår. Se vedlegg 02 punkt 3.1.",
    22: "Ja. Arkivpliktig dokumentasjon overføres til Elements eller tilsvarende framtidig sak/arkiv med metadata, kvittering, feillogg og ny sending. Integrasjonen etableres i prosjektet og er produksjonsklar ved produksjonssetting. Inngår i A5. Se vedlegg 02 punkt 3.2.",
    23: "Ja. Integrasjon mot Visma Profil, Moava, Aidn og Famac tilbys som opsjon O1–O4. HMS Nova etablerer mapping og API-kobling når fagsystemet har dokumentert grensesnitt og kommunen gir tilgang. Forvaltning prises årlig i opsjonsarket.",
    24: "Ja. Kommunen eier egne data. Administrator eksporterer data, dokumenter, vedlegg, metadata og historikk i Excel, JSON/CSV og originalfiler når som helst, uten leverandørlåsing. Eksport ved opphør er kostnadsfri. Se vedlegg 02 punkt 3.4.",
    26: "Ja. Felles struktur for rutiner, prosedyrer og styrende dokumenter med opprettelse, redigering, versjon, godkjenning, publisering, revisjon, arkivering og utfasing. Kommunen konfigurerer maler, mapper, metadata, roller og revisjonsintervall. Demonstreres i scenario 1. Se vedlegg 02 punkt 4.1.",
    27: "Ja. Dokumentet har eier, godkjenner, status og revisjonsdato. Varsel sendes før og ved utløpt revisjonsfrist. Ansvar kan flyttes når noen slutter. Demonstreres i scenario 1. Se vedlegg 02 punkt 4.2.",
    28: "Ja. Søk i tittel, metadata og innhold innenfor brukerens tilgang. Felles og lokale dokumenter vises i sammenheng. Lesebekreftelse kan kreves per versjon, med oppfølging av hvem som har lest. Demonstreres i scenario 1. Se vedlegg 02 punkt 4.3.",
    29: "Ja. Avvik knyttes til relevant rutine eller dokument. Koblingen vises på saken og brukes som grunnlag for revisjon. Åpne avvik mot dokumentet synliggjøres for dokumenteier. Demonstreres i scenario 3. Se vedlegg 02 punkt 4.4.",
    31: "Ja. Avvik, uønskede hendelser og småskader registreres fra PC, nettbrett og mobil med kategori, alvorlighet, fritekst, bilde og vedlegg. Melder ser status. Demonstreres i scenario 2. Se vedlegg 02 punkt 5.1.",
    32: "Ja. Flyten dekker mottak, tildeling, frist, tiltak, dialog, eskalering, lukking og gjenåpning. Historikk er sporbar. Demonstreres i scenario 3. Se vedlegg 02 punkt 5.2.",
    33: "Ja. Dashbord og rapporter for type, enhet, alvorlighet, status, frist, tiltak og utvikling over tid, per enhet og samlet. Filtrering og eksport til Excel. CSV leveres i samme eksportløp. Demonstreres i scenario 4. Se vedlegg 02 punkt 5.3.",
    34: "Ja. Kommunen konfigurerer kategorier, alvorlighet, roller og tilgang per organisatorisk område. Skjemaet viser relevante valg for enhet og hendelsestype. Demonstreres i scenario 2 og 5. Se vedlegg 02 punkt 5.4.",
    35: "Ja. Kommunen styrer hvilke avvik som overføres til Elements, med dokumentasjon og metadata, kvittering og feilhåndtering. Produksjonsklart ved produksjonssetting, sammen med krav 3.2. Se vedlegg 02 punkt 5.5.",
    37: "Ja. Avtalte data, dokumenter, versjoner, metadata, historikk, aktive saker og rettighetsgrupper migreres fra Compilo. Kommunen bestiller uttrekk. Kjente begrensninger avstemmes mot faktisk uttrekk og føres i avviksrapport. Se vedlegg 02 punkt 6.1.",
    38: "Ja. Metode med kartlegging, mapping, testmigrering, datakvalitet, historikk, avviksrapport, kommunens godkjenning og produksjonsmigrering. Pris i A3. Tidsplan i implementeringsplanen. Demonstreres i scenario 6. Se vedlegg 02 punkt 6.2.",
    39: "Ja. Ingenting slettes i Compilo før kommunen skriftlig har godkjent migrering, arkivering eller lovlig kassasjon. Feil og avviste objekter står i avviksrapporten. Se vedlegg 02 punkt 6.3.",
    40: "Ja. Opplæring på norsk for administrator, superbruker, leder og ansatt. Digital og stedlig/Teams. Norsk materiell oppdateres ved endring. Oppstartsopplæring inngår i A7 og A8. Se vedlegg 02 punkt 6.4.",
    41: "Ja. Implementeringsplan fra uke 0 til fire uker etter produksjonssetting følger vedlegg 04, med aktivitet, milepæl, ansvar, avhengighet og akseptansekriterium.",
    42: "Ja. Minst 99,9 % månedlig tilgjengelighet. P1-respons 30 minutter og status minst hver time. Norsk support arbeidsdager 08:00–16:00. SLA med målemetode, unntak, alvorlighet og eskalering i vedlegg 07.",
    43: "Ja. Ved opphør bistår HMS Nova med fullstendig datauttak og overgang. Estimert 10–20 timer innenfor avtalt bistand. Sletting dokumenteres etter kommunens skriftlige godkjenning. Selve standard eksporten er kostnadsfri. Se vedlegg 02 punkt 6.7.",
    44: "Ja. Fem gevinstområder er beskrevet i vedlegg 02 punkt 6.8: kortere dokumentfinning, raskere avviksmelding, bedre revisjonsoppfølging, styringsinformasjon og kontrollert arkiv. KI er opsjon og inngår ikke i kvalitetsgrunnlaget med mindre det er merket.",
    46: "Ja. Digitale sjekklister med ansvar, frist, varsling og rapportering inngår i løsningen. Opsjon O5 prises til 0 fordi funksjonen inngår i B1.",
    47: "Ja. Årshjul og handlingsplaner med oppgaver, ansvar, frister og status inngår. Opsjon O6 prises til 0 fordi funksjonen inngår i B1.",
    48: "Ja. Prosessregister med styrende prosesser, hovedprosesser og støtteprosesser, koblet til dokument, avvik og risiko. Interaktiv visning inngår. Opsjon O7 prises til 0.",
    49: "Ja. KI-støtte for utkast, strukturering, forslag til tiltak og tale-til-tekst tilbys som opsjon O8. Kan deaktiveres, er sporbar og følger brukerens tilgang. Kundedata brukes ikke til trening. Ingen automatiserte avgjørelser. Modell: OpenAI via HMS Nova, kun når KI er slått på.",
    51: "Ja. Juridisk register og kobling mellom lovkrav, rutine og oppfølging inngår. HMS Nova oppdaterer standard innhold. Kommunen eier lokale vurderinger. Opsjon O9 prises til 0.",
}

# Fill kravspec
src_krav = SRC / "01_Kravspesifikasjon_DOFFIN_ENDLIG.xlsx"
dst_krav = OUT / "01_Kravspesifikasjon_HMS_Nova_besvart.xlsx"
copy2(src_krav, dst_krav)
wb = load_workbook(dst_krav)
ws = wb.active

header_fill = PatternFill("solid", fgColor="1F4E78")
header_font = Font(bold=True, color="FFFFFF")
answer_fill = PatternFill("solid", fgColor="FFF2CC")
wrap = Alignment(wrap_text=True, vertical="top")
thin = Border(
    left=Side(style="thin", color="B0B0B0"),
    right=Side(style="thin", color="B0B0B0"),
    top=Side(style="thin", color="B0B0B0"),
    bottom=Side(style="thin", color="B0B0B0"),
)

ws["F5"] = "Leverandørens besvarelse"
ws["F5"].fill = header_fill
ws["F5"].font = header_font
ws["F5"].alignment = wrap
ws["F6"] = "Beskrivelse / henvisning"
ws["F6"].fill = header_fill
ws["F6"].font = header_font
ws["F6"].alignment = wrap
ws.column_dimensions["F"].width = 78

for row, text in ANSWERS.items():
    ws.cell(row, 5).value = "Ja"
    ws.cell(row, 5).fill = answer_fill
    ws.cell(row, 5).alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
    ws.cell(row, 6).value = text
    ws.cell(row, 6).fill = answer_fill
    ws.cell(row, 6).alignment = wrap
    ws.cell(row, 6).border = thin
    ws.row_dimensions[row].height = 72

ws.print_area = "A1:F53"
ws.auto_filter.ref = None
wb.save(dst_krav)
print("saved", dst_krav)

# Fill price
src_pris = SRC / "03_Prisskjema_DOFFIN_ENDLIG.xlsx"
dst_pris = OUT / "03_Prisskjema_HMS_Nova.xlsx"
copy2(src_pris, dst_pris)
wb = load_workbook(dst_pris)

ps = wb["Prisskjema"]
ps["B3"] = "HMS Nova AS"
prices = {
    7: (48000, "Prosjektledelse, oppstart, statusmøter og etableringsstyring for hele innføringen."),
    8: (52000, "Oppsett av organisasjon, roller, kategorier, dokumentstruktur, varsler og arbeidsflyt for Rælingen kommune."),
    9: (89000, "Kartlegging, mapping, testmigrering, avviksrapport og produksjonsmigrering fra Compilo. Kommunen bestiller uttrekk."),
    10: (29000, "SSO og livssyklus for brukere og grupper mot kommunens Entra ID, inkludert ferdigstilling av SCIM/Graph i etableringen."),
    11: (79000, "Etablering, test og produksjonssetting av overføring til Elements, inkludert arkivering av utvalgte avvik."),
    12: (18000, "Sikkerhetsoppsett, logging, personvern, databehandleravtale og gjennomgang av behandlingssteder."),
    13: (32000, "Opplæring av administratorer og superbrukere, inkludert norsk materiell."),
    14: (24000, "Opplæring og materiell for ledere og øvrige brukere ved oppstart."),
    15: (19000, "Produksjonssetting og stabilisering i minimum fire uker."),
    16: (0, "Ingen andre nødvendige engangskostnader. 0 fordi ytelsen inngår i A1–A9."),
    18: (186000, "Fast årspris for hele Rælingen kommune, ubegrenset antall brukere. Dokumentstyring, avvik, varsling, tiltak og rapportering."),
    19: (0, "0 fordi drift, forvaltning, vedlikehold og ordinære oppgraderinger inngår i B1."),
    20: (42000, "Support og SLA etter krav 6.6, inkludert 99,9 % tilgjengelighet og P1-respons."),
    21: (0, "0 fordi API-tilgang og ordinær integrasjonsforvaltning inngår i B1."),
    22: (0, "0 fordi lagring, sikkerhetskopi og sikkerhetslogging i standardomfang inngår i B1."),
    23: (0, "Ingen andre nødvendige årlige kostnader. 0 fordi ytelsen inngår i B1 og B3."),
}
for row, (price, comment) in prices.items():
    ps.cell(row, 5).value = price
    ps.cell(row, 8).value = comment

ps["A31"] = (
    "Alle priser er i NOK ekskl. mva. Fast årspris gjelder hele Rælingen kommune uten brukertak. "
    "A-krav, Entra ID-livssyklus, Elements-overføring, migrering fra Compilo, opplæring, API, lagring og standard eksport inngår i oppgitte poster. "
    "Poster satt til 0 er inkludert i annen oppgitt pris, jf. kommentarfeltet. "
    "Opsjoner O1–O9 inngår ikke i evalueringsprisen. KI inngår ikke i basisleveransen. "
    "Reise i ordinært oppdrag i Akershus inngår. Timepriser gjelder bare skriftlig bestilt tilleggsarbeid. "
    "Ingen prisforbehold."
)

ts = wb["Timepriser"]
time_rows = {
    6: (1490, "1 time", "Inkludert", "Inkludert i timepris ved oppdrag i Akershus", 2235, 2980, "Prosjektledelse og seniorrådgivning."),
    7: (1390, "1 time", "Inkludert", "Inkludert i timepris ved oppdrag i Akershus", 2085, 2780, "Integrasjon, Entra ID, Elements og teknisk feilsøk."),
    8: (1290, "1 time", "Inkludert", "Inkludert i timepris ved oppdrag i Akershus", 1935, 2580, "Konfigurasjon, migreringsstøtte og opplæring."),
    9: (1490, "1 time", "Inkludert", "Ikke aktuelt, utvikling skjer uten utreise", 2235, 2980, "Utvikling utover basisleveransen, kun etter skriftlig bestilling."),
    10: (1290, "1 time", "Inkludert", "Inkludert i timepris ved oppdrag i Akershus", 1935, 2580, "Annen rådgivning. Samme sats som funksjonell konsulent."),
}
for row, vals in time_rows.items():
    for col, val in enumerate(vals, start=2):
        ts.cell(row, col).value = val

ops = wb["Opsjoner"]
options = {
    6: (45000, 9000, "Per integrasjon mot Visma Profil", "Krever dokumentert API/eksport fra Visma Profil og kommunens tilgang.", "8–12 uker fra bestilling og tilgang", "Ja"),
    7: (39000, 9000, "Per integrasjon mot Moava", "Krever dokumentert grensesnitt og kommunens tilgang.", "8–12 uker fra bestilling og tilgang", "Ja"),
    8: (45000, 9000, "Per integrasjon mot Aidn", "Krever dokumentert grensesnitt og kommunens tilgang.", "8–12 uker fra bestilling og tilgang", "Ja"),
    9: (45000, 9000, "Per integrasjon mot Famac", "Krever dokumentert grensesnitt og kommunens tilgang.", "8–12 uker fra bestilling og tilgang", "Ja"),
    10: (0, 0, "Inkludert i B1. Hele kommunen.", "Ingen tillegg. Tilgjengelig ved produksjonssetting.", "Ved produksjonssetting", "Ja"),
    11: (0, 0, "Inkludert i B1. Hele kommunen.", "Ingen tillegg. Tilgjengelig ved produksjonssetting.", "Ved produksjonssetting", "Ja"),
    12: (0, 0, "Inkludert i B1. Prosessregister med koblinger.", "Ingen tillegg. Tilgjengelig ved produksjonssetting.", "Ved produksjonssetting", "Ja"),
    13: (
        12000,
        18000,
        "Hele kommunen. Inkluderer aktivering, personvernoppsett, logging og ordinær bruk uten fast kvote for vanlig saksbehandling. Modellkostnad inngår i årsprisen.",
        "KI-utkast til avvik, tiltak, risiko og tale-til-tekst. Kan slås av. Ingen trening på kommunens data. Overskridelse ved ekstraordinært volum varsles før tillegg; ordinær bruk gir ikke tillegg. 0 kr per kall innenfor ordinær bruk.",
        "2–4 uker fra skriftlig bestilling og godkjent databehandling",
        "Ja",
    ),
    14: (0, 0, "Inkludert i B1. Juridisk register og oppfølging.", "Ingen tillegg. Tilgjengelig ved produksjonssetting.", "Ved produksjonssetting", "Ja"),
}
for row, vals in options.items():
    for col, val in enumerate(vals, start=3):
        ops.cell(row, col).value = val

wb.save(dst_pris)
print("saved", dst_pris)

# sanity totals
engang = sum(prices[r][0] for r in range(7, 17))
aar = sum(prices[r][0] for r in range(18, 24)) * 4
timer = 120 * 1490 + 160 * 1390 + 120 * 1290
print("engang", engang, "aar4", aar, "timer", timer, "eval", engang + aar + timer)
