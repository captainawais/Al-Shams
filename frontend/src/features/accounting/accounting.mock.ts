import { createMockStore, mockAudit } from "@/lib/api/mock-store";
import type { CashBook, CashBookEntry, Expense, ExpenseInput, Income, IncomeInput } from "./types";

/** Dev mocks for the accounting module. */

const EXPENSE_SEED: Expense[] = [
  { id: 1, date: "2026-07-14T00:00:00Z", category: "transport", description: "Delivery truck fuel", amount: 8400, payment_method: "cash", reference: null, created_by: "Bilal Ahmed", ...mockAudit() },
  { id: 2, date: "2026-07-14T00:00:00Z", category: "packaging", description: "Thaila (bags) purchase", amount: 4080, payment_method: "cash", reference: null, created_by: "Bilal Ahmed", ...mockAudit() },
  { id: 3, date: "2026-07-12T00:00:00Z", category: "utilities", description: "K-Electric bill — June", amount: 32500, payment_method: "bank_transfer", reference: "TRX-99120", created_by: "Fatima Noor", ...mockAudit() },
  { id: 4, date: "2026-07-10T00:00:00Z", category: "salaries", description: "Staff salaries — June", amount: 185000, payment_method: "bank_transfer", reference: "TRX-98877", created_by: "Fatima Noor", ...mockAudit() },
  { id: 5, date: "2026-07-05T00:00:00Z", category: "rent", description: "Shop rent — July", amount: 120000, payment_method: "cheque", reference: "CHQ-004521", created_by: "Haji Muhammad Shams", ...mockAudit() },
  { id: 6, date: "2026-07-03T00:00:00Z", category: "maintenance", description: "Weighing scale repair", amount: 3500, payment_method: "cash", reference: null, created_by: "Bilal Ahmed", ...mockAudit() },
  { id: 7, date: "2026-07-01T00:00:00Z", category: "marketing", description: "Banner printing for Eid offer", amount: 6200, payment_method: "cash", reference: null, created_by: "Bilal Ahmed", ...mockAudit() },
];

export const expenseStore = createMockStore<Expense, ExpenseInput>({
  seed: EXPENSE_SEED,
  searchFields: ["description", "reference"],
  extraFilter: (expense, params) => !params.category || expense.category === params.category,
  makeEntity: (input, id) => ({
    id,
    date: input.date,
    category: input.category,
    description: input.description,
    amount: input.amount,
    payment_method: input.payment_method,
    reference: input.reference ?? null,
    created_by: "You",
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => ({ ...entity, ...input, updated_at: new Date().toISOString() }),
});

const INCOME_SEED: Income[] = [
  { id: 1, date: "2026-07-13T00:00:00Z", category: "commission", description: "Brokerage on rice consignment", amount: 24000, payment_method: "cash", reference: null, created_by: "Haji Muhammad Shams", ...mockAudit() },
  { id: 2, date: "2026-07-09T00:00:00Z", category: "scrap", description: "Empty bag / carton sale", amount: 5600, payment_method: "cash", reference: null, created_by: "Bilal Ahmed", ...mockAudit() },
  { id: 3, date: "2026-07-02T00:00:00Z", category: "rental", description: "Godown space sublet — July", amount: 45000, payment_method: "bank_transfer", reference: "TRX-98001", created_by: "Fatima Noor", ...mockAudit() },
];

export const incomeStore = createMockStore<Income, IncomeInput>({
  seed: INCOME_SEED,
  searchFields: ["description", "reference"],
  extraFilter: (income, params) => !params.category || income.category === params.category,
  makeEntity: (input, id) => ({
    id,
    date: input.date,
    category: input.category,
    description: input.description,
    amount: input.amount,
    payment_method: input.payment_method,
    reference: input.reference ?? null,
    created_by: "You",
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => ({ ...entity, ...input, updated_at: new Date().toISOString() }),
});

/**
 * Build the cash book from the day's movements. In production Django composes
 * this from sales, purchases, expenses, income, and party payments; the mock
 * mirrors that shape so the UI needs no changes when it lands.
 */
export function buildCashBook(): Promise<CashBook> {
  const opening = 185_000;

  const raw: Array<Omit<CashBookEntry, "balance">> = [
    { id: 1, date: "2026-07-14T09:30:00Z", description: "Cash sales — morning", reference: "INV-24816", source: "sale", inflow: 3450, outflow: 0 },
    { id: 2, date: "2026-07-14T10:15:00Z", description: "Delivery truck fuel", reference: null, source: "expense", inflow: 0, outflow: 8400 },
    { id: 3, date: "2026-07-14T11:40:00Z", description: "Payment received — Karachi General Store", reference: "RCPT-1240", source: "customer_payment", inflow: 20000, outflow: 0 },
    { id: 4, date: "2026-07-14T12:05:00Z", description: "Thaila (bags) purchase", reference: null, source: "expense", inflow: 0, outflow: 4080 },
    { id: 5, date: "2026-07-14T14:20:00Z", description: "Payment to Sona Rice Mills", reference: "PV-0490", source: "supplier_payment", inflow: 0, outflow: 90000 },
    { id: 6, date: "2026-07-14T16:45:00Z", description: "Cash sales — evening", reference: "INV-24814", source: "sale", inflow: 8900, outflow: 0 },
    { id: 7, date: "2026-07-14T17:30:00Z", description: "Brokerage commission received", reference: null, source: "income", inflow: 24000, outflow: 0 },
  ];

  let running = opening;
  const entries: CashBookEntry[] = raw.map((entry) => {
    running += entry.inflow - entry.outflow;
    return { ...entry, balance: running };
  });

  return new Promise((resolve) =>
    setTimeout(
      () =>
        resolve({
          opening_balance: opening,
          closing_balance: running,
          total_inflow: entries.reduce((s, e) => s + e.inflow, 0),
          total_outflow: entries.reduce((s, e) => s + e.outflow, 0),
          entries,
        }),
      350
    )
  );
}
