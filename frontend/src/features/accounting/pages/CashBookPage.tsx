import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Printer, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { CASH_SOURCE_LABELS } from "@/features/accounting/constants";
import { useCashBook } from "@/features/accounting/hooks";
import type { CashBookEntry } from "@/features/accounting/types";

const columns: DataTableColumn<CashBookEntry>[] = [
  { id: "time", header: "Time", cell: (e) => <span className="whitespace-nowrap">{formatDateTime(e.date)}</span> },
  {
    id: "description",
    header: "Description",
    cell: (e) => (
      <div className="min-w-0">
        <p className="truncate text-foreground">{e.description}</p>
        {e.reference && <p className="text-xs text-muted-foreground">{e.reference}</p>}
      </div>
    ),
  },
  { id: "source", header: "Source", cell: (e) => <Badge variant="outline">{CASH_SOURCE_LABELS[e.source]}</Badge> },
  {
    id: "in",
    header: "Cash in",
    align: "right",
    cell: (e) => (e.inflow ? <span className="tabular-nums text-success">{formatCurrency(e.inflow)}</span> : <span className="text-muted-foreground">—</span>),
  },
  {
    id: "out",
    header: "Cash out",
    align: "right",
    cell: (e) => (e.outflow ? <span className="tabular-nums text-destructive">{formatCurrency(e.outflow)}</span> : <span className="text-muted-foreground">—</span>),
  },
  {
    id: "balance",
    header: "Balance",
    align: "right",
    cell: (e) => <span className="font-medium tabular-nums text-foreground">{formatCurrency(e.balance)}</span>,
  },
];

/**
 * Daily cash book — every cash movement for a day with a running balance.
 * Composed by the backend from sales, purchases, expenses, income, and payments.
 */
export default function CashBookPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data, isLoading, isError, error } = useCashBook(date);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cash Book"
        description="Every cash movement for the day, with a running balance."
        actions={
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
        }
      />

      <div className="flex items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="cashbook-date" className="text-xs text-muted-foreground">Date</Label>
          <Input
            id="cashbook-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-[180px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Opening balance" value={formatCurrency(data?.opening_balance)} icon={Wallet} accent="info" loading={isLoading} />
        <StatCard label="Cash in" value={formatCurrency(data?.total_inflow)} icon={ArrowDownLeft} accent="success" loading={isLoading} />
        <StatCard label="Cash out" value={formatCurrency(data?.total_outflow)} icon={ArrowUpRight} accent="destructive" loading={isLoading} />
        <StatCard label="Closing balance" value={formatCurrency(data?.closing_balance)} icon={Wallet} accent="primary" loading={isLoading} />
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load the cash book."}
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={data?.entries ?? []}
          loading={isLoading}
          getRowId={(e) => e.id}
          emptyTitle="No cash movements"
          emptyDescription="There were no cash transactions on this date."
        />
      )}
    </div>
  );
}
