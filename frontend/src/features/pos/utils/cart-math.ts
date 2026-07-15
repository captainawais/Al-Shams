import type { CartLine, CartTotals } from "../types";

/**
 * Pure cart calculations, kept separate from React state so they can be unit
 * tested and reused (POS, sales returns, quotations) without a component.
 *
 * NOTE: These figures drive the on-screen preview only. The Django backend
 * recomputes and is the authority for the persisted invoice — the frontend must
 * never be the source of truth for money.
 */

/** Gross value of a single line before its discount. */
export function lineGross(line: CartLine): number {
  return round2(line.quantity * line.unitPrice);
}

/** Net value of a single line after its discount (never negative). */
export function lineNet(line: CartLine): number {
  return Math.max(0, round2(lineGross(line) - line.discount));
}

/**
 * Compute cart totals.
 *
 * Order of operations: line discounts first, then the order-level discount,
 * then tax on the discounted subtotal — matching standard Pakistani retail
 * invoicing where sales tax applies to the net amount.
 */
export function computeTotals(
  lines: CartLine[],
  orderDiscount: number,
  taxRatePercent: number
): CartTotals {
  const subtotal = round2(lines.reduce((sum, line) => sum + lineGross(line), 0));
  const lineDiscounts = round2(lines.reduce((sum, line) => sum + Math.min(line.discount, lineGross(line)), 0));

  const afterLineDiscounts = Math.max(0, round2(subtotal - lineDiscounts));
  // An order discount can never exceed what's left after line discounts.
  const appliedOrderDiscount = Math.min(Math.max(0, orderDiscount), afterLineDiscounts);
  const taxableBase = round2(afterLineDiscounts - appliedOrderDiscount);
  const taxAmount = round2((taxableBase * Math.max(0, taxRatePercent)) / 100);

  return {
    subtotal,
    lineDiscounts,
    orderDiscount: appliedOrderDiscount,
    taxAmount,
    grandTotal: round2(taxableBase + taxAmount),
    itemCount: lines.length,
  };
}

/** Total tendered across all payment splits. */
export function sumPayments(amounts: number[]): number {
  return round2(amounts.reduce((sum, a) => sum + (Number.isFinite(a) ? a : 0), 0));
}

/**
 * Convert a quantity expressed in `bag` into kilograms using the product's
 * standard bag weight. Used only for on-screen hints — the backend performs the
 * authoritative stock conversion.
 */
export function bagsToKg(bags: number, bagWeightKg: number | null): number | null {
  if (!bagWeightKg || bagWeightKg <= 0) return null;
  return round2(bags * bagWeightKg);
}

/** Round to 2 decimals, avoiding float artefacts like 0.1+0.2. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
