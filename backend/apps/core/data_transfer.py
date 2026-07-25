"""
Universal data export/import — download the whole business catalog and
customer/supplier list as one Excel workbook, and bring it (or a compatible
CSV) back in.

Deliberately not a general "any spreadsheet from any other software" mapper —
that is a much larger project. This is a fixed-header importer matching this
app's *own* export format (the same pattern already used for report exports),
so switching from a previous export, or bulk-editing in Excel and re-importing,
never loses data and never bypasses the serializers' own validation rules.
"""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass, field

from openpyxl import load_workbook
from rest_framework.serializers import Serializer

from apps.reports.export import build_multi_sheet_xlsx
from apps.reports.registry import ExportColumn


@dataclass
class RowError:
    row: int
    errors: dict


@dataclass
class ImportResult:
    created: int = 0
    errors: list[RowError] = field(default_factory=list)

    @property
    def total(self) -> int:
        return self.created + len(self.errors)


def parse_uploaded_spreadsheet(file) -> list[dict]:
    """Read an uploaded .csv or .xlsx into a list of header-keyed row dicts."""
    name = (getattr(file, "name", "") or "").lower()

    if name.endswith(".xlsx"):
        workbook = load_workbook(file, read_only=True, data_only=True)
        sheet = workbook.active
        rows_iter = sheet.iter_rows(values_only=True)
        headers = [str(h).strip() if h is not None else "" for h in next(rows_iter, [])]
        rows = []
        for raw_row in rows_iter:
            if all(v is None for v in raw_row):
                continue
            rows.append({headers[i]: raw_row[i] for i in range(len(headers)) if i < len(raw_row)})
        return rows

    # Anything else is treated as CSV — decode utf-8-sig to strip Excel's BOM.
    text = file.read().decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(text)))


def _clean_row(row: dict) -> dict:
    """Drop blank/None cells so optional fields left empty in the sheet don't
    get submitted as an empty string where the serializer expects a real
    value or nothing at all (e.g. an optional foreign key)."""
    cleaned = {}
    for key, value in row.items():
        if value is None:
            continue
        if isinstance(value, str) and value.strip() == "":
            continue
        cleaned[key] = value
    return cleaned


def _split_list_field(rows: list[dict], field_name: str) -> list[dict]:
    """The export flattens list fields (aliases/tags) to a comma-joined
    string for spreadsheet display; split them back into a list before the
    serializer sees them, since that's the shape it actually expects."""
    result = []
    for row in rows:
        row = dict(row)
        value = row.get(field_name)
        if isinstance(value, str) and value.strip():
            row[field_name] = [v.strip() for v in value.split(",") if v.strip()]
        elif value is None or value == "":
            row.pop(field_name, None)
        result.append(row)
    return result


def import_rows(
    rows: list[dict], serializer_class: type[Serializer], *, context: dict | None = None
) -> ImportResult:
    """
    Run every row through the entity's own serializer — the same validation
    and business rules a real API create() call would enforce — and commit
    only the rows that pass. One bad row never blocks the rest of the file.
    """
    result = ImportResult()
    for index, raw_row in enumerate(rows, start=2):  # row 1 is the header
        row = _clean_row(raw_row)
        serializer = serializer_class(data=row, context=context or {})
        if serializer.is_valid():
            serializer.save()
            result.created += 1
        else:
            result.errors.append(RowError(row=index, errors=serializer.errors))
    return result


# Column sets mirror each serializer's writable fields exactly, so a row
# read back from the export always round-trips cleanly through import.
PRODUCT_COLUMNS = [
    ExportColumn("sku", "sku"),
    ExportColumn("name", "name"),
    ExportColumn("name_ur", "name_ur"),
    ExportColumn("aliases", "aliases"),
    ExportColumn("barcode", "barcode"),
    ExportColumn("category_id", "category_id"),
    ExportColumn("category_name", "category_name"),
    ExportColumn("brand_id", "brand_id"),
    ExportColumn("brand_name", "brand_name"),
    ExportColumn("supplier_id", "supplier_id"),
    ExportColumn("base_unit", "base_unit"),
    ExportColumn("bag_weight_kg", "bag_weight_kg"),
    ExportColumn("purchase_price", "purchase_price"),
    ExportColumn("wholesale_price", "wholesale_price"),
    ExportColumn("retail_price", "retail_price"),
    ExportColumn("vip_price", "vip_price"),
    ExportColumn("dealer_price", "dealer_price"),
    ExportColumn("min_stock", "min_stock"),
    ExportColumn("max_stock", "max_stock"),
    ExportColumn("reorder_level", "reorder_level"),
    ExportColumn("expiry_date", "expiry_date"),
    ExportColumn("batch_number", "batch_number"),
]

CATEGORY_COLUMNS = [
    ExportColumn("id", "id"),
    ExportColumn("name", "name"),
    ExportColumn("name_ur", "name_ur"),
    ExportColumn("parent_id", "parent_id"),
    ExportColumn("sort_order", "sort_order"),
]

BRAND_COLUMNS = [
    ExportColumn("id", "id"),
    ExportColumn("name", "name"),
    ExportColumn("name_ur", "name_ur"),
    ExportColumn("sort_order", "sort_order"),
]

CUSTOMER_COLUMNS = [
    ExportColumn("customer_code", "customer_code"),
    ExportColumn("customer_type", "customer_type"),
    ExportColumn("segment", "segment"),
    ExportColumn("name", "name"),
    ExportColumn("business_name", "business_name"),
    ExportColumn("phone", "phone"),
    ExportColumn("whatsapp", "whatsapp"),
    ExportColumn("email", "email"),
    ExportColumn("cnic", "cnic"),
    ExportColumn("address", "address"),
    ExportColumn("city", "city"),
    ExportColumn("credit_limit", "credit_limit"),
    ExportColumn("outstanding_balance", "outstanding_balance"),
    ExportColumn("tags", "tags"),
    ExportColumn("status", "status"),
    ExportColumn("blocked_reason", "blocked_reason"),
    ExportColumn("notes", "notes"),
]

SUPPLIER_COLUMNS = [
    ExportColumn("supplier_code", "supplier_code"),
    ExportColumn("name", "name"),
    ExportColumn("business_name", "business_name"),
    ExportColumn("contact_person", "contact_person"),
    ExportColumn("phone", "phone"),
    ExportColumn("whatsapp", "whatsapp"),
    ExportColumn("email", "email"),
    ExportColumn("tax_number", "tax_number"),
    ExportColumn("address", "address"),
    ExportColumn("city", "city"),
    ExportColumn("outstanding_payable", "outstanding_payable"),
    ExportColumn("payment_terms_days", "payment_terms_days"),
    ExportColumn("status", "status"),
    ExportColumn("notes", "notes"),
]

INVENTORY_COLUMNS = [
    ExportColumn("sku", "sku"),
    ExportColumn("product_name", "product_name"),
    ExportColumn("warehouse", "warehouse"),
    ExportColumn("quantity", "quantity"),
    ExportColumn("status", "status"),
]


def import_products(rows: list[dict], *, request=None) -> ImportResult:
    from apps.catalog.serializers import ProductSerializer

    rows = _split_list_field(rows, "aliases")
    return import_rows(rows, ProductSerializer, context={"request": request})


def import_customers(rows: list[dict], *, request=None) -> ImportResult:
    from apps.parties.serializers import CustomerSerializer

    rows = _split_list_field(rows, "tags")
    return import_rows(rows, CustomerSerializer, context={"request": request})


def export_all_data() -> bytes:
    """One workbook: Products, Categories, Brands, Customers, Suppliers, and
    a read-only Inventory snapshot — everything needed to rebuild the
    catalog and party list on another installation, or in a spreadsheet."""
    from apps.catalog.models import Brand, Category, Product
    from apps.catalog.serializers import BrandSerializer, CategorySerializer, ProductSerializer
    from apps.inventory.models import Stock
    from apps.parties.models import Customer, Supplier
    from apps.parties.serializers import CustomerSerializer, SupplierSerializer

    products = ProductSerializer(Product.objects.select_related("category", "brand"), many=True).data
    categories = CategorySerializer(Category.objects.all(), many=True).data
    brands = BrandSerializer(Brand.objects.all(), many=True).data
    customers = CustomerSerializer(Customer.objects.all(), many=True).data
    suppliers = SupplierSerializer(Supplier.objects.all(), many=True).data
    inventory = [
        {
            "sku": s.product.sku,
            "product_name": s.product.name,
            "warehouse": s.warehouse.name,
            "quantity": s.quantity,
            "status": s.status,
        }
        for s in Stock.objects.select_related("product", "warehouse").all()
    ]

    return build_multi_sheet_xlsx([
        ("Products", PRODUCT_COLUMNS, products),
        ("Categories", CATEGORY_COLUMNS, categories),
        ("Brands", BRAND_COLUMNS, brands),
        ("Customers", CUSTOMER_COLUMNS, customers),
        ("Suppliers", SUPPLIER_COLUMNS, suppliers),
        ("Inventory Snapshot", INVENTORY_COLUMNS, inventory),
    ])
