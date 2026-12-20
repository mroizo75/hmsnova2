from pathlib import Path

from docx import Document
from openpyxl import load_workbook

OUT = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\HMS Nova tilbud")

print("=== FILES ===")
for p in sorted(OUT.iterdir()):
    print(p.name, p.stat().st_size)

print("\n=== KRAVSPEC ===")
wb = load_workbook(OUT / "01_Kravspesifikasjon_HMS_Nova_besvart.xlsx")
ws = wb.active
empty_e = []
empty_f = []
nei = []
for row in range(8, 52):
    krav = ws.cell(row, 1).value
    typ = ws.cell(row, 3).value
    e = ws.cell(row, 5).value
    f = ws.cell(row, 6).value
    if typ in ("A", "V", "Ø") or (isinstance(krav, str) and krav[:1].isdigit()) or isinstance(krav, (int, float)):
        if e != "Ja":
            empty_e.append((row, krav, e))
        if not f:
            empty_f.append((row, krav))
        blob = f"{e} {f}".lower()
        if "nei" in blob.split() or str(e).strip().lower() == "nei":
            nei.append((row, krav, e, f))
        print(f"{krav} {typ} E={e} F={(str(f)[:70] + '...') if f else None}")
print("empty E", empty_e)
print("empty F", empty_f)
print("nei hits", nei)

print("\n=== PRICE ===")
wb = load_workbook(OUT / "03_Prisskjema_HMS_Nova.xlsx", data_only=False)
ps = wb["Prisskjema"]
print("B3", ps["B3"].value)
print("A31", ps["A31"].value[:120] if ps["A31"].value else None)
for row in list(range(7, 17)) + list(range(18, 24)):
    print(ps.cell(row, 1).value, "E", ps.cell(row, 5).value, "F", ps.cell(row, 6).value, "H", (ps.cell(row, 8).value or "")[:60])
print("C formulas", ps["E25"].value, ps["E26"].value, ps["E27"].value, ps["F28"].value)
ts = wb["Timepriser"]
for row in range(6, 11):
    print("time", ts.cell(row, 1).value, [ts.cell(row, c).value for c in range(2, 9)])
ops = wb["Opsjoner"]
for row in range(6, 15):
    print("ops", ops.cell(row, 1).value, [ops.cell(row, c).value for c in range(3, 9)])

print("\n=== WORD PLACEHOLDERS / NEI ===")
for p in sorted(OUT.glob("*.docx")):
    doc = Document(p)
    texts = [para.text for para in doc.paragraphs]
    for tbl in doc.tables:
        for row in tbl.rows:
            for cell in row.cells:
                texts.append(cell.text)
    blob = "\n".join(texts)
    flags = []
    for needle in ["[FYLL", "[Fyll", "[LEVERAND", "[Leverand", "FYLL INN", "Nei", "nei.", "Tilbys ikke"]:
        if needle in blob:
            flags.append(needle)
    print(p.name, "flags", flags, "chars", len(blob))
    if flags:
        for line in blob.splitlines():
            if any(n in line for n in flags):
                print("   ", line[:200])
