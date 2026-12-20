from pathlib import Path
from docx import Document

dst = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\HMS Nova tilbud\05_SSA-L_bilag_HMS_Nova_utfylt.docx")
doc = Document(dst)
for para in doc.paragraphs:
    if para.text.startswith("Planlagt kontraktsinngåelse"):
        para.text = "Planlagt kontraktsinngåelse: 12. februar 2027 | Planlagt uke 0: 1. mars 2027"
        print("updated header dates")
t2 = doc.tables[2]
t2.rows[1].cells[1].text = "12.02.2027"
t2.rows[2].cells[1].text = "01.03.2027"
doc.save(dst)
print("saved")
