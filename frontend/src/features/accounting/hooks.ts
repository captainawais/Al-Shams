import { useQuery } from "@tanstack/react-query";
import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import { cashBookService, expensesService, incomeService } from "./accounting.service";
import type { Expense, ExpenseFilters, ExpenseInput, Income, IncomeFilters, IncomeInput } from "./types";

/** CRUD hooks for expenses. */
export const expenseHooks = makeCrudHooks<Expense, ExpenseInput, ExpenseFilters>({
  service: expensesService,
  keys: queryKeys.expenses,
  label: "Expense",
});

/** CRUD hooks for income entries. */
export const incomeHooks = makeCrudHooks<Income, IncomeInput, IncomeFilters>({
  service: incomeService,
  keys: queryKeys.income,
  label: "Income entry",
});

/** The daily cash book (read-only aggregate). */
export function useCashBook(date?: string) {
  return useQuery({
    queryKey: ["accounting", "cashbook", date ?? "today"],
    queryFn: () => cashBookService.get(date),
  });
}
