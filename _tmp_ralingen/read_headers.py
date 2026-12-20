from openpyxl import load_workbook
from pathlib import Path

xlsx = Path(r"C:\Users\kenne\OneDrive\Dokumenter\Anbud oversikt\Rælingen kommune\01_Kravspesifikasjon_DOFFIN_ENDLIG.xlsx")
wb = load_workbook(xlsx)
ws = wb.active
for row in range(1, 8):
    for col in range(1, 6):
        cell = ws.cell(row, col)
        if cell.value is not None:
            print(f"{cell.coordinate}={cell.value!r}")
print("--- comments ---")
for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=5):
    for c in row:
        if c.comment:
            print(c.coordinate, c.comment.text)
print("sheet views", ws.sheet_view)
print("print area", ws.print_area)
