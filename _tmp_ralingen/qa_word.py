from pathlib import Path
from docx import Document

OUT = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\HMS Nova tilbud")

for name in [
    "05_SSA-L_bilag_HMS_Nova_utfylt.docx",
    "06_Databehandleravtale_HMS_Nova_utfylt.docx",
    "00_Tilbudsbrev_HMS_Nova.docx",
]:
    doc = Document(OUT / name)
    print("\n==========", name, "==========")
    for i, para in enumerate(doc.paragraphs):
        if para.text.strip():
            print(f"[{i}] {para.text}")
    for ti, table in enumerate(doc.tables):
        print(f"--- TABLE {ti} ---")
        for ri, row in enumerate(table.rows):
            cells = [c.text.replace("\n", " / ") for c in row.cells]
            print(f"R{ri}: " + " || ".join(cells))
