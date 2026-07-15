import { createCrudService } from "@/lib/api/crud-service";
import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { buildCashBook, expenseStore, incomeStore } from "./accounting.mock";
import type {
  CashBook,
  Expense,
  ExpenseFilters,
  ExpenseInput,
  Income,
  IncomeFilters,
  IncomeInput,
} from "./types";

/** Expenses — standard CRUD from the shared factory. */
export const expensesService = createCrudService<Expense, ExpenseInput, ExpenseFilters>({
  endpoints: {
    collection: endpoints.accounting.expenses,
    detail: (id) => `${endpoints.accounting.expenses}${id}/`,
  },
  mock: expenseStore,
});

/** Income — standard CRUD from the shared factory. */
export const incomeService = createCrudService<Income, IncomeInput, IncomeFilters>({
  endpoints: {
    collection: endpoints.accounting.income,
    detail: (id) => `${endpoints.accounting.income}${id}/`,
  },
  mock: incomeStore,
});

/** Cash book is a read-only aggregate composed by the backend. */
export const cashBookService = {
  get(date?: string): Promise<CashBook> {
    if (env.useMocks) return buildCashBook();
    return apiGet<CashBook>(endpoints.accounting.cashbook, { params: { date } });
  },
};
