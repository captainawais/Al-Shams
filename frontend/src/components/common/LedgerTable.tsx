import { Badge } from "@/components/ui/badge";
import { DataTable, type DataTableColumn } from "./DataTable";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import type { LedgerEntry, LedgerEntryKind } from "@/types/ledger";

const KIND_META: Record<LedgerEntryKind, { label: string; variant: "default" | "success" | "warning" | "info" | "secondary" }> = {
  opening: { label: "Opening", variant: "secondary" },
  invoice: { label: "Invoice", variant: "info" },
  payment: { label: "Payment", variant: "success" },
  return: { label: "Return", variant: "warning" },
  adjustment: { label: "Adjustment", variant: "default" },
};

/**
 * Running ledger table shared by the customer (receivable) and supplier
 * (payable) ledgers. Debit/credit column headers are configurable because the
 * two sides read differently, while the layout and formatting stay identical.
 */
export function LedgerTable({
  entries,
  loading,
  debitLabel = "Debit",
  creditLabel = "Credit",
  emptyTitle = "No ledger entries",
  emptyDescription = "Transactions will appear here once this account has activity.",
}: {
  entries: LedgerEntry[];
  loading?: boolean;
  debitLabel?: string;
  creditLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const columns: DataTableColumn<LedgerEntry>[] = [
    { id: "date", header: "Date", cell: (e) => <span className="whitespace-nowrap">{formatDate(e.date)}</span> },
    {
      id: "reference",
      header: "Reference",
      cell: (e) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{e.reference}</code>,
    },
    {
      id: "description",
      header: "Description",
      cell: (e) => (
        <div className="flex items-center gap-2">
          <span className="text-foreground">{e.description}</span>
          <Badge variant={KIND_META[e.kind].variant}>{KIND_META[e.kind].label}</Badge>
        </div>
      ),
    },
    {
      id: "debit",
      header: debitLabel,
      align: "right",
      cell: (e) => (
        <span className="tabular-nums text-foreground">{e.debit ? formatCurrency(e.debit) : "—"}</span>
      ),
    },
    {
      id: "credit",
      header: creditLabel,
      align: "right",
      cell: (e) => (
        <span className="tabular-nums text-success">{e.credit ? formatCurrency(e.credit) : "—"}</span>
      ),
    },
    {
      id: "balance",
      header: "Balance",
      align: "right",
      cell: (e) => <span className="font-medium tabular-nums text-foreground">{formatCurrency(e.balance)}</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={entries}
      loading={loading}
      getRowId={(e) => e.id}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
    />
  );
}
