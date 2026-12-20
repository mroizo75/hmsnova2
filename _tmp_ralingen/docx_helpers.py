from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


NAVY = RGBColor(0x1F, 0x4E, 0x78)


def new_doc() -> Document:
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)
    style._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
    return doc


def h(doc: Document, text: str, level: int = 1) -> None:
    p = doc.add_heading(text, level=level)
    for run in p.runs:
        run.font.color.rgb = NAVY


def p(doc: Document, text: str, bold: bool = False) -> None:
    para = doc.add_paragraph()
    run = para.add_run(text)
    run.bold = bold
    para.paragraph_format.space_after = Pt(8)


def bullets(doc: Document, items: list[str]) -> None:
    for item in items:
        doc.add_paragraph(item, style="List Bullet")


def table(doc: Document, headers: list[str], rows: list[list[str]]) -> None:
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = "Table Grid"
    for i, header in enumerate(headers):
        cell = t.rows[0].cells[i]
        cell.text = header
        for run in cell.paragraphs[0].runs:
            run.bold = True
    for r_i, row in enumerate(rows, start=1):
        for c_i, value in enumerate(row):
            t.rows[r_i].cells[c_i].text = value
    doc.add_paragraph()


def cover(doc: Document, title: str, subtitle: str) -> None:
    t = doc.add_paragraph()
    t.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r = t.add_run("HMS Nova AS")
    r.bold = True
    r.font.size = Pt(14)
    r.font.color.rgb = NAVY
    h(doc, title, 1)
    p(doc, subtitle)
    p(doc, "Tilbud til Rælingen kommune – digitalt kvalitets- og internkontrollsystem")
    p(doc, "Doffin 2026-118218  |  Tilbudsfrist 05.01.2027 kl. 12:00  |  Org.nr. 937 190 417")
