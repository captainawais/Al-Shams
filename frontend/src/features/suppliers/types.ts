import type { BaseEntity, ISODateString } from "@/types/common";
import type { PartyLedger } from "@/types/ledger";
import type { MockListParams } from "@/lib/api/mock-store";

export type SupplierStatus = "active" | "inactive" | "blocked";

/** A supplier / vendor the business purchases stock from. */
export interface Supplier extends BaseEntity {
  supplier_code: string;
  name: string;
  business_name: string | null;
  contact_person: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  /** NTN / STRN registration number used on purchase invoices. */
  tax_number: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  /** Positive means the business owes the supplier (payable). */
  outstanding_payable: number;
  /** Agreed settlement window in days. */
  payment_terms_days: number;
  status: SupplierStatus;
  registration_date: ISODateString;
}

export interface SupplierInput {
  name: string;
  business_name?: string | null;
  contact_person?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  tax_number?: string | null;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
  payment_terms_days: number;
}

export interface SupplierFilters extends MockListParams {
  status?: SupplierStatus;
}

/** A supplier's payable ledger (shared PartyLedger contract). */
export type SupplierLedger = PartyLedger;
