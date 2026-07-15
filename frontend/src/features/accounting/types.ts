import type { BaseEntity, ID, ISODateString } from "@/types/common";
import type { MockListParams } from "@/lib/api/mock-store";

/** How money moved for an expense/income entry. */
export type CashPaymentMethod = "cash" | "bank_transfer" | "card" | "cheque";

/** Expense categories typical of a Karyana / wholesale operation. */
export type ExpenseCategory =
  | "rent"
  | "utilities"
  | "salaries"
  | "transport"
  | "packaging"
  | "maintenance"
  | "marketing"
  | "misc";

/** A recorded business expense. */
export interface Expense extends BaseEntity {
  date: ISODateString;
  category: ExpenseCategory;
  description: string;
  amount: number;
  payment_method: CashPaymentMethod;
  /** Cheque/transaction reference or bill number. */
  reference: string | null;
  created_by: string;
}

export interface ExpenseInput {
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  payment_method: CashPaymentMethod;
  reference?: string | null;
}

export interface ExpenseFilters extends MockListParams {
  category?: ExpenseCategory;
}

/** Income categories outside of product sales. */
export type IncomeCategory = "sale_income" | "commission" | "rental" | "scrap" | "interest" | "misc";

/** A recorded income entry (non-sales revenue). */
export interface Income extends BaseEntity {
  date: ISODateString;
  category: IncomeCategory;
  description: string;
  amount: number;
  payment_method: CashPaymentMethod;
  reference: string | null;
  created_by: string;
}

export interface IncomeInput {
  date: string;
  category: IncomeCategory;
  description: string;
  amount: number;
  payment_method: CashPaymentMethod;
  reference?: string | null;
}

export interface IncomeFilters extends MockListParams {
  category?: IncomeCategory;
}

/** Where a cash book line originated. */
export type CashSource = "sale" | "purchase" | "expense" | "income" | "customer_payment" | "supplier_payment";

/** A single line in the daily cash book. */
export interface CashBookEntry {
  id: ID;
  date: ISODateString;
  description: string;
  reference: string | null;
  source: CashSource;
  /** Money in (receipts). */
  inflow: number;
  /** Money out (payments). */
  outflow: number;
  /** Running cash balance after this line. */
  balance: number;
}

/** Cash book response with its summary. */
export interface CashBook {
  opening_balance: number;
  closing_balance: number;
  total_inflow: number;
  total_outflow: number;
  entries: CashBookEntry[];
}
