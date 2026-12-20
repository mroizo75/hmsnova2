from pathlib import Path

from docx import Document
from openpyxl import load_workbook

out = Path(r"C:\Users\kenne\OneDrive\Dokumenter\hmsnova2\_tmp_ralingen")
out.mkdir(exist_ok=True)


def dump_xlsx(xlsx: Path, dest: Path) -> None:
    wb = load_workbook(xlsx, data_only=False)
    lines = [f"FILE: {xlsx.name}", f"SHEETS: {wb.sheetnames}"]
    for ws in wb.worksheets:
        lines.append(
            f"\n===== SHEET: {ws.title} dims={ws.dimensions} max_row={ws.max_row} max_col={ws.max_column} ====="
        )
        if ws.merged_cells.ranges:
            lines.append("MERGED: " + ", ".join(str(r) for r in ws.merged_cells.ranges))
        for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=ws.max_column):
            vals = []
            for c in row:
                if c.value is not None:
                    vals.append(f"{c.coordinate}={c.value!r}")
            if vals:
                lines.append(" | ".join(vals))
        if ws.data_validations:
            for dv in ws.data_validations.dataValidation:
                lines.append(
                    f"VALIDATION {dv.sqref}: type={dv.type} formula1={dv.formula1} formula2={dv.formula2}"
                )
    dest.write_text("\n".join(lines), encoding="utf-8")
    print("wrote", dest.name, "sheets", wb.sheetnames)


def dump_docx(docx_path: Path, dest: Path) -> None:
    doc = Document(docx_path)
    lines = [
        f"FILE: {docx_path.name}",
        f"PARAS: {len(doc.paragraphs)} TABLES: {len(doc.tables)}",
        "\n===== PARAGRAPHS =====",
    ]
    for i, p in enumerate(doc.paragraphs):
        style = p.style.name if p.style else ""
        text = p.text
        if text.strip() or style.startswith("Heading"):
            lines.append(f"[{i}|{style}] {text}")
    for ti, table in enumerate(doc.tables):
        lines.append(
            f"\n===== TABLE {ti} rows={len(table.rows)} cols={len(table.columns)} ====="
        )
        for ri, row in enumerate(table.rows):
            cells = [c.text.replace("\n", " / ") for c in row.cells]
            lines.append(f"R{ri}: " + " || ".join(cells))
    dest.write_text("\n".join(lines), encoding="utf-8")
    print("wrote", dest.name, "paras", len(doc.paragraphs), "tables", len(doc.tables))


ralingen = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune")
for xlsx in sorted(ralingen.glob("*.xlsx")):
    dump_xlsx(xlsx, out / (xlsx.stem + ".txt"))
for docx_path in sorted(ralingen.glob("*.docx")):
    dump_docx(docx_path, out / (docx_path.stem + ".txt"))

fauske = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Fauske Kommune Anbud")
dump_xlsx(fauske / "Vedlegg2_Prisskjema_HMS_Nova_prisforslag.xlsx", out / "fauske_pris.txt")
for name in [
    "Vedlegg1_kravspesifikasjon_HMS_Nova_besvart.docx",
    "Vedlegg_relevante_og_sammenlignbare_oppdrag.docx",
    "Vedlegg4_forpliktelseserklaering_kvalitetssystem.docx",
]:
    dump_docx(fauske / name, out / (Path(name).stem + ".txt"))

dump_docx(
    Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Anbund 2027 januar.docx"),
    out / "anbud_oversikt.txt",
)
print("DONE")
