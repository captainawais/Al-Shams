import type { BaseEntity, ISODateString } from "@/types/common";
import type { PartyLedger } from "@/types/ledger";
import type { MockListParams } from "@/lib/api/mock-store";

/** Distinguishes quick walk-in buyers from permanent, ledgered customers. */
export type CustomerType = "walk_in" | "regular";

/** Commercial segment used for pricing, campaigns, and reporting. */
export type CustomerSegment = "retail" | "wholesale" | "vip" | "credit";

export type CustomerStatus = "active" | "inactive" | "blocked";

/** A customer profile. Regular customers carry a full ledger; walk-ins are minimal. */
export interface Customer extends BaseEntity {
  /** Human-friendly code, e.g. "CUST-0042". */
  customer_code: string;
  customer_type: CustomerType;
  segment: CustomerSegment;
  name: string;
  business_name: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  cnic: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  credit_limit: number;
  /** Positive means the customer owes the business (receivable). */
  outstanding_balance: number;
  status: CustomerStatus;
  /** Free-form labels (VIP, Late Payment, ...) — additive on top of `segment`. */
  tags: string[];
  /** Why this customer was blocked — set alongside status="blocked". */
  blocked_reason: string | null;
  avatar_url: string | null;
  registration_date: ISODateString;
}

/** Aggregate figures for the customer profile/analytics panel. */
export interface CustomerSummary {
  total_purchases: number;
  total_paid: number;
  invoice_count: number;
  average_sale: number;
  last_purchase_date: string | null;
  last_payment_date: ISODateString | null;
  outstanding_balance: number;
}

/** Create/update payload (mirrors the DRF serializer). */
export interface CustomerInput {
  customer_type: CustomerType;
  segment: CustomerSegment;
  name: string;
  business_name?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  cnic?: string | null;
  address?: string | null;
  city?: string | null;
  credit_limit: number;
  notes?: string | null;
  tags?: string[];
  status?: CustomerStatus;
  blocked_reason?: string | null;
}

export interface CustomerFilters extends MockListParams {
  customer_type?: CustomerType;
  segment?: CustomerSegment;
  status?: CustomerStatus;
}

/**
 * A customer's receivable ledger. Uses the shared PartyLedger contract so the
 * same table/summary components serve customers and suppliers.
 */
export type CustomerLedger = PartyLedger;
