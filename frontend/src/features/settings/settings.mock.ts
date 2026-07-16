import type { BackupRecord, Settings } from "./types";

/** Dev mock for settings — a single in-memory document, as the API will return. */

let current: Settings = {
  company: {
    name: "Al Shams Traders",
    legal_name: "Al Shams Traders (Pvt) Ltd",
    business_type: "Grocery Wholesale",
    tax_number: "3456789-1",
    phone: "+92 300 1234567",
    whatsapp: "+92 300 1234567",
    email: "info@alshams.pk",
    address: "Shop 4, Jodia Bazar",
    city: "Karachi",
    logo_url: null,
    receipt_header: null,
    receipt_footer: "Thank you for your business! Goods once sold are returnable within 3 days with receipt.",
    currency: "PKR",
    locale: "en-US",
  },
  printer: {
    receipt_width: "80mm",
    auto_print: false,
    print_logo: true,
    print_tax_number: true,
    copies: 1,
  },
  preferences: {
    default_tax_rate: 0,
    allow_below_cost: false,
    enforce_credit_limit: true,
    warn_negative_stock: true,
    overdue_after_days: 30,
  },
  backup: {
    auto_backup_enabled: true,
    frequency: "daily",
    retention_count: 14,
    last_backup_at: "2026-07-15T02:00:00Z",
  },
};

const BACKUPS: BackupRecord[] = [
  { id: "bk-20260715", created_at: "2026-07-15T02:00:00Z", size_bytes: 18_842_112, kind: "automatic" },
  { id: "bk-20260714", created_at: "2026-07-14T02:00:00Z", size_bytes: 18_611_904, kind: "automatic" },
  { id: "bk-20260713m", created_at: "2026-07-13T16:22:00Z", size_bytes: 18_402_560, kind: "manual" },
  { id: "bk-20260713", created_at: "2026-07-13T02:00:00Z", size_bytes: 18_398_144, kind: "automatic" },
];

function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export const settingsMock = {
  get: (): Promise<Settings> => delay(current),

  /** Deep-merge a partial update, mirroring a PATCH against the settings doc. */
  update(patch: Partial<Settings>): Promise<Settings> {
    current = {
      company: { ...current.company, ...(patch.company ?? {}) },
      printer: { ...current.printer, ...(patch.printer ?? {}) },
      preferences: { ...current.preferences, ...(patch.preferences ?? {}) },
      backup: { ...current.backup, ...(patch.backup ?? {}) },
    };
    return delay(current, 400);
  },

  listBackups: (): Promise<BackupRecord[]> => delay(BACKUPS),

  createBackup(): Promise<BackupRecord> {
    const backup: BackupRecord = {
      id: `bk-${Date.now()}`,
      created_at: new Date().toISOString(),
      size_bytes: 18_900_000,
      kind: "manual",
    };
    BACKUPS.unshift(backup);
    current = { ...current, backup: { ...current.backup, last_backup_at: backup.created_at } };
    return delay(backup, 900);
  },
};
