"""
Report registry — one entry per exportable, tabular report type.

Adding a new report (e.g. `top_customers`, `hourly_sales`) is a new
`ReportSpec` entry here, not a new `ReportsViewSet` method — `views.py`'s
`GET /reports/{key}/` action dispatches generically through this registry,
and `export.py` uses each spec's `columns` to build CSV/XLSX downloads.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date

from apps.reports import services


@dataclass(frozen=True)
class ExportColumn:
    header: str
    key: str


@dataclass(frozen=True)
class ReportSpec:
    key: str
    label: str
    service_fn: Callable[[date, date], list[dict]]
    columns: list[ExportColumn]


REPORTS: dict[str, ReportSpec] = {
    "trend": ReportSpec(
        key="trend",
        label="Sales & Profit Trend",
        service_fn=services.trend,
        columns=[
            ExportColumn("Date", "label"),
            ExportColumn("Sales", "sales"),
            ExportColumn("Purchases", "purchases"),
            ExportColumn("Profit", "profit"),
        ],
    ),
    "categories": ReportSpec(
        key="categories",
        label="Revenue by Category",
        service_fn=services.categories_breakdown,
        columns=[
            ExportColumn("Category", "category"),
            ExportColumn("Revenue", "revenue"),
            ExportColumn("Units", "units"),
        ],
    ),
    "top_products": ReportSpec(
        key="top_products",
        label="Top Selling Products",
        service_fn=services.top_products,
        columns=[
            ExportColumn("Product", "name"),
            ExportColumn("SKU", "sku"),
            ExportColumn("Units sold", "units_sold"),
            ExportColumn("Revenue", "revenue"),
            ExportColumn("Profit", "profit"),
        ],
    ),
    "slow_products": ReportSpec(
        key="slow_products",
        label="Slow Moving Products",
        service_fn=services.slow_products,
        columns=[
            ExportColumn("Product", "name"),
            ExportColumn("SKU", "sku"),
            ExportColumn("Units sold", "units_sold"),
            ExportColumn("Revenue", "revenue"),
            ExportColumn("Profit", "profit"),
        ],
    ),
    "expiry_alerts": ReportSpec(
        key="expiry_alerts",
        label="Expiring Soon",
        service_fn=services.expiry_alerts,
        columns=[
            ExportColumn("Product", "name"),
            ExportColumn("SKU", "sku"),
            ExportColumn("Batch", "batch_number"),
            ExportColumn("Expiry date", "expiry_date"),
            ExportColumn("Days remaining", "days_remaining"),
        ],
    ),
    "top_customers": ReportSpec(
        key="top_customers",
        label="Top Customers",
        service_fn=services.top_customers,
        columns=[
            ExportColumn("Customer", "name"),
            ExportColumn("Customer code", "customer_code"),
            ExportColumn("Revenue", "revenue"),
            ExportColumn("Invoices", "invoice_count"),
        ],
    ),
    "cash_credit_split": ReportSpec(
        key="cash_credit_split",
        label="Cash vs Credit Split",
        service_fn=services.cash_credit_split,
        columns=[
            ExportColumn("Payment mode", "payment_mode"),
            ExportColumn("Total", "total"),
            ExportColumn("Invoices", "invoice_count"),
        ],
    ),
    "tax_summary": ReportSpec(
        key="tax_summary",
        label="Tax Summary",
        service_fn=services.tax_summary,
        columns=[
            ExportColumn("Date", "label"),
            ExportColumn("Sales tax", "sales_tax"),
            ExportColumn("Purchase tax", "purchase_tax"),
        ],
    ),
    "discount_summary": ReportSpec(
        key="discount_summary",
        label="Discount Summary",
        service_fn=services.discount_summary,
        columns=[
            ExportColumn("Date", "label"),
            ExportColumn("Discount given", "discount_total"),
        ],
    ),
    "hourly_sales": ReportSpec(
        key="hourly_sales",
        label="Sales by Hour",
        service_fn=services.hourly_sales,
        columns=[
            ExportColumn("Hour", "label"),
            ExportColumn("Total", "total"),
            ExportColumn("Invoices", "invoice_count"),
        ],
    ),
    "stock_aging": ReportSpec(
        key="stock_aging",
        label="Stock Aging",
        service_fn=services.stock_aging,
        columns=[
            ExportColumn("Product", "product"),
            ExportColumn("SKU", "sku"),
            ExportColumn("Warehouse", "warehouse"),
            ExportColumn("Quantity", "quantity"),
            ExportColumn("Days since movement", "days_since_movement"),
        ],
    ),
    "outstanding_customers": ReportSpec(
        key="outstanding_customers",
        label="Outstanding Customers",
        service_fn=services.outstanding_customers,
        columns=[
            ExportColumn("Customer", "name"),
            ExportColumn("Customer code", "customer_code"),
            ExportColumn("Outstanding balance", "outstanding_balance"),
            ExportColumn("Credit limit", "credit_limit"),
        ],
    ),
    "outstanding_suppliers": ReportSpec(
        key="outstanding_suppliers",
        label="Outstanding Suppliers",
        service_fn=services.outstanding_suppliers,
        columns=[
            ExportColumn("Supplier", "name"),
            ExportColumn("Supplier code", "supplier_code"),
            ExportColumn("Outstanding payable", "outstanding_payable"),
        ],
    ),
    "inactive_customers": ReportSpec(
        key="inactive_customers",
        label="Inactive Customers",
        service_fn=services.inactive_customers,
        columns=[
            ExportColumn("Customer", "name"),
            ExportColumn("Customer code", "customer_code"),
            ExportColumn("Outstanding balance", "outstanding_balance"),
        ],
    ),
    "vip_customers": ReportSpec(
        key="vip_customers",
        label="VIP Customers",
        service_fn=services.vip_customers,
        columns=[
            ExportColumn("Customer", "name"),
            ExportColumn("Customer code", "customer_code"),
            ExportColumn("Outstanding balance", "outstanding_balance"),
            ExportColumn("Credit limit", "credit_limit"),
        ],
    ),
    "purchase_summary_by_supplier": ReportSpec(
        key="purchase_summary_by_supplier",
        label="Purchases by Supplier",
        service_fn=services.purchase_summary_by_supplier,
        columns=[
            ExportColumn("Supplier", "name"),
            ExportColumn("Supplier code", "supplier_code"),
            ExportColumn("Total", "total"),
            ExportColumn("Purchases", "purchase_count"),
        ],
    ),
}
