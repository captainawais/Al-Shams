import type { ID } from "./common";
import type { UnitType } from "@/constants/units";

/**
 * Contracts shared by every trade document (sales invoices, purchase orders,
 * and their returns). Defining them once keeps the line tables, totals panels,
 * and status badges reusable across all four modules.
 */

/** Settlement state of a document. */
export type PaymentStatus = "paid" | "partial" | "unpaid";

/** Lifecycle state of a document. */
export type DocumentStatus = "draft" | "confirmed" | "completed" | "cancelled" | "returned";

/** How a document was settled. */
export type PaymentMode = "cash" | "credit" | "card" | "bank_transfer" | "mixed";

/** A single product line on a trade document. */
export interface DocumentLine {
  id: ID;
  product_id: ID;
  sku: string;
  product_name: string;
  unit: UnitType;
  quantity: number;
  unit_price: number;
  discount: number;
  /** quantity × unit_price − discount, as computed by the backend. */
  line_total: number;
  /** Purchase lines only: how much of this line has already been returned. */
  returned_quantity?: number;
  /** Purchase lines only: how much of this line can still be returned. */
  available_to_return?: number;
}

/** Monetary totals carried by every trade document. */
export interface DocumentTotals {
  subtotal: number;
  discount_total: number;
  tax_amount: number;
  grand_total: number;
  paid_amount: number;
  balance_due: number;
}
