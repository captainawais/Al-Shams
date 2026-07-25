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
  logo_thumbnail_url: string | null;
  /** Header line printed at the top of every receipt. */
  receipt_header: string | null;
  /** Footer line printed at the bottom of every receipt. */
  receipt_footer: string | null;
  currency: string;
  locale: string;
  /** Blank means "use the ISO-code-driven Intl.NumberFormat default". */
  currency_symbol: string;
  currency_position: "before" | "after";
  decimal_places: number;
  thousands_separator: string;
}

/** Document numbering prefixes — only affect records created after a change. */
export interface NumberingPrefixes {
  invoice_prefix: string;
  purchase_prefix: string;
  customer_prefix: string;
  supplier_prefix: string;
}

/** Notification category toggles, keyed by backend `NotificationType` values. */
export type NotificationToggles = Record<string, boolean>;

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

/**
 * Which pricing tiers this business uses. Retail is always available (it's
 * the fallback price everywhere); wholesale and VIP are opt-in so a
 * retail-only shop is never forced to enter or see prices it doesn't use.
 */
export interface PricingConfiguration {
  enable_wholesale_pricing: boolean;
  enable_vip_pricing: boolean;
}

/**
 * Outbound SMTP configuration for password-reset/OTP mail. A blank
 * `smtp_host` means "use the software's built-in default" — on a desktop
 * install that default doesn't actually reach anywhere, so an Owner who
 * wants recovery email delivered needs to fill this in once.
 */
export interface EmailSettings {
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;
  /** Whether a password is currently stored — the actual value is never sent back. */
  smtp_password_set: boolean;
  smtp_use_tls: boolean;
  smtp_from_email: string;
}

/** Response from a logo upload — the usual settings document plus an optional, non-blocking warning. */
export interface LogoUploadResponse extends Settings {
  warning: string | null;
}

export type ImportEntity = "products" | "customers";

/** Result of a bulk data import — how many rows succeeded, and why any failed. */
export interface ImportResult {
  created: number;
  total: number;
  errors: Array<{ row: number; errors: Record<string, string[]> }>;
}

/** The full settings payload. */
export interface Settings {
  company: CompanyProfile;
  printer: PrinterSettings;
  preferences: BusinessPreferences;
  backup: BackupSettings;
  pricing: PricingConfiguration;
  numbering: NumberingPrefixes;
  notifications: { toggles: NotificationToggles };
  email: EmailSettings;
}

/** Read-only database diagnostics for Settings → About. */
export interface DatabaseInfo {
  engine: string;
  size_bytes: number | null;
  django_version: string;
  migrations_up_to_date: boolean;
  pending_migrations: number;
}
