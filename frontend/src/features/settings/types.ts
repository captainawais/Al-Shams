import type { ISODateString } from "@/types/common";

/** Company identity used on invoices, receipts, and reports. */
export interface CompanyProfile {
  name: string;
  legal_name: string | null;
  business_type: string | null;
  /** NTN / STRN for tax invoices. */
  tax_number: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  logo_url: string | null;
  /** Header line printed at the top of every receipt. */
  receipt_header: string | null;
  /** Footer line printed at the bottom of every receipt. */
  receipt_footer: string | null;
  currency: string;
  locale: string;
}

/** Paper width of the receipt printer, in millimetres. */
export type ReceiptWidth = "58mm" | "80mm" | "a4";

/** Printing and receipt template preferences. */
export interface PrinterSettings {
  receipt_width: ReceiptWidth;
  /** Print automatically after a POS sale completes. */
  auto_print: boolean;
  print_logo: boolean;
  print_tax_number: boolean;
  /** Copies produced per sale (original + duplicate). */
  copies: number;
}

/** Business rules that shape POS and invoicing behaviour. */
export interface BusinessPreferences {
  /** Default sales tax percentage applied at the POS. */
  default_tax_rate: number;
  /** Allow selling below the recorded purchase price. */
  allow_below_cost: boolean;
  /** Block POS credit sales that would exceed a customer's credit limit. */
  enforce_credit_limit: boolean;
  /** Show a warning when a sale would take stock negative. */
  warn_negative_stock: boolean;
  /** Days after which an unpaid invoice is considered overdue. */
  overdue_after_days: number;
}

/** Automatic backup configuration. */
export interface BackupSettings {
  auto_backup_enabled: boolean;
  frequency: "daily" | "weekly" | "monthly";
  /** How many historical backups to retain. */
  retention_count: number;
  last_backup_at: ISODateString | null;
}

/** A single backup that can be downloaded or restored. */
export interface BackupRecord {
  id: string;
  created_at: ISODateString;
  size_bytes: number;
  kind: "automatic" | "manual";
}

/** The full settings payload. */
export interface Settings {
  company: CompanyProfile;
  printer: PrinterSettings;
  preferences: BusinessPreferences;
  backup: BackupSettings;
}
