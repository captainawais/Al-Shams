/**
 * Client-side mirror of the backend's report registry (`apps/reports/registry.py`).
 *
 * Only the label + column list is duplicated here — purely for rendering a
 * generic table and export filenames. The aggregation itself always comes
 * from the server; nothing here computes a number.
 */

export interface RegistryColumn {
  header: string;
  key: string;
}

export interface RegistryReportDef {
  key: string;
  label: string;
  columns: RegistryColumn[];
}

export const REGISTRY_REPORTS: RegistryReportDef[] = [
  {
    key: "top_customers",
    label: "Top Customers",
    columns: [
      { header: "Customer", key: "name" },
      { header: "Customer code", key: "customer_code" },
      { header: "Revenue", key: "revenue" },
      { header: "Invoices", key: "invoice_count" },
    ],
  },
  {
    key: "cash_credit_split",
    label: "Cash vs Credit Split",
    columns: [
      { header: "Payment mode", key: "payment_mode" },
      { header: "Total", key: "total" },
      { header: "Invoices", key: "invoice_count" },
    ],
  },
  {
    key: "tax_summary",
    label: "Tax Summary",
    columns: [
      { header: "Date", key: "label" },
      { header: "Sales tax", key: "sales_tax" },
      { header: "Purchase tax", key: "purchase_tax" },
    ],
  },
  {
    key: "discount_summary",
    label: "Discount Summary",
    columns: [
      { header: "Date", key: "label" },
      { header: "Discount given", key: "discount_total" },
    ],
  },
  {
    key: "hourly_sales",
    label: "Sales by Hour",
    columns: [
      { header: "Hour", key: "label" },
      { header: "Total", key: "total" },
      { header: "Invoices", key: "invoice_count" },
    ],
  },
  {
    key: "stock_aging",
    label: "Stock Aging",
    columns: [
      { header: "Product", key: "product" },
      { header: "SKU", key: "sku" },
      { header: "Warehouse", key: "warehouse" },
      { header: "Quantity", key: "quantity" },
      { header: "Days since movement", key: "days_since_movement" },
    ],
  },
  {
    key: "expiry_alerts",
    label: "Expiring Soon",
    columns: [
      { header: "Product", key: "name" },
      { header: "SKU", key: "sku" },
      { header: "Batch", key: "batch_number" },
      { header: "Expiry date", key: "expiry_date" },
      { header: "Days remaining", key: "days_remaining" },
    ],
  },
  {
    key: "outstanding_customers",
    label: "Outstanding Customers",
    columns: [
      { header: "Customer", key: "name" },
      { header: "Customer code", key: "customer_code" },
      { header: "Outstanding balance", key: "outstanding_balance" },
      { header: "Credit limit", key: "credit_limit" },
    ],
  },
  {
    key: "outstanding_suppliers",
    label: "Outstanding Suppliers",
    columns: [
      { header: "Supplier", key: "name" },
      { header: "Supplier code", key: "supplier_code" },
      { header: "Outstanding payable", key: "outstanding_payable" },
    ],
  },
  {
    key: "inactive_customers",
    label: "Inactive Customers",
    columns: [
      { header: "Customer", key: "name" },
      { header: "Customer code", key: "customer_code" },
      { header: "Outstanding balance", key: "outstanding_balance" },
    ],
  },
  {
    key: "vip_customers",
    label: "VIP Customers",
    columns: [
      { header: "Customer", key: "name" },
      { header: "Customer code", key: "customer_code" },
      { header: "Outstanding balance", key: "outstanding_balance" },
      { header: "Credit limit", key: "credit_limit" },
    ],
  },
  {
    key: "purchase_summary_by_supplier",
    label: "Purchases by Supplier",
    columns: [
      { header: "Supplier", key: "name" },
      { header: "Supplier code", key: "supplier_code" },
      { header: "Total", key: "total" },
      { header: "Purchases", key: "purchase_count" },
    ],
  },
];
