import { env } from "@/config/env";

/**
 * Formatting helpers for money, numbers, dates, and units.
 *
 * Currency/locale default from `.env` but are reconfigured in place once the
 * customer's own Company Settings load (see `configureFormatting` /
 * `useSyncFormattingLocale`) — every call site here keeps working unchanged
 * when the customer changes their currency or locale.
 */

/**
 * Explicit currency-formatting override (Settings → Preferences → Currency
 * formatting). Blank `symbol` means "not configured" — callers keep the
 * Intl.NumberFormat-by-ISO-code behavior below with zero change.
 */
export interface CurrencyFormatOverride {
  symbol: string;
  position: "before" | "after";
  decimalPlaces: number;
  thousandsSeparator: string;
}

let activeLocale = env.locale;
let activeCurrency = env.currency;
let activeOverride: CurrencyFormatOverride | null = null;

let currencyFormatter = buildCurrencyFormatter();
let compactCurrencyFormatter = buildCompactCurrencyFormatter();
let numberFormatter = new Intl.NumberFormat(activeLocale);

function buildCurrencyFormatter(): Intl.NumberFormat {
  return new Intl.NumberFormat(activeLocale, {
    style: "currency",
    currency: activeCurrency,
    maximumFractionDigits: 2,
  });
}

function buildCompactCurrencyFormatter(): Intl.NumberFormat {
  return new Intl.NumberFormat(activeLocale, {
    style: "currency",
    currency: activeCurrency,
    notation: "compact",
    maximumFractionDigits: 1,
  });
}

/** Manual formatting for the explicit-override path — no compact notation. */
function formatWithOverride(n: number, override: CurrencyFormatOverride): string {
  const fixed = n.toFixed(override.decimalPlaces);
  const [intPart, fracPart] = fixed.split(".");
  const negative = intPart.startsWith("-");
  const digits = negative ? intPart.slice(1) : intPart;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, override.thousandsSeparator || ",");
  const amount = fracPart ? `${grouped}.${fracPart}` : grouped;
  const signed = negative ? `-${amount}` : amount;
  return override.position === "after" ? `${signed} ${override.symbol}` : `${override.symbol} ${signed}`;
}

/**
 * Rebuild every formatter for the customer's configured locale/currency, and
 * set (or clear) the explicit currency-formatting override. Called once
 * branding/settings data loads — see `useDocumentTitle`.
 */
export function configureFormatting(
  locale: string,
  currency: string,
  override?: CurrencyFormatOverride | null
): void {
  const resolvedOverride = override && override.symbol ? override : null;
  const overrideChanged = JSON.stringify(resolvedOverride) !== JSON.stringify(activeOverride);
  if (locale === activeLocale && currency === activeCurrency && !overrideChanged) return;

  activeLocale = locale;
  activeCurrency = currency;
  activeOverride = resolvedOverride;
  currencyFormatter = buildCurrencyFormatter();
  compactCurrencyFormatter = buildCompactCurrencyFormatter();
  numberFormatter = new Intl.NumberFormat(activeLocale);
}

/** Format a value as the configured currency, e.g. 152340.5 -> "Rs 152,340.50". */
export function formatCurrency(value: number | string | null | undefined): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  if (activeOverride) return formatWithOverride(n, activeOverride);
  return currencyFormatter.format(n);
}

/** Compact currency for tight spaces (stat cards), e.g. 1520000 -> "Rs 1.5M". */
export function formatCompactCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (activeOverride) return formatWithOverride(value, activeOverride);
  return compactCurrencyFormatter.format(value);
}

/** Group-separated number, e.g. 12500 -> "12,500". */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return numberFormatter.format(value);
}

/** Percentage with a fixed number of decimals, e.g. 0.1234 (fraction) or 12.34. */
export function formatPercent(value: number | null | undefined, fractionDigits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toFixed(fractionDigits)}%`;
}

/** Format a quantity with its unit label, e.g. formatQuantity(12.5, "kg") -> "12.5 kg". */
export function formatQuantity(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${numberFormatter.format(value)} ${unit}`;
}

/** Locale-aware date, e.g. "14 Jul 2026". Accepts Date or ISO string. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(activeLocale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Date + time, e.g. "14 Jul 2026, 3:42 PM". */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(activeLocale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** Initials for avatars, e.g. "Smart Traders" -> "ST". */
export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
