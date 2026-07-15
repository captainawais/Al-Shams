import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { expenseHooks } from "@/features/accounting/hooks";
import { CashEntryFormDialog } from "@/features/accounting/components/CashEntryFormDialog";
import {
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_CATEGORY_OPTIONS,
  PAYMENT_METHOD_LABELS,
} from "@/features/accounting/constants";
import type { Expense, ExpenseCategory, ExpenseInput } from "@/features/accounting/types";

const columns: DataTableColumn<Expense>[] = [
  { id: "date", header: "Date", cell: (e) => <span className="whitespace-nowrap">{formatDate(e.date)}</span> },
  {
    id: "description",
    header: "Description",
    cell: (e) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{e.description}</p>
        {e.reference && <p className="text-xs text-muted-foreground">{e.reference}</p>}
      </div>
    ),
  },
  { id: "category", header: "Category", cell: (e) => <Badge variant="secondary">{EXPENSE_CATEGORY_LABELS[e.category]}</Badge> },
  { id: "method", header: "Method", cell: (e) => <Badge variant="outline">{PAYMENT_METHOD_LABELS[e.payment_method]}</Badge> },
  {
    id: "amount",
    header: "Amount",
    align: "right",
    cell: (e) => <span className="font-medium tabular-nums text-destructive">{formatCurrency(e.amount)}</span>,
  },
  { id: "by", header: "Recorded by", cell: (e) => <span className="text-muted-foreground">{e.created_by}</span> },
];

/** Business expenses ledger. */
export default function ExpensesPage() {
  const [category, setCategory] = useState<ExpenseCategory | "all">("all");
  const { search, setSearch, setPage, filters } = useListControls({
    extra: { category: category === "all" ? undefined : category },
  });

  const query = expenseHooks.useList(filters);
  const createMutation = expenseHooks.useCreate();
  const updateMutation = expenseHooks.useUpdate();
  const removeMutation = expenseHooks.useRemove();

  return (
    <CrudPage<Expense, ExpenseInput>
      title="Expenses"
      description="Every rupee going out of the business, categorised for reporting."
      entityLabel="Expense"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      searchPlaceholder="Search description or reference…"
      getRowLabel={(e) => e.description}
      toolbarExtra={
        <Select
          value={category}
          onValueChange={(v) => {
            setCategory(v as ExpenseCategory | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 w-[190px]">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {EXPENSE_CATEGORY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
      renderForm={({ open, onOpenChange, mode, initial, onSubmit }) => (
        <CashEntryFormDialog
          open={open}
          onOpenChange={onOpenChange}
          mode={mode}
          initial={initial}
          // The dialog can only emit categories from the options we supply, so
          // narrowing back to ExpenseInput here is sound.
          onSubmit={(values) => onSubmit(values as ExpenseInput)}
          entityLabel="Expense"
          categoryOptions={EXPENSE_CATEGORY_OPTIONS}
        />
      )}
    />
  );
}
