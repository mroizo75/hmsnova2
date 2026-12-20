from pathlib import Path
from shutil import copy2
from zipfile import ZipFile

from openpyxl import load_workbook
from docx import Document

out = Path(r"C:\Users\kenne\OneDrive\Dokumenter\hmsnova2\_tmp_ralingen")

# Copy Fauske files locally in case OneDrive placeholders fail
fauske = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Fauske Kommune Anbud")
local = out / "fauske_copy"
local.mkdir(exist_ok=True)
for p in fauske.iterdir():
    dest = local / p.name
    try:
        copy2(p, dest)
        print("copied", p.name, dest.stat().st_size)
    except Exception as e:
        print("copy fail", p.name, e)

# Try extract remaining Fauske docs
for name in [
    "Vedlegg_relevante_og_sammenlignbare_oppdrag.docx",
    "Vedlegg4_forpliktelseserklaering_kvalitetssystem.docx",
]:
    p = local / name
    try:
        doc = Document(p)
        lines = [f"FILE: {name}"]
        for i, para in enumerate(doc.paragraphs):
            if para.text.strip():
                lines.append(f"[{i}] {para.text}")
        for ti, table in enumerate(doc.tables):
            lines.append(f"\n===== TABLE {ti} =====")
            for ri, row in enumerate(table.rows):
                cells = [c.text.replace("\n", " / ") for c in row.cells]
                lines.append(f"R{ri}: " + " || ".join(cells))
        (out / (Path(name).stem + ".txt")).write_text("\n".join(lines), encoding="utf-8")
        print("extracted", name)
    except Exception as e:
        print("extract fail", name, type(e), e)

# Inspect kravspec fills and comments
xlsx = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\01_Kravspesifikasjon_DOFFIN_ENDLIG.xlsx")
wb = load_workbook(xlsx)
ws = wb.active
print("krav sheet", ws.title, "freeze", ws.freeze_panes)
print("col widths", {k: v.width for k, v in ws.column_dimensions.items()})
print("row heights sample", {i: ws.row_dimensions[i].height for i in range(1, 12)})
for row in range(5, 12):
    for col in range(1, 6):
        cell = ws.cell(row, col)
        fill = None
        if cell.fill and cell.fill.fgColor:
            fill = (cell.fill.patternType, cell.fill.fgColor.rgb if cell.fill.fgColor.rgb else cell.fill.fgColor.theme, cell.fill.fgColor.tint)
        print(f"  {cell.coordinate} fill={fill} font={cell.font.bold} wrap={cell.alignment.wrap_text}")

# Price sheet yellow cells
px = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\03_Prisskjema_DOFFIN_ENDLIG.xlsx")
wb2 = load_workbook(px)
for ws in wb2.worksheets:
    print("\nPRICE SHEET", ws.title)
    for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=ws.max_column):
        for cell in row:
            fill = None
            rgb = None
            if cell.fill and cell.fill.fgColor is not None:
                rgb = getattr(cell.fill.fgColor, "rgb", None) or getattr(cell.fill.fgColor, "theme", None)
                fill = cell.fill.patternType
            if fill and fill != "None":
                print(f"  {cell.coordinate} fill={fill}/{rgb} val={cell.value!r}")

# overview
p = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Anbund 2027 januar.docx")
try:
    copy2(p, local / p.name)
    doc = Document(local / p.name)
    lines = [f"FILE: {p.name}"]
    for i, para in enumerate(doc.paragraphs):
        if para.text.strip():
            lines.append(f"[{i}] {para.text}")
    for ti, table in enumerate(doc.tables):
        lines.append(f"\n===== TABLE {ti} =====")
        for ri, row in enumerate(table.rows):
            cells = [c.text.replace("\n", " / ") for c in row.cells]
            lines.append(f"R{ri}: " + " || ".join(cells))
    (out / "anbud_oversikt.txt").write_text("\n".join(lines), encoding="utf-8")
    print("overview extracted")
except Exception as e:
    print("overview fail", e)
print("DONE")
