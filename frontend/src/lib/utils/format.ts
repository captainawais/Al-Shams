import { env } from "@/config/env";

/**
 * Formatting helpers for money, numbers, dates, and units.
 *
 * All business figures in Al Shams are Pakistani Rupees. Centralising formatting
 * here means receipts, ledgers, dashboards, and reports stay visually
 * consistent, and switching locale/currency is a one-line change.
 */

const currencyFormatter = new Intl.NumberFormat(env.locale, {
  style: "currency",
  currency: env.currency,
  maximumFractionDigits: 2,
});

const compactCurrencyFormatter = new Intl.NumberFormat(env.locale, {
  style: "currency",
  currency: env.currency,
  notation: "compact",
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat(env.locale);

/** Format a value as PKR currency, e.g. 152340.5 -> "Rs 152,340.50". */
export function formatCurrency(value: number | string | null | undefined): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return currencyFormatter.format(n);
}

/** Compact currency for tight spaces (stat cards), e.g. 1520000 -> "Rs 1.5M". */
export function formatCompactCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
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
  return new Intl.DateTimeFormat(env.locale, {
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
  return new Intl.DateTimeFormat(env.locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** Initials for avatars, e.g. "Al Shams Traders" -> "AS". */
export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
