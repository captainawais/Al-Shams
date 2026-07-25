"""
CSV/XLSX builders for report registry entries.

Both take the same `(spec, rows)` shape — `spec.columns` decides which keys
become which header, in order, so a new registry entry gets exports for free.
"""

from __future__ import annotations

import csv
import io

from openpyxl import Workbook
from openpyxl.utils import get_column_letter

from apps.reports.registry import ReportSpec


def _cell_value(row: dict, key: str):
    value = row.get(key)
    # Decimal objects serialize fine in CSV but openpyxl rejects them outright
    # — normalize to float for numbers. Lists (e.g. tags/aliases) aren't a
    # spreadsheet cell type either, so flatten to a comma-joined string.
    from decimal import Decimal

    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, list):
        return ", ".join(str(v) for v in value)
    return value


def build_csv(spec: ReportSpec, rows: list[dict]) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([col.header for col in spec.columns])
    for row in rows:
        writer.writerow([_cell_value(row, col.key) for col in spec.columns])
    return buffer.getvalue().encode("utf-8-sig")  # BOM so Excel renders Urdu text correctly


def _write_sheet(sheet, columns: list, rows: list[dict]) -> None:
    for col_idx, col in enumerate(columns, start=1):
        sheet.cell(row=1, column=col_idx, value=col.header)
    for row_idx, row in enumerate(rows, start=2):
        for col_idx, col in enumerate(columns, start=1):
            sheet.cell(row=row_idx, column=col_idx, value=_cell_value(row, col.key))
    for col_idx in range(1, len(columns) + 1):
        sheet.column_dimensions[get_column_letter(col_idx)].width = 20


def build_xlsx(spec: ReportSpec, rows: list[dict]) -> bytes:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = spec.label[:31]  # Excel's sheet-name length limit
    _write_sheet(sheet, spec.columns, rows)
    buffer = io.BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def build_multi_sheet_xlsx(sheets: list[tuple[str, list, list[dict]]]) -> bytes:
    """
    One workbook, one sheet per `(label, columns, rows)` entry — used for the
    whole-business "Export All Data" download, where each business entity
    (Products, Customers, ...) gets its own tab.
    """
    workbook = Workbook()
    workbook.remove(workbook.active)
    for label, columns, rows in sheets:
        sheet = workbook.create_sheet(title=label[:31])
        _write_sheet(sheet, columns, rows)
    buffer = io.BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()
