import type { ID } from "@/types/common";
import type { UnitType } from "@/constants/units";
import type { DocumentLine } from "@/types/trade";

/** How the sale is settled. */
export type PaymentMethod = "cash" | "card" | "bank_transfer" | "credit";

/** Price tier applied to a line, driven by the selected customer's segment. */
export type PriceTier = "retail" | "wholesale" | "vip";

/**
 * A line in the POS cart (client-side state).
 *
 * `unit` may differ from the product's base unit — e.g. a product tracked in
 * bags can be sold by kilogram. The backend performs the authoritative
 * bag ↔ kg conversion and stock deduction; the frontend only captures intent.
 */
export interface CartLine {
  /** Stable line id (a product can appear twice at different units/prices). */
  lineId: string;
  productId: ID;
  sku: string;
  name: string;
  /** Unit this line is sold in. */
  unit: UnitType;
  /** Product's base tracking unit, for reference. */
  baseUnit: UnitType;
  /** Standard bag weight in kg, when the product is bag-tracked. */
  bagWeightKg: number | null;
  quantity: number;
  /** Effective price actually charged (may be manually overridden). */
  unitPrice: number;
  /** Tier prices already adjusted for this line's unit, so switching the
   *  customer's tier can reprice without re-fetching the product. */
  retailPrice: number;
  wholesalePrice: number;
  /** Only meaningful when Settings → Pricing has VIP pricing enabled. */
  vipPrice: number;
  /** Flat discount amount applied to this line (PKR). */
  discount: number;
  /** Available stock in the base unit, used for soft warnings. */
  availableStock: number;
}

/** Computed monetary summary for the cart. */
export interface CartTotals {
  subtotal: number;
  lineDiscounts: number;
  orderDiscount: number;
  taxAmount: number;
  grandTotal: number;
  itemCount: number;
}

/** A single tender against the sale (supports split payments). */
export interface PaymentSplit {
  method: PaymentMethod;
  amount: number;
  /** Cheque/transaction reference for non-cash tenders. */
  reference?: string | null;
}

/** Request payload posted to the Django POS endpoint. */
export interface PosSaleRequest {
  customer_id: ID | null;
  price_tier: PriceTier;
  lines: Array<{
    product_id: ID;
    unit: UnitType;
    quantity: number;
    unit_price: number;
    discount: number;
  }>;
  order_discount: number;
  tax_rate: number;
  payments: PaymentSplit[];
  note?: string | null;
}

/** Response returned after a successful sale. */
export interface PosSaleResponse {
  id: ID;
  invoice_no: string;
  customer_name: string;
  lines: DocumentLine[];
  subtotal: number;
  discount_total: number;
  tax_amount: number;
  grand_total: number;
  paid_amount: number;
  change_due: number;
  balance_due: number;
  created_at: string;
}
