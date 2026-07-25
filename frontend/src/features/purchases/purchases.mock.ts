import { UNIT_TYPES } from "@/constants/units";
import { ApiError } from "@/lib/api/api-error";
import type { Page } from "@/lib/api/types";
import type { MockListParams } from "@/lib/api/mock-store";
import type { ID } from "@/types/common";
import type { DocumentLine } from "@/types/trade";
import { productStore, deriveStatus } from "@/features/products/products.mock";
import type {
  Purchase,
  PurchaseDetail,
  PurchaseDraftInput,
  PurchaseInput,
  PurchaseReceivePayload,
  PurchaseReturn,
  PurchaseReturnInput,
} from "./types";

/** Dev mocks for the purchases module. */

const PURCHASES: Purchase[] = [
  { id: 1, purchase_no: "PO-3390", date: "2026-07-14T09:12:00Z", supplier_id: 1, supplier_name: "Sona Rice Mills", supplier_invoice_no: "SRM-8891", payment_mode: "credit", payment_status: "partial", status: "completed", item_count: 3, warehouse_name: "Main Store", created_by: "Bilal Ahmed", subtotal: 176200, discount_total: 0, tax_amount: 0, grand_total: 176200, paid_amount: 90000, balance_due: 86200 },
  { id: 2, purchase_no: "PO-3389", date: "2026-07-12T14:30:00Z", supplier_id: 2, supplier_name: "Sunridge Foods", supplier_invoice_no: "SF-2231", payment_mode: "cash", payment_status: "paid", status: "completed", item_count: 2, warehouse_name: "Godown A", created_by: "Bilal Ahmed", subtotal: 92300, discount_total: 1300, tax_amount: 0, grand_total: 91000, paid_amount: 91000, balance_due: 0 },
  { id: 3, purchase_no: "PO-3388", date: "2026-07-10T11:05:00Z", supplier_id: 3, supplier_name: "Dalda Foods", supplier_invoice_no: "DF-5567", payment_mode: "credit", payment_status: "unpaid", status: "completed", item_count: 4, warehouse_name: "Main Store", created_by: "Haji Muhammad Shams", subtotal: 111050, discount_total: 0, tax_amount: 0, grand_total: 111050, paid_amount: 0, balance_due: 111050 },
  { id: 4, purchase_no: "PO-3387", date: "2026-07-08T16:20:00Z", supplier_id: 4, supplier_name: "National Foods", supplier_invoice_no: null, payment_mode: "cash", payment_status: "paid", status: "completed", item_count: 5, warehouse_name: "Main Store", created_by: "Bilal Ahmed", subtotal: 38400, discount_total: 0, tax_amount: 0, grand_total: 38400, paid_amount: 38400, balance_due: 0 },
  { id: 5, purchase_no: "PO-3386", date: "2026-07-05T10:45:00Z", supplier_id: 1, supplier_name: "Sona Rice Mills", supplier_invoice_no: "SRM-8790", payment_mode: "bank_transfer", payment_status: "paid", status: "completed", item_count: 2, warehouse_name: "Godown A", created_by: "Haji Muhammad Shams", subtotal: 204000, discount_total: 4000, tax_amount: 0, grand_total: 200000, paid_amount: 200000, balance_due: 0 },
  { id: 6, purchase_no: "PO-3385", date: "2026-07-02T09:00:00Z", supplier_id: 5, supplier_name: "Punjab Daal Traders", supplier_invoice_no: null, payment_mode: "cash", payment_status: "paid", status: "draft", item_count: 1, warehouse_name: "Main Store", created_by: "Bilal Ahmed", subtotal: 24400, discount_total: 0, tax_amount: 0, grand_total: 24400, paid_amount: 24400, balance_due: 0 },
];

const LINES: Record<string, DocumentLine[]> = {
  1: [
    { id: 1, product_id: 1, sku: "RICE-001", product_name: "Sona Basmati Rice", unit: UNIT_TYPES.BAG, quantity: 20, unit_price: 6800, discount: 0, line_total: 136000 },
    { id: 2, product_id: 7, sku: "RICE-LOO", product_name: "Basmati Rice (loose)", unit: UNIT_TYPES.KILOGRAM, quantity: 200, unit_price: 165, discount: 0, line_total: 33000 },
    { id: 3, product_id: 11, sku: "MAAS-25", product_name: "Maash Daal", unit: UNIT_TYPES.BAG, quantity: 1, unit_price: 7200, discount: 0, line_total: 7200 },
  ],
  2: [
    { id: 1, product_id: 2, sku: "ATTA-020", product_name: "Sunridge Chakki Atta 20kg", unit: UNIT_TYPES.BAG, quantity: 40, unit_price: 1980, discount: 1300, line_total: 77900 },
    { id: 2, product_id: 4, sku: "SUG-001", product_name: "White Sugar (loose)", unit: UNIT_TYPES.KILOGRAM, quantity: 95, unit_price: 140, discount: 0, line_total: 13300 },
  ],
};

function fallbackLines(purchase: Purchase): DocumentLine[] {
  return [
    {
      id: 1,
      product_id: 1,
      sku: "RICE-001",
      product_name: "Sona Basmati Rice",
      unit: UNIT_TYPES.BAG,
      quantity: Math.max(1, purchase.item_count),
      unit_price: Math.round(purchase.subtotal / Math.max(1, purchase.item_count)),
      discount: 0,
      line_total: purchase.subtotal,
    },
  ];
}

const RETURNS: PurchaseReturn[] = [
  { id: 1, return_no: "PR-0077", date: "2026-07-05T12:10:00Z", purchase_no: "PO-3386", supplier_name: "Sona Rice Mills", reason: "Moisture damage on arrival", item_count: 2, total_amount: 12600, status: "completed", created_by: "Bilal Ahmed" },
  { id: 2, return_no: "PR-0076", date: "2026-06-28T09:40:00Z", purchase_no: "PO-3371", supplier_name: "Dalda Foods", reason: "Short supply vs bill", item_count: 1, total_amount: 5400, status: "completed", created_by: "Haji Muhammad Shams" },
  { id: 3, return_no: "PR-0075", date: "2026-06-22T15:55:00Z", purchase_no: "PO-3360", supplier_name: "National Foods", reason: "Near expiry stock", item_count: 4, total_amount: 2200, status: "confirmed", created_by: "Bilal Ahmed" },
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

let nextPurchaseNo = 3391;
let nextReturnNo = 78;

/** Cumulative returned quantity per (purchase, product) — mirrors the backend's
 * `available_to_return()` aggregate over prior PurchaseReturnLine rows. */
const RETURNED_QTY: Record<string, number> = {};

function returnedQtyFor(purchaseId: ID, productId: ID): number {
  return RETURNED_QTY[`${purchaseId}:${productId}`] ?? 0;
}

function buildDocumentLines(lines: PurchaseDraftInput["lines"]): DocumentLine[] {
  return lines.map((l, idx) => {
    const product = productStore.raw().find((p) => String(p.id) === String(l.product_id));
    return {
      id: idx + 1,
      product_id: l.product_id,
      sku: product?.sku ?? "",
      product_name: product?.name ?? "Product",
      unit: l.unit,
      quantity: l.quantity,
      unit_price: l.unit_price,
      discount: l.discount,
      line_total: Math.round(Math.max(0, l.quantity * l.unit_price - l.discount)),
    };
  });
}

export const purchasesMock = {
  list(params: MockListParams): Promise<Page<Purchase>> {
    const search = String(params.search ?? "").trim().toLowerCase();
    const rows = PURCHASES.filter((p) => {
      const matchesSearch =
        !search || p.purchase_no.toLowerCase().includes(search) ||
        p.supplier_name.toLowerCase().includes(search) ||
        (p.supplier_invoice_no ?? "").toLowerCase().includes(search);
      const matchesPayment = !params.payment_status || p.payment_status === params.payment_status;
      const matchesStatus = !params.status || p.status === params.status;
      const matchesSupplier = !params.supplier_id || String(p.supplier_id) === String(params.supplier_id);
      return matchesSearch && matchesPayment && matchesStatus && matchesSupplier;
    });
    return delay(paginate(rows, params));
  },

  get(id: ID): Promise<PurchaseDetail> {
    const purchase = PURCHASES.find((p) => String(p.id) === String(id));
    if (!purchase) {
      return Promise.reject(new ApiError({ message: "Purchase not found.", status: 404, code: "not_found" }));
    }
    const lines = (LINES[String(purchase.id)] ?? fallbackLines(purchase)).map((line) => {
      const returned = returnedQtyFor(purchase.id, line.product_id);
      return { ...line, returned_quantity: returned, available_to_return: line.quantity - returned };
    });
    return delay({
      ...purchase,
      lines,
      note: null,
      tax_rate: 0,
    });
  },

  /**
   * Record a purchase and increase stock in the mock product store, mirroring
   * the stock-in the Django backend performs inside a transaction.
   */
  create(input: PurchaseInput): Promise<Purchase> {
    const subtotal = input.lines.reduce((sum, l) => sum + l.quantity * l.unit_price - l.discount, 0);
    const taxable = Math.max(0, subtotal - input.order_discount);
    const taxAmount = Math.round((taxable * input.tax_rate) / 100);
    const grandTotal = Math.round(taxable + taxAmount);

    // Apply stock-in for each line.
    for (const line of input.lines) {
      const product = productStore.raw().find((p) => String(p.id) === String(line.product_id));
      if (!product) continue;
      let delta = line.quantity;
      if (product.base_unit === UNIT_TYPES.BAG && line.unit === UNIT_TYPES.KILOGRAM && product.bag_weight_kg) {
        delta = line.quantity / product.bag_weight_kg;
      }
      product.stock = Math.round((product.stock + delta) * 1000) / 1000;
      product.status = deriveStatus(product.stock, product.min_stock);
    }

    const paid = Math.min(input.paid_amount, grandTotal);
    const purchase: Purchase = {
      id: Date.now(),
      purchase_no: `PO-${nextPurchaseNo++}`,
      date: input.date,
      supplier_id: input.supplier_id,
      supplier_name: "Supplier",
      supplier_invoice_no: input.supplier_invoice_no ?? null,
      payment_mode: input.payment_mode,
      payment_status: paid >= grandTotal ? "paid" : paid > 0 ? "partial" : "unpaid",
      status: "completed",
      item_count: input.lines.length,
      warehouse_name: "Main Store",
      created_by: "You",
      subtotal: Math.round(subtotal),
      discount_total: Math.round(input.order_discount + input.lines.reduce((s, l) => s + l.discount, 0)),
      tax_amount: taxAmount,
      grand_total: grandTotal,
      paid_amount: Math.round(paid),
      balance_due: Math.max(0, Math.round(grandTotal - paid)),
    };
    PURCHASES.unshift(purchase);
    return delay(purchase, 500);
  },

  /** Create a draft PO — priced and line-itemized, posts nothing to stock/ledger yet. */
  createDraft(input: PurchaseDraftInput): Promise<Purchase> {
    const subtotal = input.lines.reduce((sum, l) => sum + l.quantity * l.unit_price - l.discount, 0);
    const taxable = Math.max(0, subtotal - input.order_discount);
    const taxAmount = Math.round((taxable * input.tax_rate) / 100);
    const grandTotal = Math.round(taxable + taxAmount);

    const purchase: Purchase = {
      id: Date.now(),
      purchase_no: `PO-${nextPurchaseNo++}`,
      date: input.date,
      supplier_id: input.supplier_id,
      supplier_name: "Supplier",
      supplier_invoice_no: input.supplier_invoice_no ?? null,
      payment_mode: "credit",
      payment_status: "unpaid",
      status: "draft",
      item_count: input.lines.length,
      warehouse_name: "Main Store",
      created_by: "You",
      subtotal: Math.round(subtotal),
      discount_total: Math.round(input.order_discount + input.lines.reduce((s, l) => s + l.discount, 0)),
      tax_amount: taxAmount,
      grand_total: grandTotal,
      paid_amount: 0,
      balance_due: grandTotal,
    };
    PURCHASES.unshift(purchase);
    LINES[String(purchase.id)] = buildDocumentLines(input.lines);
    return delay(purchase, 500);
  },

  /**
   * Receive a draft PO — posts stock exactly like `create()` would, then marks
   * it completed. Mirrors the backend's `receive_purchase()`.
   */
  receive(id: ID, payload: PurchaseReceivePayload): Promise<PurchaseDetail> {
    const purchase = PURCHASES.find((p) => String(p.id) === String(id));
    if (!purchase) {
      return Promise.reject(new ApiError({ message: "Purchase not found.", status: 404, code: "not_found" }));
    }
    if (purchase.status !== "draft") {
      return Promise.reject(
        new ApiError({
          message: `${purchase.purchase_no} has already been received.`,
          status: 400,
          code: "already_received",
        })
      );
    }

    const lines = LINES[String(purchase.id)] ?? fallbackLines(purchase);
    for (const line of lines) {
      const product = productStore.raw().find((p) => String(p.id) === String(line.product_id));
      if (!product) continue;
      let delta = line.quantity;
      if (product.base_unit === UNIT_TYPES.BAG && line.unit === UNIT_TYPES.KILOGRAM && product.bag_weight_kg) {
        delta = line.quantity / product.bag_weight_kg;
      }
      product.stock = Math.round((product.stock + delta) * 1000) / 1000;
      product.status = deriveStatus(product.stock, product.min_stock);
    }

    const paid = Math.min(payload.paid_amount, purchase.grand_total);
    purchase.paid_amount = Math.round(paid);
    purchase.balance_due = Math.max(0, Math.round(purchase.grand_total - paid));
    purchase.payment_mode = payload.payment_mode;
    purchase.payment_status = paid >= purchase.grand_total ? "paid" : paid > 0 ? "partial" : "unpaid";
    purchase.status = "completed";

    return delay({ ...purchase, lines, note: null, tax_rate: 0 }, 400);
  },

  /** Raise a purchase return — validates against what's still available, then
   * restocks and credits the supplier, mirroring `create_return()` on the backend. */
  createReturn(input: PurchaseReturnInput): Promise<PurchaseReturn> {
    const purchase = PURCHASES.find((p) => String(p.id) === String(input.purchase_id));
    if (!purchase) {
      return Promise.reject(new ApiError({ message: "Purchase not found.", status: 404, code: "not_found" }));
    }
    const lines = LINES[String(purchase.id)] ?? fallbackLines(purchase);

    for (const line of input.lines) {
      const original = lines.find((l) => String(l.product_id) === String(line.product_id));
      const purchasedQty = original?.quantity ?? 0;
      const available = purchasedQty - returnedQtyFor(purchase.id, line.product_id);
      if (line.quantity > available) {
        return Promise.reject(
          new ApiError({
            message: `Cannot return ${line.quantity} — only ${available} is still available to return against ${purchase.purchase_no}.`,
            status: 400,
            code: "exceeds_purchased_quantity",
          })
        );
      }
    }

    let totalAmount = 0;
    for (const line of input.lines) {
      RETURNED_QTY[`${purchase.id}:${line.product_id}`] =
        returnedQtyFor(purchase.id, line.product_id) + line.quantity;
      totalAmount += line.quantity * line.unit_price;

      const product = productStore.raw().find((p) => String(p.id) === String(line.product_id));
      if (product) {
        product.stock = Math.round((product.stock - line.quantity) * 1000) / 1000;
        product.status = deriveStatus(product.stock, product.min_stock);
      }
    }

    const purchaseReturn: PurchaseReturn = {
      id: Date.now(),
      return_no: `PR-${String(nextReturnNo++).padStart(4, "0")}`,
      date: new Date().toISOString(),
      purchase_no: purchase.purchase_no,
      supplier_name: purchase.supplier_name,
      reason: input.reason,
      item_count: input.lines.length,
      total_amount: Math.round(totalAmount),
      status: "completed",
      created_by: "You",
    };
    RETURNS.unshift(purchaseReturn);
    return delay(purchaseReturn, 500);
  },

  listReturns(params: MockListParams): Promise<Page<PurchaseReturn>> {
    const search = String(params.search ?? "").trim().toLowerCase();
    const rows = RETURNS.filter((r) => {
      const matchesSearch =
        !search || r.return_no.toLowerCase().includes(search) ||
        r.purchase_no.toLowerCase().includes(search) || r.supplier_name.toLowerCase().includes(search);
      const matchesStatus = !params.status || r.status === params.status;
      return matchesSearch && matchesStatus;
    });
    return delay(paginate(rows, params));
  },
};
