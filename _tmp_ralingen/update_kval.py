from pathlib import Path
from docx import Document
from docx_helpers import bullets, cover, h, new_doc, p

OUT = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\HMS Nova tilbud")
doc = new_doc()
cover(doc, "Kvalifikasjon", "ESPD-støtte og etterspurt dokumentasjon")
p(doc, "HMS Nova AS, org.nr. 937 190 417, leverer ESPD i KGV som foreløpig dokumentasjon.")
h(doc, "Registrering", 2)
p(doc, "Selskapet er registrert i Enhetsregisteret og Foretaksregisteret. Firmaattest lastes ned fra Brønnøysundregistrene og legges ved i KGV.")
h(doc, "Økonomisk kapasitet", 2)
p(doc, "Skatteattest for org.nr. 937 190 417 og kredittvurdering legges ved i KGV. Selskapet er registrert i Merverdiavgiftsregisteret.")
h(doc, "Relevant erfaring", 2)
p(doc, "HMS Nova er en skybasert løsning for dokumentstyring, avvik, tiltak, risiko og internkontroll, levert til norske virksomheter. Inntil tre sammenlignbare leveranser med kontaktperson oppgis i KGV sammen med ESPD.")
h(doc, "Implementering og migrering", 2)
p(doc, "Metode, nøkkelroller og plan står i vedlegg 04 og 09. Prosjektleder er Kenneth Kristiansen. Kontraktsansvarlig er Kai Arne Ødegård.")
h(doc, "Sikkerhetsstyring", 2)
p(doc, "Dokumentert styring tilsvarende ISO/IEC 27001 står i vedlegg 07.")
p(doc, "Vedlegg som lastes opp i KGV i tillegg til denne tilbudspakken: ESPD, firmaattest, skatteattest og referanseliste.")
doc.save(OUT / "11_Kvalifikasjon_HMS_Nova.docx")
print("updated qualification")
