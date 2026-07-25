import type { ID, ISODateString } from "@/types/common";
import type { UnitType } from "@/constants/units";
import type { MockListParams } from "@/lib/api/mock-store";
import type {
  DocumentLine,
  DocumentStatus,
  DocumentTotals,
  PaymentMode,
  PaymentStatus,
} from "@/types/trade";

/** A purchase order / supplier bill summary. */
export interface Purchase extends DocumentTotals {
  id: ID;
  purchase_no: string;
  date: ISODateString;
  supplier_id: ID;
  supplier_name: string;
  /** Supplier's own invoice/bill number, for reconciliation. */
  supplier_invoice_no: string | null;
  payment_mode: PaymentMode;
  payment_status: PaymentStatus;
  status: DocumentStatus;
  item_count: number;
  warehouse_name: string;
  created_by: string;
}

/** A purchase with its lines (detail endpoint). */
export interface PurchaseDetail extends Purchase {
  lines: DocumentLine[];
  note: string | null;
  tax_rate: number;
}

export interface PurchaseFilters extends MockListParams {
  payment_status?: PaymentStatus;
  status?: DocumentStatus;
  supplier_id?: ID;
}

/** Payload for recording a new purchase (stock-in). */
export interface PurchaseInput {
  supplier_id: ID;
  warehouse_id: ID;
  supplier_invoice_no?: string | null;
  date: string;
  lines: Array<{
    product_id: ID;
    unit: UnitType;
    quantity: number;
    unit_price: number;
    discount: number;
  }>;
  order_discount: number;
  tax_rate: number;
  paid_amount: number;
  payment_mode: PaymentMode;
  note?: string | null;
}

/** Payload for creating a draft PO — priced, but nothing posted yet (no payment). */
export type PurchaseDraftInput = Omit<PurchaseInput, "paid_amount" | "payment_mode">;

/** Payload for receiving a draft PO — posts stock and the supplier ledger. */
export interface PurchaseReceivePayload {
  paid_amount: number;
  payment_mode: PaymentMode;
}

/** A purchase return (debit note) against a purchase. */
export interface PurchaseReturn {
  id: ID;
  return_no: string;
  date: ISODateString;
  purchase_no: string;
  supplier_name: string;
  reason: string;
  item_count: number;
  total_amount: number;
  status: DocumentStatus;
  created_by: string;
}

export interface PurchaseReturnFilters extends MockListParams {
  status?: DocumentStatus;
}

/** Payload for raising a new purchase return against a completed purchase. */
export interface PurchaseReturnInput {
  purchase_id: ID;
  reason: string;
  lines: Array<{
    product_id: ID;
    unit: UnitType;
    quantity: number;
    unit_price: number;
  }>;
}
