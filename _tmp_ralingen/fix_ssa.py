from pathlib import Path
from shutil import copy2

from docx import Document

src = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\05_SSA-L_bilag_DOFFIN_ENDLIG.docx")
dst = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\HMS Nova tilbud\05_SSA-L_bilag_HMS_Nova_utfylt.docx")

# Recreate from original to avoid leftover bad replacements, then fill precisely.
copy2(src, dst)
doc = Document(dst)

def set_para_contains(substr: str, new: str) -> None:
    for para in doc.paragraphs:
        if substr in para.text:
            para.text = new
            return
    raise SystemExit(f"missing paragraph: {substr}")

set_para_contains("[FYLL INN VED KONTRAKTSINNGÅELSE]", "Leverandør: HMS Nova AS, org.nr. 937 190 417")
set_para_contains(
    "Produktnavn, versjon/tjenestenavn",
    "HMS Nova, skytjeneste i nettleser. Drift på egen VPS i EØS/Norge. Filer i Cloudflare R2. Hovedkomponenter: dokumentstyring, avvik, varsling, tiltak, rapportering, API, Entra ID og Elements-overføring.",
)
set_para_contains(
    "Henvisning til leverandørens utfylte",
    "Se 01_Kravspesifikasjon_HMS_Nova_besvart.xlsx og 02_Losningsbeskrivelse_HMS_Nova.docx. Alle A-krav tilbys med Ja.",
)
set_para_contains(
    "Beskriv Entra ID, API, Elements",
    "SSO og brukerløp mot Entra ID. REST-API med kommunenøkkel. Elements-overføring med metadata, kvittering og feillogg. Kommunen gir tilgang til Entra og Elements.",
)
set_para_contains(
    "Beskriv sertifiseringer, kryptering",
    "Tiltak tilsvarende ISO/IEC 27001. TLS, daglig backup, RPO 24 t, RTO 8 t. Logging og 4 timers varsling. Se vedlegg 07 og 08.",
)
set_para_contains(
    "Beskriv migreringsmetode",
    "Kartlegging, mapping, testmigrering, avviksrapport, godkjenning og produksjon. Opplæring på norsk. Se vedlegg 09.",
)
set_para_contains(
    "List kvaliteter/merverdier",
    "Bindende merverdi: rollebasert startside, dokumentlivsløp med lesebekreftelse, mobil avviksmelding, sporbar saksflyt, dashbord med Excel-eksport, kommunens egen konfigurasjon, API, migreringsmetode, norsk opplæring og fem gevinstområder i vedlegg 02.",
)
set_para_contains(
    "List hvilke Ø-krav som tilbys",
    "O5–O7 og O9 inngår i B1 til pris 0. O1–O4 og O8 er opsjoner etter prisskjemaet og blir kontraktsplikt bare ved skriftlig bestilling.",
)

t0 = doc.tables[0]
t0.rows[5].cells[1].text = "HMS Nova AS"
t0.rows[6].cells[1].text = "937 190 417"
t0.rows[7].cells[1].text = "Kai Arne Ødegård, daglig leder, post@hmsnova.no, 418 74 010"

t2 = doc.tables[2]
t2.rows[3].cells[1].text = "Uke 2–4 / mars 2027"
t2.rows[4].cells[1].text = "Uke 4–7 / mars–april 2027"
t2.rows[5].cells[1].text = "Uke 5–8 / april 2027"
t2.rows[6].cells[1].text = "Uke 7–8 / april 2027"
t2.rows[7].cells[1].text = "Uke 9 / mai 2027"
t2.rows[8].cells[1].text = "Uke 10 / mai 2027"
t2.rows[9].cells[1].text = "Uke 11 / ca. 17.05.2027"

t5 = doc.tables[5]
t5.rows[1].cells[1].text = "Kai Arne Ødegård, daglig leder"
t5.rows[3].cells[1].text = "Kenneth Kristiansen, prosjektleder, kenneth@kksas.no, 99 11 29 16"
t5.rows[4].cells[1].text = "418 74 010 / post@hmsnova.no, merkes P1"

t7 = doc.tables[7]
rows = [
    ["Cloudflare, Inc.", "R2 og trafikkvern", "https://www.cloudflare.com/terms/", "Fillagring", "0"],
    ["Resend", "E-postvarsel", "https://resend.com/legal", "E-postadresse og varseltekst", "0"],
    ["OpenAI", "KI-opsjon", "https://openai.com/policies", "Bare når KI er bestilt", "0 i basis"],
    ["Microsoft", "Entra ID", "Kommunens avtale med Microsoft", "Kommunens tenant", "0"],
]
for i, row in enumerate(rows, start=1):
    for j, val in enumerate(row):
        t7.rows[i].cells[j].text = val

t8 = doc.tables[8]
t8.rows[1].cells[1].text = "Kai Arne Ødegård"
t8.rows[2].cells[1].text = "Daglig leder"
t8.rows[3].cells[1].text = "Elektronisk signatur ved tildeling"

doc.save(dst)

# verify
doc = Document(dst)
print("TABLE0")
for i, row in enumerate(doc.tables[0].rows):
    print(i, row.cells[0].text, "||", row.cells[1].text)
print("TABLE2")
for i, row in enumerate(doc.tables[2].rows):
    print(i, [c.text for c in row.cells])
print("TABLE5")
for i, row in enumerate(doc.tables[5].rows):
    print(i, row.cells[0].text, "||", row.cells[1].text)
print("placeholders left:")
blob = "\n".join(p.text for p in doc.paragraphs)
for tbl in doc.tables:
    for row in tbl.rows:
        for cell in row.cells:
            blob += "\n" + cell.text
for needle in ["[FYLL", "[Fyll", "[LEVERAND", "[Leverandør", "[Navn, rolle"]:
    if needle in blob:
        print("FOUND", needle)
print("done")
