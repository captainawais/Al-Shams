import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { incomeHooks } from "@/features/accounting/hooks";
import { CashEntryFormDialog } from "@/features/accounting/components/CashEntryFormDialog";
import {
  INCOME_CATEGORY_LABELS,
  INCOME_CATEGORY_OPTIONS,
  PAYMENT_METHOD_LABELS,
} from "@/features/accounting/constants";
import type { Income, IncomeCategory, IncomeInput } from "@/features/accounting/types";

const columns: DataTableColumn<Income>[] = [
  { id: "date", header: "Date", cell: (i) => <span className="whitespace-nowrap">{formatDate(i.date)}</span> },
  {
    id: "description",
    header: "Description",
    cell: (i) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{i.description}</p>
        {i.reference && <p className="text-xs text-muted-foreground">{i.reference}</p>}
      </div>
    ),
  },
  { id: "category", header: "Category", cell: (i) => <Badge variant="secondary">{INCOME_CATEGORY_LABELS[i.category]}</Badge> },
  { id: "method", header: "Method", cell: (i) => <Badge variant="outline">{PAYMENT_METHOD_LABELS[i.payment_method]}</Badge> },
  {
    id: "amount",
    header: "Amount",
    align: "right",
    cell: (i) => <span className="font-medium tabular-nums text-success">{formatCurrency(i.amount)}</span>,
  },
  { id: "by", header: "Recorded by", cell: (i) => <span className="text-muted-foreground">{i.created_by}</span> },
];

/** Non-sales income ledger (commission, rent, scrap, etc.). */
export default function IncomePage() {
  const [category, setCategory] = useState<IncomeCategory | "all">("all");
  const { search, setSearch, setPage, filters } = useListControls({
    extra: { category: category === "all" ? undefined : category },
  });

  const query = incomeHooks.useList(filters);
  const createMutation = incomeHooks.useCreate();
  const updateMutation = incomeHooks.useUpdate();
  const removeMutation = incomeHooks.useRemove();

  return (
    <CrudPage<Income, IncomeInput>
      title="Income"
      description="Money coming in outside of product sales — commission, rent, scrap, and more."
      entityLabel="Income entry"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      searchPlaceholder="Search description or reference…"
      getRowLabel={(i) => i.description}
      toolbarExtra={
        <Select
          value={category}
          onValueChange={(v) => {
            setCategory(v as IncomeCategory | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 w-[190px]">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {INCOME_CATEGORY_OPTIONS.map((o) => (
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
          // narrowing back to IncomeInput here is sound.
          onSubmit={(values) => onSubmit(values as IncomeInput)}
          entityLabel="Income entry"
          categoryOptions={INCOME_CATEGORY_OPTIONS}
        />
      )}
    />
  );
}
