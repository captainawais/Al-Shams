import type { ID, ISODateString } from "@/types/common";
import type { MockListParams } from "@/lib/api/mock-store";
import type {
  DocumentLine,
  DocumentStatus,
  DocumentTotals,
  PaymentMode,
  PaymentStatus,
} from "@/types/trade";

/** A sales invoice summary as returned by the list endpoint. */
export interface Sale extends DocumentTotals {
  id: ID;
  invoice_no: string;
  date: ISODateString;
  customer_id: ID | null;
  customer_name: string;
  payment_mode: PaymentMode;
  payment_status: PaymentStatus;
  status: DocumentStatus;
  item_count: number;
  created_by: string;
}

/** A sales invoice with its lines (detail endpoint). */
export interface SaleDetail extends Sale {
  lines: DocumentLine[];
  note: string | null;
  tax_rate: number;
}

export interface SaleFilters extends MockListParams {
  payment_status?: PaymentStatus;
  status?: DocumentStatus;
  customer_id?: ID;
}

/** A sales return (credit note) against an invoice. */
export interface SalesReturn {
  id: ID;
  return_no: string;
  date: ISODateString;
  /** The invoice being returned against. */
  invoice_no: string;
  customer_name: string;
  reason: string;
  item_count: number;
  total_amount: number;
  status: DocumentStatus;
  created_by: string;
}

export interface SalesReturnFilters extends MockListParams {
  status?: DocumentStatus;
}
