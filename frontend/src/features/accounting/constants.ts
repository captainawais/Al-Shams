import type { Option } from "@/types/common";
import type {
  CashPaymentMethod,
  CashSource,
  ExpenseCategory,
  IncomeCategory,
} from "./types";

/** Display metadata for accounting enums, shared by forms, lists, and reports. */

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  rent: "Rent",
  utilities: "Utilities",
  salaries: "Salaries & Wages",
  transport: "Transport & Freight",
  packaging: "Packaging",
  maintenance: "Repairs & Maintenance",
  marketing: "Marketing",
  misc: "Miscellaneous",
};

export const EXPENSE_CATEGORY_OPTIONS: Option<ExpenseCategory>[] = (
  Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]
).map((value) => ({ value, label: EXPENSE_CATEGORY_LABELS[value] }));

export const INCOME_CATEGORY_LABELS: Record<IncomeCategory, string> = {
  sale_income: "Sales Income",
  commission: "Commission",
  rental: "Rental Income",
  scrap: "Scrap Sales",
  interest: "Interest",
  misc: "Miscellaneous",
};

export const INCOME_CATEGORY_OPTIONS: Option<IncomeCategory>[] = (
  Object.keys(INCOME_CATEGORY_LABELS) as IncomeCategory[]
).map((value) => ({ value, label: INCOME_CATEGORY_LABELS[value] }));

export const PAYMENT_METHOD_LABELS: Record<CashPaymentMethod, string> = {
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  card: "Card",
  cheque: "Cheque",
};

export const PAYMENT_METHOD_OPTIONS: Option<CashPaymentMethod>[] = (
  Object.keys(PAYMENT_METHOD_LABELS) as CashPaymentMethod[]
).map((value) => ({ value, label: PAYMENT_METHOD_LABELS[value] }));

export const CASH_SOURCE_LABELS: Record<CashSource, string> = {
  sale: "Sale",
  purchase: "Purchase",
  expense: "Expense",
  income: "Income",
  customer_payment: "Customer Payment",
  supplier_payment: "Supplier Payment",
};
