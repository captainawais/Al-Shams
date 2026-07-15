import type { ID, ISODateString } from "./common";

/**
 * Shared ledger contracts used by both customer (receivable) and supplier
 * (payable) ledgers. Defined once here so the ledger table, summary cards, and
 * services are reused across both parties instead of being duplicated.
 */

/** The kind of document that produced a ledger line. */
export type LedgerEntryKind = "invoice" | "payment" | "return" | "opening" | "adjustment";

/** A single line in a running party ledger. */
export interface LedgerEntry {
  id: ID;
  date: ISODateString;
  /** Reference document, e.g. invoice or receipt number. */
  reference: string;
  description: string;
  /**
   * For a customer ledger: increases the receivable (sale).
   * For a supplier ledger: decreases the payable (payment made).
   */
  debit: number;
  /**
   * For a customer ledger: decreases the receivable (payment received).
   * For a supplier ledger: increases the payable (purchase).
   */
  credit: number;
  /** Running balance after this entry. */
  balance: number;
  kind: LedgerEntryKind;
}

/** Aggregated ledger for a party (customer or supplier). */
export interface PartyLedger {
  party_id: ID;
  opening_balance: number;
  closing_balance: number;
  total_debit: number;
  total_credit: number;
  entries: LedgerEntry[];
}
