from pathlib import Path
from docx import Document
from openpyxl import load_workbook

OUT = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\HMS Nova tilbud")

wb = load_workbook(OUT / "01_Kravspesifikasjon_HMS_Nova_besvart.xlsx")
ws = wb.active
ja = 0
for row in range(8, 52):
    if ws.cell(row, 3).value in ("A", "V", "Ø"):
        assert ws.cell(row, 5).value == "Ja", (row, ws.cell(row, 5).value)
        assert ws.cell(row, 6).value, row
        ja += 1
print("krav answered", ja)

wb = load_workbook(OUT / "03_Prisskjema_HMS_Nova.xlsx")
ps = wb["Prisskjema"]
assert ps["B3"].value == "HMS Nova AS"
for row in list(range(7, 17)) + list(range(18, 24)):
    assert ps.cell(row, 5).value is not None, row
    assert ps.cell(row, 8).value, row
assert ps["F7"].value == "=D7*E7"
assert ps["F28"].value == "=SUM(F7:F27)"
ts = wb["Timepriser"]
for row in range(6, 11):
    assert ts.cell(row, 2).value, row
ops = wb["Opsjoner"]
for row in range(6, 15):
    assert ops.cell(row, 8).value == "Ja", row
    assert ops.cell(row, 3).value is not None
print("price ok")

doc = Document(OUT / "05_SSA-L_bilag_HMS_Nova_utfylt.docx")
print("ssa date", [p.text for p in doc.paragraphs if "Planlagt kontraktsinngåelse" in p.text][0])
print("kunde kontakt", doc.tables[5].rows[2].cells[1].text)
print("uke0", doc.tables[2].rows[2].cells[1].text)

# scan Nei as answer
for p in OUT.glob("*.docx"):
    doc = Document(p)
    blob = "\n".join(x.text for x in doc.paragraphs)
    if " Nei" in blob or blob.startswith("Nei"):
        print("Nei in", p.name)
print("files", len(list(OUT.iterdir())))
print("FINAL OK")
