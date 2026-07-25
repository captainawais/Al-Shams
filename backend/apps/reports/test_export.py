"""Tests for CSV/XLSX report export builders."""

from decimal import Decimal

from openpyxl import load_workbook

from apps.reports.export import build_csv, build_xlsx
from apps.reports.registry import ExportColumn, ReportSpec

SPEC = ReportSpec(
    key="test_report",
    label="Test Report",
    service_fn=lambda start, end: [],
    columns=[ExportColumn("Name", "name"), ExportColumn("Revenue", "revenue")],
)

ROWS = [
    {"name": "Sona Basmati Rice", "revenue": Decimal("1234.50")},
    {"name": "Chana Daal", "revenue": Decimal("0")},
]


class TestBuildCsv:
    def test_header_row_matches_spec_columns(self):
        content = build_csv(SPEC, ROWS).decode("utf-8-sig")
        header_line = content.splitlines()[0]
        assert header_line == "Name,Revenue"

    def test_decimal_values_serialize_as_numbers(self):
        content = build_csv(SPEC, ROWS).decode("utf-8-sig")
        lines = content.splitlines()
        assert lines[1] == "Sona Basmati Rice,1234.5"


class TestBuildXlsx:
    def test_sheet_has_header_and_rows(self, tmp_path):
        content = build_xlsx(SPEC, ROWS)
        path = tmp_path / "report.xlsx"
        path.write_bytes(content)

        workbook = load_workbook(path)
        sheet = workbook.active

        assert sheet["A1"].value == "Name"
        assert sheet["B1"].value == "Revenue"
        assert sheet["A2"].value == "Sona Basmati Rice"
        assert sheet["B2"].value == 1234.5
