import { apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { round2 } from "./utils/cart-math";
import type { PosSaleRequest, PosSaleResponse } from "./types";

/**
 * POS service. `checkout` posts the completed cart to Django, which is
 * responsible for the authoritative pricing, bag↔kg stock conversion, ledger
 * postings, and invoice numbering.
 */

/** Dev mock: echoes back a plausible invoice so the UI flow is demoable. */
let mockInvoiceSeq = 24818;

function mockCheckout(payload: PosSaleRequest): Promise<PosSaleResponse> {
  const subtotal = round2(
    payload.lines.reduce((sum, l) => sum + l.quantity * l.unit_price - l.discount, 0)
  );
  const taxable = Math.max(0, round2(subtotal - payload.order_discount));
  const taxAmount = round2((taxable * payload.tax_rate) / 100);
  const grandTotal = round2(taxable + taxAmount);
  const paid = round2(payload.payments.reduce((s, p) => s + p.amount, 0));
  const isCredit = payload.payments.some((p) => p.method === "credit");

  return new Promise((resolve) =>
    setTimeout(
      () =>
        resolve({
          id: mockInvoiceSeq,
          invoice_no: `INV-${mockInvoiceSeq++}`,
          customer_name: payload.customer_id ? "Customer" : "Walk-in",
          lines: payload.lines.map((l, i) => ({
            id: i,
            product_id: l.product_id,
            sku: "",
            product_name: `Item ${l.product_id}`,
            unit: l.unit,
            quantity: l.quantity,
            unit_price: l.unit_price,
            discount: l.discount,
            line_total: round2(l.quantity * l.unit_price - l.discount),
          })),
          subtotal,
          discount_total: round2(payload.order_discount + payload.lines.reduce((s, l) => s + l.discount, 0)),
          tax_amount: taxAmount,
          grand_total: grandTotal,
          paid_amount: paid,
          change_due: isCredit ? 0 : Math.max(0, round2(paid - grandTotal)),
          balance_due: Math.max(0, round2(grandTotal - paid)),
          created_at: new Date().toISOString(),
        }),
      600
    )
  );
}

export const posService = {
  checkout(payload: PosSaleRequest): Promise<PosSaleResponse> {
    if (env.useMocks) return mockCheckout(payload);
    return apiPost<PosSaleResponse>(endpoints.sales.pos, payload);
  },
};
