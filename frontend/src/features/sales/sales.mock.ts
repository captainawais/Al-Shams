import { UNIT_TYPES } from "@/constants/units";
import { ApiError } from "@/lib/api/api-error";
import type { Page } from "@/lib/api/types";
import type { MockListParams } from "@/lib/api/mock-store";
import type { ID } from "@/types/common";
import type { DocumentLine } from "@/types/trade";
import type { Sale, SaleDetail, SalesReturn } from "./types";

/** Dev mocks for the sales module (invoices and credit notes). */

const SALES: Sale[] = [
  { id: 1, invoice_no: "INV-24817", date: "2026-07-14T11:40:00Z", customer_id: 1, customer_name: "Karachi General Store", payment_mode: "credit", payment_status: "partial", status: "completed", item_count: 4, created_by: "Usman Ali", subtotal: 48200, discount_total: 0, tax_amount: 0, grand_total: 48200, paid_amount: 20000, balance_due: 28200 },
  { id: 2, invoice_no: "INV-24816", date: "2026-07-14T10:12:00Z", customer_id: null, customer_name: "Walk-in", payment_mode: "cash", payment_status: "paid", status: "completed", item_count: 2, created_by: "Usman Ali", subtotal: 3450, discount_total: 0, tax_amount: 0, grand_total: 3450, paid_amount: 3450, balance_due: 0 },
  { id: 3, invoice_no: "INV-24815", date: "2026-07-13T17:05:00Z", customer_id: 3, customer_name: "Al-Madina Traders", payment_mode: "credit", payment_status: "unpaid", status: "completed", item_count: 9, created_by: "Bilal Ahmed", subtotal: 126400, discount_total: 2000, tax_amount: 0, grand_total: 124400, paid_amount: 0, balance_due: 124400 },
  { id: 4, invoice_no: "INV-24814", date: "2026-07-13T14:22:00Z", customer_id: null, customer_name: "Walk-in", payment_mode: "cash", payment_status: "paid", status: "completed", item_count: 3, created_by: "Usman Ali", subtotal: 8900, discount_total: 0, tax_amount: 0, grand_total: 8900, paid_amount: 8900, balance_due: 0 },
  { id: 5, invoice_no: "INV-24813", date: "2026-07-12T16:48:00Z", customer_id: 6, customer_name: "Imran Kiryana", payment_mode: "cash", payment_status: "paid", status: "completed", item_count: 5, created_by: "Usman Ali", subtotal: 21750, discount_total: 750, tax_amount: 0, grand_total: 21000, paid_amount: 21000, balance_due: 0 },
  { id: 6, invoice_no: "INV-24812", date: "2026-07-12T09:30:00Z", customer_id: 4, customer_name: "New Sabzi Mandi Shop", payment_mode: "credit", payment_status: "unpaid", status: "completed", item_count: 6, created_by: "Bilal Ahmed", subtotal: 64300, discount_total: 0, tax_amount: 0, grand_total: 64300, paid_amount: 0, balance_due: 64300 },
  { id: 7, invoice_no: "INV-24811", date: "2026-07-11T13:15:00Z", customer_id: null, customer_name: "Walk-in", payment_mode: "card", payment_status: "paid", status: "completed", item_count: 1, created_by: "Usman Ali", subtotal: 6000, discount_total: 0, tax_amount: 0, grand_total: 6000, paid_amount: 6000, balance_due: 0 },
  { id: 8, invoice_no: "INV-24810", date: "2026-07-10T18:02:00Z", customer_id: 1, customer_name: "Karachi General Store", payment_mode: "mixed", payment_status: "paid", status: "completed", item_count: 7, created_by: "Bilal Ahmed", subtotal: 96000, discount_total: 1500, tax_amount: 0, grand_total: 94500, paid_amount: 94500, balance_due: 0 },
  { id: 9, invoice_no: "INV-24809", date: "2026-07-10T11:44:00Z", customer_id: null, customer_name: "Walk-in", payment_mode: "cash", payment_status: "paid", status: "cancelled", item_count: 2, created_by: "Usman Ali", subtotal: 4200, discount_total: 0, tax_amount: 0, grand_total: 4200, paid_amount: 0, balance_due: 0 },
];

/** Representative lines, keyed by invoice id, for the detail view. */
const LINES: Record<string, DocumentLine[]> = {
  1: [
    { id: 1, product_id: 1, sku: "RICE-001", product_name: "Sona Basmati Rice", unit: UNIT_TYPES.BAG, quantity: 4, unit_price: 7600, discount: 0, line_total: 30400 },
    { id: 2, product_id: 2, sku: "ATTA-020", product_name: "Sunridge Chakki Atta 20kg", unit: UNIT_TYPES.BAG, quantity: 6, unit_price: 2300, discount: 0, line_total: 13800 },
    { id: 3, product_id: 4, sku: "SUG-001", product_name: "White Sugar (loose)", unit: UNIT_TYPES.KILOGRAM, quantity: 25, unit_price: 158, discount: 0, line_total: 3950 },
    { id: 4, product_id: 10, sku: "SALT-800", product_name: "National Iodized Salt 800g", unit: UNIT_TYPES.PACKET, quantity: 1, unit_price: 70, discount: 20, line_total: 50 },
  ],
  2: [
    { id: 1, product_id: 12, sku: "MILK-1L", product_name: "Olpers Milk 1L", unit: UNIT_TYPES.PIECE, quantity: 10, unit_price: 290, discount: 0, line_total: 2900 },
    { id: 2, product_id: 10, sku: "SALT-800", product_name: "National Iodized Salt 800g", unit: UNIT_TYPES.PACKET, quantity: 8, unit_price: 70, discount: 10, line_total: 550 },
  ],
};

/** Default lines for invoices without a bespoke breakdown in the mock. */
function fallbackLines(sale: Sale): DocumentLine[] {
  return [
    {
      id: 1,
      product_id: 1,
      sku: "RICE-001",
      product_name: "Sona Basmati Rice",
      unit: UNIT_TYPES.BAG,
      quantity: Math.max(1, sale.item_count),
      unit_price: Math.round(sale.subtotal / Math.max(1, sale.item_count)),
      discount: 0,
      line_total: sale.subtotal,
    },
  ];
}

const RETURNS: SalesReturn[] = [
  { id: 1, return_no: "SR-0091", date: "2026-07-11T14:48:00Z", invoice_no: "INV-24810", customer_name: "Karachi General Store", reason: "Damaged in transit", item_count: 2, total_amount: 18400, status: "completed", created_by: "Bilal Ahmed" },
  { id: 2, return_no: "SR-0090", date: "2026-07-08T10:20:00Z", invoice_no: "INV-24788", customer_name: "Al-Madina Traders", reason: "Wrong item supplied", item_count: 1, total_amount: 7600, status: "completed", created_by: "Usman Ali" },
  { id: 3, return_no: "SR-0089", date: "2026-07-05T16:35:00Z", invoice_no: "INV-24771", customer_name: "Imran Kiryana", reason: "Customer changed mind", item_count: 3, total_amount: 4350, status: "confirmed", created_by: "Usman Ali" },
];

function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function paginate<T>(rows: T[], params: MockListParams): Page<T> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 10);
  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize),
    total: rows.length,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
  };
}

export const salesMock = {
  list(params: MockListParams): Promise<Page<Sale>> {
    const search = String(params.search ?? "").trim().toLowerCase();
    const rows = SALES.filter((s) => {
      const matchesSearch =
        !search || s.invoice_no.toLowerCase().includes(search) || s.customer_name.toLowerCase().includes(search);
      const matchesPayment = !params.payment_status || s.payment_status === params.payment_status;
      const matchesStatus = !params.status || s.status === params.status;
      const matchesCustomer = !params.customer_id || String(s.customer_id) === String(params.customer_id);
      return matchesSearch && matchesPayment && matchesStatus && matchesCustomer;
    });
    return delay(paginate(rows, params));
  },

  get(id: ID): Promise<SaleDetail> {
    const sale = SALES.find((s) => String(s.id) === String(id));
    if (!sale) {
      return Promise.reject(new ApiError({ message: "Invoice not found.", status: 404, code: "not_found" }));
    }
    return delay({
      ...sale,
      lines: LINES[String(sale.id)] ?? fallbackLines(sale),
      note: null,
      tax_rate: 0,
    });
  },

  listReturns(params: MockListParams): Promise<Page<SalesReturn>> {
    const search = String(params.search ?? "").trim().toLowerCase();
    const rows = RETURNS.filter((r) => {
      const matchesSearch =
        !search || r.return_no.toLowerCase().includes(search) ||
        r.invoice_no.toLowerCase().includes(search) || r.customer_name.toLowerCase().includes(search);
      const matchesStatus = !params.status || r.status === params.status;
      return matchesSearch && matchesStatus;
    });
    return delay(paginate(rows, params));
  },
};
