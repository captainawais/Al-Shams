import { DataTable, type DataTableColumn } from "./DataTable";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { UNITS } from "@/constants/units";
import type { DocumentLine } from "@/types/trade";

/**
 * Line-item table for any trade document (sales invoice, purchase order, or a
 * return). Read-only: these figures are computed and stored by the backend.
 */
export function DocumentLinesTable({
  lines,
  loading,
  showReturns,
}: {
  lines: DocumentLine[];
  loading?: boolean;
  /** Purchase documents only: show returned/remaining-to-return columns. */
  showReturns?: boolean;
}) {
  const columns: DataTableColumn<DocumentLine>[] = [
    {
      id: "product",
      header: "Item",
      cell: (l) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{l.product_name}</p>
          <p className="text-xs text-muted-foreground">{l.sku}</p>
        </div>
      ),
    },
    {
      id: "qty",
      header: "Qty",
      align: "right",
      cell: (l) => (
        <span className="tabular-nums">
          {formatNumber(l.quantity)} {UNITS[l.unit]?.short ?? l.unit}
        </span>
      ),
    },
    {
      id: "price",
      header: "Unit price",
      align: "right",
      cell: (l) => <span className="tabular-nums">{formatCurrency(l.unit_price)}</span>,
    },
    {
      id: "discount",
      header: "Discount",
      align: "right",
      cell: (l) =>
        l.discount > 0 ? (
          <span className="tabular-nums text-warning-foreground dark:text-warning">− {formatCurrency(l.discount)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "total",
      header: "Total",
      align: "right",
      cell: (l) => <span className="font-medium tabular-nums text-foreground">{formatCurrency(l.line_total)}</span>,
    },
    ...(showReturns
      ? [
          {
            id: "returned",
            header: "Returned",
            align: "right" as const,
            cell: (l: DocumentLine) => (
              <span className="tabular-nums text-muted-foreground">{formatNumber(l.returned_quantity ?? 0)}</span>
            ),
          },
          {
            id: "remaining",
            header: "Remaining",
            align: "right" as const,
            cell: (l: DocumentLine) => (
              <span className="tabular-nums">{formatNumber(l.available_to_return ?? l.quantity)}</span>
            ),
          },
        ]
      : []),
  ];

  return (
    <DataTable
      columns={columns}
      data={lines}
      loading={loading}
      getRowId={(l) => l.id}
      emptyTitle="No line items"
      emptyDescription="This document has no items."
    />
  );
}
